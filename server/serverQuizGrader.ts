import fs from 'node:fs';
import path from 'node:path';
import { applicationDefault, cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { FieldValue, Firestore, getFirestore, Timestamp } from 'firebase-admin/firestore';

interface AppletConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

export interface ServerQuizKeyItem {
  id: string;
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

let cachedConfig: AppletConfigFile | null = null;
let cachedAdminApp: App | null = null;
let cachedAdminDb: Firestore | null = null;
let initAttempted = false;

function readAppletConfig(): AppletConfigFile {
  if (cachedConfig) return cachedConfig;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    cachedConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as AppletConfigFile;
    return cachedConfig;
  } catch {
    cachedConfig = {};
    return cachedConfig;
  }
}

export function isServerGradingConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
      process.env.K_SERVICE?.trim()
  );
}

export function getAdminFirestore(): Firestore | null {
  if (cachedAdminDb) return cachedAdminDb;
  if (initAttempted) return null;
  initAttempted = true;

  if (!isServerGradingConfigured()) {
    return null;
  }

  const cfg = readAppletConfig();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || cfg.projectId;
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || cfg.firestoreDatabaseId;
  if (!projectId) {
    return null;
  }

  try {
    const existing = getApps()[0];
    if (existing) {
      cachedAdminApp = existing;
    } else {
      const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
      if (saJson) {
        const parsed = JSON.parse(saJson);
        cachedAdminApp = initializeApp({
          credential: cert(parsed),
          projectId,
        });
      } else {
        cachedAdminApp = initializeApp({
          credential: applicationDefault(),
          projectId,
        });
      }
    }

    cachedAdminDb = databaseId
      ? getFirestore(cachedAdminApp, databaseId)
      : getFirestore(cachedAdminApp);
    return cachedAdminDb;
  } catch (err) {
    console.warn('firebase-admin initialisation skipped:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function isAdminDocumentPresent(uid: string): Promise<boolean> {
  const db = getAdminFirestore();
  if (!db || !uid) return false;
  try {
    const snap = await db.collection('admins').doc(uid).get();
    return snap.exists;
  } catch {
    return false;
  }
}

function tsToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  return 0;
}

function computeEffectiveAvailability(quiz: Record<string, unknown>, nowMs: number): 'draft' | 'scheduled' | 'open' | 'closed' {
  if (quiz.status === 'draft') return 'draft';
  if (quiz.status === 'closed') return 'closed';
  if (quiz.manualOverride === 'force_closed') return 'closed';
  if (quiz.manualOverride === 'force_open') return 'open';
  const opensAt = tsToMs(quiz.opensAt);
  const closesAt = tsToMs(quiz.closesAt);
  if (nowMs < opensAt) return 'scheduled';
  if (nowMs <= closesAt + 90_000) return 'open';
  return 'closed';
}

function canRevealQuizAnswers(quiz: Record<string, unknown>, nowMs: number): boolean {
  const policy = String(quiz.showAnswersPolicy ?? 'immediate');
  if (policy === 'score_only') return false;
  if (policy === 'immediate') return true;
  if (quiz.status === 'closed' || quiz.manualOverride === 'force_closed') return true;
  const closesAt = tsToMs(quiz.closesAt);
  return quiz.manualOverride !== 'force_open' && nowMs > closesAt;
}

export async function saveServerQuizKeys(params: {
  quizId: string;
  tutorUid: string;
  questions: ServerQuizKeyItem[];
}): Promise<void> {
  const db = getAdminFirestore();
  if (!db) {
    throw new Error('Server key isolation is not configured on this runtime.');
  }
  const cleanKeys = params.questions.slice(0, 50).map((q) => ({
    id: String(q.id).slice(0, 48),
    correctIndex: ([0, 1, 2, 3].includes(Number(q.correctIndex)) ? Number(q.correctIndex) : 0) as 0 | 1 | 2 | 3,
    explanation: String(q.explanation ?? '').slice(0, 500),
  }));

  await db.collection('mcqQuizKeys').doc(params.quizId).set({
    quizId: params.quizId,
    questions: cleanKeys,
    updatedByUid: params.tutorUid,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function getServerQuizKeys(quizId: string): Promise<ServerQuizKeyItem[] | null> {
  const db = getAdminFirestore();
  if (!db) return null;
  const snap = await db.collection('mcqQuizKeys').doc(quizId).get();
  if (!snap.exists) return null;
  const raw = snap.data()?.questions;
  return Array.isArray(raw) ? (raw as ServerQuizKeyItem[]) : null;
}

export async function deleteServerQuizKeys(quizId: string): Promise<void> {
  const db = getAdminFirestore();
  if (!db) return;
  await db.collection('mcqQuizKeys').doc(quizId).delete();
}

export async function gradeAndRecordMcqAttempt(params: {
  authUid: string;
  quizId: string;
  attemptNumber: number;
  answers: Record<string, number>;
  elapsedSeconds: number;
  autoSubmitted: boolean;
}): Promise<{
  submission: {
    submissionId: string;
    quizId: string;
    quizTitle: string;
    studentId: string;
    authUid: string;
    cohortLabel: string;
    yearGroup: 'year1';
    attemptNumber: number;
    answers: Record<string, number>;
    correctCount: number;
    totalQuestions: number;
    scorePercent: number;
    elapsedSeconds: number;
    autoSubmitted: boolean;
    submittedAtMs: number;
  };
  unlockedReviewKeys?: ServerQuizKeyItem[];
}> {
  const db = getAdminFirestore();
  if (!db) {
    throw new Error('Server grading is not enabled yet. Set FIREBASE_SERVICE_ACCOUNT_JSON to enable.');
  }

  // 1. Verify active Year 1 Student account
  const accSnap = await db
    .collection('studentAccounts')
    .where('authUid', '==', params.authUid)
    .limit(1)
    .get();
  if (accSnap.empty) {
    throw new Error('Active Year 1 Student account not found.');
  }
  const acc = accSnap.docs[0].data();
  if (acc.status !== 'active' || acc.yearGroup !== 'year1') {
    throw new Error('Only active Year 1 students may submit Year 1 quizzes.');
  }
  const studentId = String(acc.studentId);
  const cohortLabel = String(acc.cohortLabel ?? 'Year 1').slice(0, 64);

  // 2. Load public quiz + private keys
  const [quizSnap, keySnap] = await Promise.all([
    db.collection('mcqQuizzes').doc(params.quizId).get(),
    db.collection('mcqQuizKeys').doc(params.quizId).get(),
  ]);
  if (!quizSnap.exists) {
    throw new Error('Quiz not found.');
  }
  const quiz = quizSnap.data()!;
  if (quiz.yearGroup !== 'year1') {
    throw new Error('Invalid quiz year group.');
  }

  const nowMs = Date.now();
  const availability = computeEffectiveAvailability(quiz, nowMs);
  if (availability !== 'open') {
    throw new Error('This quiz window is currently closed for submissions.');
  }

  const allowResubmission = Boolean(quiz.allowResubmission);
  const maxAttempts = Number(quiz.maxAttempts ?? 1);
  const attemptNumber = Math.max(1, Math.min(50, Math.round(params.attemptNumber)));
  if (!allowResubmission && attemptNumber !== 1) {
    throw new Error('Multiple attempts are disabled for this quiz.');
  }
  if (allowResubmission && maxAttempts > 0 && attemptNumber > maxAttempts) {
    throw new Error(`Maximum allowed attempts (${maxAttempts}) exceeded.`);
  }

  // Build authoritative answer key from /mcqQuizKeys (or fallback to quiz.questions if legacy)
  const publicQuestions = Array.isArray(quiz.questions)
    ? (quiz.questions as Record<string, unknown>[])
    : [];
  const keyQuestions: ServerQuizKeyItem[] = keySnap.exists && Array.isArray(keySnap.data()?.questions)
    ? (keySnap.data()!.questions as ServerQuizKeyItem[])
    : publicQuestions.map((q, i) => ({
        id: String(q.id ?? `q_${i + 1}`),
        correctIndex: Number(q.correctIndex ?? 0) as 0 | 1 | 2 | 3,
        explanation: String(q.explanation ?? ''),
      }));

  const keyById = new Map(keyQuestions.map((k) => [k.id, k]));
  const safeAnswers: Record<string, number> = {};
  let correctCount = 0;

  for (const pq of publicQuestions) {
    const qId = String(pq.id ?? '');
    const selected = params.answers[qId];
    const cleanSelected =
      typeof selected === 'number' && Number.isInteger(selected) && selected >= 0 && selected <= 3
        ? selected
        : -1;
    safeAnswers[qId] = cleanSelected;
    const key = keyById.get(qId);
    if (key && cleanSelected === key.correctIndex) {
      correctCount += 1;
    }
  }

  const totalQuestions = Math.max(1, publicQuestions.length);
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const submissionId = `${studentId}_${params.quizId}_a${attemptNumber}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);

  const subDoc = {
    submissionId,
    quizId: params.quizId,
    quizTitle: String(quiz.title ?? 'Year 1 Quiz').slice(0, 120),
    studentId,
    authUid: params.authUid,
    cohortLabel,
    yearGroup: 'year1' as const,
    attemptNumber,
    answers: safeAnswers,
    correctCount,
    totalQuestions,
    scorePercent,
    elapsedSeconds: Math.max(0, Math.min(86400, Math.round(params.elapsedSeconds))),
    autoSubmitted: Boolean(params.autoSubmitted),
    submittedAt: FieldValue.serverTimestamp(),
  };

  try {
    await db.collection('mcqSubmissions').doc(submissionId).create(subDoc);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/ALREADY_EXISTS/i.test(msg)) {
      throw new Error(`Attempt #${attemptNumber} has already been submitted.`);
    }
    throw err;
  }

  const reveal = canRevealQuizAnswers(quiz, nowMs);
  return {
    submission: {
      ...subDoc,
      submittedAtMs: nowMs,
    },
    unlockedReviewKeys: reveal ? keyQuestions : undefined,
  };
}

export async function fetchAuthorizedQuizReview(params: {
  quizId: string;
}): Promise<{ allowed: boolean; keys?: ServerQuizKeyItem[] }> {
  const db = getAdminFirestore();
  if (!db) return { allowed: false };
  const quizSnap = await db.collection('mcqQuizzes').doc(params.quizId).get();
  if (!quizSnap.exists) {
    throw new Error('Quiz not found.');
  }
  const quiz = quizSnap.data()!;
  if (!canRevealQuizAnswers(quiz, Date.now())) {
    return { allowed: false };
  }
  const keys = await getServerQuizKeys(params.quizId);
  return { allowed: true, keys: keys ?? [] };
}
