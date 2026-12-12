import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { StudentAccountRecord } from './cloudService';
import {
  McqDifficulty,
  McqManualOverride,
  McqQuestion,
  McqQuiz,
  McqQuizStatus,
  McqScoringPolicy,
  McqShowAnswersPolicy,
  McqSourceType,
  McqSubmission,
  YearGroup,
} from './mcqTypes';

function tsToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as Timestamp).toMillis === 'function'
  ) {
    return (value as Timestamp).toMillis();
  }
  return Date.now();
}

function sanitizeQuestionsForFirestore(
  questions: McqQuestion[],
  redactKeys = false
): McqQuestion[] {
  return questions.slice(0, 50).map((q, idx) => ({
    id: (q.id || `q_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48),
    prompt: q.prompt.trim().slice(0, 600),
    options: [
      (q.options[0] ?? '').trim().slice(0, 260) || 'Option A',
      (q.options[1] ?? '').trim().slice(0, 260) || 'Option B',
      (q.options[2] ?? '').trim().slice(0, 260) || 'Option C',
      (q.options[3] ?? '').trim().slice(0, 260) || 'Option D',
    ],
    correctIndex: redactKeys
      ? -1
      : (([0, 1, 2, 3].includes(q.correctIndex) ? q.correctIndex : 0) as 0 | 1 | 2 | 3),
    explanation: redactKeys
      ? ''
      : q.explanation.trim().slice(0, 500) ||
        'Review the curriculum concept linked to the correct option.',
    difficulty:
      q.difficulty === 'foundation' || q.difficulty === 'challenge'
        ? q.difficulty
        : 'intermediate',
    topicTag: q.topicTag.trim().slice(0, 48) || 'Year 1 Core',
  }));
}

function mapQuizDoc(data: Record<string, unknown>): McqQuiz {
  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  const questions: McqQuestion[] = rawQuestions.map((item, idx) => {
    const q = (item ?? {}) as Record<string, unknown>;
    const rawOpts = Array.isArray(q.options) ? q.options.map((o) => String(o ?? '')) : [];
    const rawCorrect = Number(q.correctIndex);
    return {
      id: String(q.id ?? `q_${idx + 1}`),
      prompt: String(q.prompt ?? ''),
      options: [
        rawOpts[0] ?? 'Option A',
        rawOpts[1] ?? 'Option B',
        rawOpts[2] ?? 'Option C',
        rawOpts[3] ?? 'Option D',
      ],
      correctIndex: ([-1, 0, 1, 2, 3].includes(rawCorrect) ? rawCorrect : 0) as
        | -1
        | 0
        | 1
        | 2
        | 3,
      explanation: String(q.explanation ?? ''),
      difficulty:
        q.difficulty === 'foundation' || q.difficulty === 'challenge'
          ? q.difficulty
          : 'intermediate',
      topicTag: String(q.topicTag ?? 'Year 1 Core'),
    };
  });

  return {
    quizId: String(data.quizId ?? ''),
    title: String(data.title ?? 'Untitled Quiz'),
    description: String(data.description ?? ''),
    topic: String(data.topic ?? 'Year 1 Core'),
    yearGroup: data.yearGroup === 'year2' ? 'year2' : 'year1',
    sourceType: (['ai_document', 'ai_prompt', 'teacher_document', 'manual'].includes(
      String(data.sourceType)
    )
      ? data.sourceType
      : 'manual') as McqSourceType,
    status: (['draft', 'published', 'closed'].includes(String(data.status))
      ? data.status
      : 'draft') as McqQuizStatus,
    opensAtMs: tsToMs(data.opensAt),
    closesAtMs: tsToMs(data.closesAt),
    manualOverride: (['none', 'force_open', 'force_closed'].includes(String(data.manualOverride))
      ? data.manualOverride
      : 'none') as McqManualOverride,
    timeLimitMinutes:
      data.timeLimitMinutes === null || data.timeLimitMinutes === undefined
        ? null
        : Math.max(1, Math.min(180, Number(data.timeLimitMinutes))),
    allowResubmission: Boolean(data.allowResubmission),
    maxAttempts: Math.max(0, Math.min(20, Number(data.maxAttempts ?? 1))),
    scoringPolicy: (['highest', 'latest', 'average'].includes(String(data.scoringPolicy))
      ? data.scoringPolicy
      : 'highest') as McqScoringPolicy,
    showAnswersPolicy: (['immediate', 'after_close', 'score_only'].includes(
      String(data.showAnswersPolicy)
    )
      ? data.showAnswersPolicy
      : 'immediate') as McqShowAnswersPolicy,
    shuffleQuestions: Boolean(data.shuffleQuestions),
    shuffleOptions: Boolean(data.shuffleOptions),
    serverGraded: Boolean(data.serverGraded),
    questions,
    createdByUid: String(data.createdByUid ?? ''),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

function mapSubmissionDoc(data: Record<string, unknown>): McqSubmission {
  const answersRaw = (data.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, number> = {};
  for (const [k, v] of Object.entries(answersRaw)) {
    answers[k] = Number(v);
  }
  return {
    submissionId: String(data.submissionId ?? ''),
    quizId: String(data.quizId ?? ''),
    quizTitle: String(data.quizTitle ?? ''),
    studentId: String(data.studentId ?? ''),
    authUid: String(data.authUid ?? ''),
    cohortLabel: String(data.cohortLabel ?? 'Year 1'),
    yearGroup: data.yearGroup === 'year2' ? 'year2' : 'year1',
    attemptNumber: Math.max(1, Number(data.attemptNumber ?? 1)),
    answers,
    correctCount: Number(data.correctCount ?? 0),
    totalQuestions: Math.max(1, Number(data.totalQuestions ?? 1)),
    scorePercent: Number(data.scorePercent ?? 0),
    elapsedSeconds: Number(data.elapsedSeconds ?? 0),
    autoSubmitted: Boolean(data.autoSubmitted),
    submittedAtMs: tsToMs(data.submittedAt),
  };
}

// =========================================================
// FIRESTORE QUIZ OPERATIONS
// =========================================================

export interface ServerCapabilities {
  ok: boolean;
  serverGradingReady: boolean;
  aiConfigured: boolean;
}

let cachedServerCaps: ServerCapabilities | null = null;

export async function fetchServerCapabilities(forceRefresh = false): Promise<ServerCapabilities> {
  if (cachedServerCaps && !forceRefresh) return cachedServerCaps;
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const json = (await res.json()) as Partial<ServerCapabilities>;
      cachedServerCaps = {
        ok: Boolean(json.ok),
        serverGradingReady: Boolean(json.serverGradingReady),
        aiConfigured: Boolean(json.aiConfigured),
      };
      return cachedServerCaps;
    }
  } catch {
    // Fallback if offline / static preview
  }
  cachedServerCaps = { ok: false, serverGradingReady: false, aiConfigured: false };
  return cachedServerCaps;
}

async function getCurrentUserAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchAllMcqQuizzes(): Promise<McqQuiz[]> {
  const path = 'mcqQuizzes';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    const quizzes = snap.docs.map((d) => mapQuizDoc(d.data()));

    // Hydrate private server keys for Tutor editing/analytics when serverGraded is active
    const serverQuizzes = quizzes.filter((qz) => qz.serverGraded);
    if (serverQuizzes.length > 0 && auth.currentUser) {
      try {
        const headers = await getCurrentUserAuthHeaders();
        await Promise.all(
          serverQuizzes.map(async (qz) => {
            const res = await fetch(`/api/mcq/keys/${encodeURIComponent(qz.quizId)}`, { headers });
            if (!res.ok) return;
            const data = (await res.json()) as {
              keys?: { id: string; correctIndex: 0 | 1 | 2 | 3; explanation: string }[];
            };
            if (!Array.isArray(data.keys) || data.keys.length === 0) return;
            const keyMap = new Map(data.keys.map((k) => [k.id, k]));
            qz.questions = qz.questions.map((item) => {
              const k = keyMap.get(item.id);
              return k
                ? { ...item, correctIndex: k.correctIndex, explanation: k.explanation }
                : item;
            });
          })
        );
      } catch {
        // Leave redacted if server keys temporarily unreachable
      }
    }

    return quizzes;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublishedYear1Quizzes(): Promise<McqQuiz[]> {
  const path = 'mcqQuizzes';
  try {
    const q = query(
      collection(db, path),
      where('yearGroup', '==', 'year1'),
      where('status', 'in', ['published', 'closed']),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapQuizDoc(d.data()))
      .sort((a, b) => b.opensAtMs - a.opensAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveMcqQuizInput {
  quizId?: string;
  title: string;
  description: string;
  topic: string;
  yearGroup?: YearGroup;
  sourceType: McqSourceType;
  status: McqQuizStatus;
  opensAtMs: number;
  closesAtMs: number;
  manualOverride: McqManualOverride;
  timeLimitMinutes: number | null;
  allowResubmission: boolean;
  maxAttempts: number;
  scoringPolicy: McqScoringPolicy;
  showAnswersPolicy: McqShowAnswersPolicy;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  questions: McqQuestion[];
}

export async function saveMcqQuiz(input: SaveMcqQuizInput, isExisting = false): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Tutor sign-in required to save quizzes.');

  const fullQuestions = sanitizeQuestionsForFirestore(input.questions, false);
  if (fullQuestions.length === 0) {
    throw new Error('Add at least one valid question before saving.');
  }

  const opensAtMs = input.opensAtMs;
  const closesAtMs =
    input.closesAtMs > opensAtMs ? input.closesAtMs : opensAtMs + 60 * 60 * 1000;

  const quizId =
    input.quizId && /^[a-zA-Z0-9_-]{1,128}$/.test(input.quizId)
      ? input.quizId
      : `quiz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const caps = await fetchServerCapabilities();
  let useServerKeyIsolation = false;
  if (caps.serverGradingReady) {
    try {
      const headers = await getCurrentUserAuthHeaders();
      const keyRes = await fetch(`/api/mcq/keys/${encodeURIComponent(quizId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          questions: fullQuestions.map((q) => ({
            id: q.id,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          })),
        }),
      });
      if (keyRes.ok) {
        useServerKeyIsolation = true;
      }
    } catch {
      useServerKeyIsolation = false;
    }
  }

  const storedQuestions = useServerKeyIsolation
    ? sanitizeQuestionsForFirestore(fullQuestions, true)
    : fullQuestions;

  const payload = {
    title: input.title.trim().slice(0, 120) || 'Year 1 MCQ Quiz',
    description: input.description.trim().slice(0, 400),
    topic: input.topic.trim().slice(0, 80) || 'Year 1 Core',
    yearGroup: input.yearGroup ?? 'year1',
    sourceType: input.sourceType,
    status: input.status,
    opensAt: Timestamp.fromMillis(opensAtMs),
    closesAt: Timestamp.fromMillis(closesAtMs),
    manualOverride: input.manualOverride,
    timeLimitMinutes:
      input.timeLimitMinutes === null
        ? null
        : Math.max(1, Math.min(180, Math.round(input.timeLimitMinutes))),
    allowResubmission: Boolean(input.allowResubmission),
    maxAttempts: input.allowResubmission
      ? Math.max(0, Math.min(20, Math.round(input.maxAttempts)))
      : 1,
    scoringPolicy: input.scoringPolicy,
    showAnswersPolicy: input.showAnswersPolicy,
    shuffleQuestions: Boolean(input.shuffleQuestions),
    shuffleOptions: Boolean(input.shuffleOptions),
    serverGraded: useServerKeyIsolation,
    questions: storedQuestions,
    updatedAt: serverTimestamp(),
  };

  const path = `mcqQuizzes/${quizId}`;
  try {
    if (isExisting) {
      await updateDoc(doc(db, 'mcqQuizzes', quizId), payload);
    } else {
      await setDoc(doc(db, 'mcqQuizzes', quizId), {
        quizId,
        ...payload,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    return quizId;
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateMcqQuizQuickControl(
  quiz: McqQuiz,
  patch: {
    status?: McqQuizStatus;
    manualOverride?: McqManualOverride;
    closesAtMs?: number;
  }
): Promise<void> {
  const path = `mcqQuizzes/${quiz.quizId}`;
  try {
    const updateBody: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updateBody.status = patch.status;
    if (patch.manualOverride !== undefined) updateBody.manualOverride = patch.manualOverride;
    if (patch.closesAtMs !== undefined) {
      const safeClose = Math.max(quiz.opensAtMs + 60_000, patch.closesAtMs);
      updateBody.closesAt = Timestamp.fromMillis(safeClose);
    }
    await updateDoc(doc(db, 'mcqQuizzes', quiz.quizId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMcqQuizAndSubmissions(quizId: string): Promise<void> {
  const path = `mcqQuizzes/${quizId}`;
  try {
    const subsSnap = await getDocs(
      query(collection(db, 'mcqSubmissions'), where('quizId', '==', quizId), limit(400))
    );
    const batch = writeBatch(db);
    subsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'mcqQuizzes', quizId));
    await batch.commit();
    try {
      const headers = await getCurrentUserAuthHeaders();
      await fetch(`/api/mcq/keys/${encodeURIComponent(quizId)}`, { method: 'DELETE', headers });
    } catch {
      // Optional private key cleanup
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// FIRESTORE SUBMISSION OPERATIONS
// =========================================================

export async function submitMcqQuizAttempt(params: {
  studentAccount: StudentAccountRecord;
  quiz: McqQuiz;
  attemptNumber: number;
  answers: Record<string, number>;
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  elapsedSeconds: number;
  autoSubmitted: boolean;
}): Promise<{
  submission: McqSubmission;
  unlockedReviewKeys?: { id: string; correctIndex: 0 | 1 | 2 | 3; explanation: string }[];
}> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== params.studentAccount.authUid) {
    throw new Error('Sign in with your Student ID to submit this quiz.');
  }

  const safeAnswers: Record<string, number> = {};
  for (const q of params.quiz.questions) {
    const val = params.answers[q.id];
    safeAnswers[q.id] =
      typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
  }

  // Server-graded quizzes never compute scores or expose keys client-side
  if (params.quiz.serverGraded) {
    const headers = await getCurrentUserAuthHeaders();
    const res = await fetch('/api/mcq/submit', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        quizId: params.quiz.quizId,
        attemptNumber: Math.max(1, Math.min(50, Math.round(params.attemptNumber))),
        answers: safeAnswers,
        elapsedSeconds: Math.max(0, Math.min(86400, Math.round(params.elapsedSeconds))),
        autoSubmitted: Boolean(params.autoSubmitted),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      submission?: McqSubmission;
      unlockedReviewKeys?: { id: string; correctIndex: 0 | 1 | 2 | 3; explanation: string }[];
      error?: string;
    };
    if (!res.ok || !data.submission) {
      throw new Error(data.error || `Server quiz grading failed (HTTP ${res.status}).`);
    }
    return {
      submission: data.submission,
      unlockedReviewKeys: data.unlockedReviewKeys,
    };
  }

  // Deterministic ID prevents duplicate replay of the same attemptNumber
  const submissionId = `${params.studentAccount.studentId}_${params.quiz.quizId}_a${params.attemptNumber}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);

  const docData = {
    submissionId,
    quizId: params.quiz.quizId,
    quizTitle: params.quiz.title.slice(0, 120),
    studentId: params.studentAccount.studentId,
    authUid: uid,
    cohortLabel: params.studentAccount.cohortLabel.slice(0, 64),
    yearGroup: params.studentAccount.yearGroup,
    attemptNumber: Math.max(1, Math.min(50, Math.round(params.attemptNumber))),
    answers: safeAnswers,
    correctCount: Math.max(0, Math.min(params.totalQuestions, Math.round(params.correctCount))),
    totalQuestions: Math.max(1, Math.min(50, Math.round(params.totalQuestions))),
    scorePercent: Math.max(0, Math.min(100, Math.round(params.scorePercent))),
    elapsedSeconds: Math.max(0, Math.min(86400, Math.round(params.elapsedSeconds))),
    autoSubmitted: Boolean(params.autoSubmitted),
    submittedAt: serverTimestamp(),
  };

  const path = `mcqSubmissions/${submissionId}`;
  try {
    await setDoc(doc(db, 'mcqSubmissions', submissionId), docData);
    return {
      submission: {
        ...docData,
        submittedAtMs: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAuthorizedQuizReview(
  quizId: string
): Promise<{
  allowed: boolean;
  keys?: { id: string; correctIndex: 0 | 1 | 2 | 3; explanation: string }[];
}> {
  const headers = await getCurrentUserAuthHeaders();
  const res = await fetch(`/api/mcq/review/${encodeURIComponent(quizId)}`, { headers });
  if (!res.ok) return { allowed: false };
  return (await res.json()) as {
    allowed: boolean;
    keys?: { id: string; correctIndex: 0 | 1 | 2 | 3; explanation: string }[];
  };
}

export async function fetchStudentMcqSubmissions(authUid: string): Promise<McqSubmission[]> {
  const path = 'mcqSubmissions';
  try {
    const q = query(collection(db, path), where('authUid', '==', authUid), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSubmissionDoc(d.data()))
      .sort((a, b) => b.submittedAtMs - a.submittedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllMcqSubmissions(): Promise<McqSubmission[]> {
  const path = 'mcqSubmissions';
  try {
    const q = query(collection(db, path), orderBy('submittedAt', 'desc'), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapSubmissionDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =========================================================
// SERVER-SIDE GEMINI QUIZ STUDIO API CALLS
// =========================================================

async function getTutorAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Tutor session required. Please sign in as Tutor Admin.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export interface QuizFilePayload {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export interface AiQuizDraftResult {
  title: string;
  description: string;
  topic: string;
  questions: McqQuestion[];
  warnings: string[];
}

export async function readFileAsBase64Payload(file: File): Promise<QuizFilePayload> {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('File must be 10 MB or smaller.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
  const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    base64Data,
  };
}

export async function callGenerateMcqQuizApi(params: {
  topic?: string;
  promptText?: string;
  questionCount: number;
  difficulty: 'foundation' | 'intermediate' | 'challenge' | 'mixed';
  questionStyle: 'recall' | 'scenario' | 'mixed';
  extraInstructions?: string;
  file?: QuizFilePayload;
}): Promise<AiQuizDraftResult> {
  const headers = await getTutorAuthHeaders();
  const res = await fetch('/api/quizzes/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as AiQuizDraftResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Quiz generation failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function callParseTeacherDocApi(params: {
  rawText?: string;
  defaultTitle?: string;
  file?: QuizFilePayload;
}): Promise<AiQuizDraftResult> {
  const headers = await getTutorAuthHeaders();
  const res = await fetch('/api/quizzes/parse', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as AiQuizDraftResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Document parsing failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function callRegenerateMcqItemApi(params: {
  quizTitle: string;
  topic: string;
  existingStems: string[];
  difficulty: McqDifficulty;
  currentPrompt?: string;
  instruction?: string;
}): Promise<McqQuestion> {
  const headers = await getTutorAuthHeaders();
  const res = await fetch('/api/quizzes/regenerate-item', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    question?: McqQuestion;
    error?: string;
  };
  if (!res.ok || !data.question) {
    throw new Error(data.error || `Could not regenerate question (HTTP ${res.status}).`);
  }
  return data.question;
}
