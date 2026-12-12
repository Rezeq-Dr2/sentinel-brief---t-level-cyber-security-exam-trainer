import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import {
  auth,
  db,
  getProvisioningAuth,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  BOOTSTRAPPED_TUTOR_EMAIL,
  buildBatchCredentials,
  buildStudentAuthEmail,
  COHORT_LABEL_MAX_LENGTH,
  GeneratedCredentialItem,
  generateTemporaryPassword,
  isBootstrappedTutorEmail,
  isValidStudentCode,
  normalizeStudentCode,
  parseStudentIdFromAuthEmail,
  StudentCodeFormat,
  truncateDossierForFirestore,
} from './accountValidation';
import {
  BoardroomPushbackSubmission,
  ExtendedDeliverablesSubmission,
  FinalExamReport,
  GameMode,
  ResponseFormat,
  SavedExamDraft,
  SavedScenarioProgress,
  Task1aSubmission,
  Task1bSubmission,
  Task1cSubmission,
  TaskPhase,
  TLevelBand,
  TLevelGrade,
} from './types';

export interface StudentAccountRecord {
  studentId: string;
  authUid: string;
  authVersion: number;
  cohortLabel: string;
  yearGroup: 'year1' | 'year2';
  mustChangePassword: boolean;
  status: 'active' | 'disabled';
  createdAtMs: number;
  updatedAtMs: number;
  lastLoginAtMs: number | null;
}

export interface CloudExamAttempt {
  attemptId: string;
  studentId: string;
  authUid: string;
  scenarioId: string;
  scenarioTitle: string;
  mode: GameMode;
  responseFormat: ResponseFormat;
  grade: TLevelGrade;
  overallPercent: number;
  totalPoints: number;
  maxPoints: number;
  task1aPercent: number;
  task1bPercent: number;
  task1cPercent: number;
  task1aBand: TLevelBand;
  task1bBand: TLevelBand;
  task1cBand: TLevelBand;
  evidenceBonusPoints: number;
  pushbackBonusPoints: number;
  attacksBlocked: number;
  totalAttacks: number;
  simulatedLossGbp: number;
  elapsedSeconds: number;
  dossierText: string;
  createdAtMs: number;
}

export type ActiveSession =
  | { role: 'guest' }
  | { role: 'tutor'; uid: string; email: string }
  | {
      role: 'student';
      uid: string;
      account: StudentAccountRecord;
      tempPasswordUsed?: string;
    };

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

function mapStudentAccount(data: Record<string, unknown>): StudentAccountRecord {
  return {
    studentId: String(data.studentId ?? ''),
    authUid: String(data.authUid ?? ''),
    authVersion: Number(data.authVersion ?? 1),
    cohortLabel: String(data.cohortLabel ?? 'Y2 Cyber Security'),
    yearGroup: data.yearGroup === 'year1' ? 'year1' : 'year2',
    mustChangePassword: Boolean(data.mustChangePassword),
    status: data.status === 'disabled' ? 'disabled' : 'active',
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
    lastLoginAtMs: data.lastLoginAt ? timestampToMs(data.lastLoginAt) : null,
  };
}

function mapExamAttempt(data: Record<string, unknown>): CloudExamAttempt {
  return {
    attemptId: String(data.attemptId ?? ''),
    studentId: String(data.studentId ?? ''),
    authUid: String(data.authUid ?? ''),
    scenarioId: String(data.scenarioId ?? ''),
    scenarioTitle: String(data.scenarioTitle ?? ''),
    mode: data.mode === 'mock' ? 'mock' : 'study',
    responseFormat: data.responseFormat === 'written' ? 'written' : 'guided',
    grade: (data.grade as TLevelGrade) ?? 'Unclassified',
    overallPercent: Number(data.overallPercent ?? 0),
    totalPoints: Number(data.totalPoints ?? 0),
    maxPoints: Number(data.maxPoints ?? 440),
    task1aPercent: Number(data.task1aPercent ?? 0),
    task1bPercent: Number(data.task1bPercent ?? 0),
    task1cPercent: Number(data.task1cPercent ?? 0),
    task1aBand: Number(data.task1aBand ?? 0) as TLevelBand,
    task1bBand: Number(data.task1bBand ?? 0) as TLevelBand,
    task1cBand: Number(data.task1cBand ?? 0) as TLevelBand,
    evidenceBonusPoints: Number(data.evidenceBonusPoints ?? 0),
    pushbackBonusPoints: Number(data.pushbackBonusPoints ?? 0),
    attacksBlocked: Number(data.attacksBlocked ?? 0),
    totalAttacks: Number(data.totalAttacks ?? 4),
    simulatedLossGbp: Number(data.simulatedLossGbp ?? 0),
    elapsedSeconds: Number(data.elapsedSeconds ?? 0),
    dossierText: String(data.dossierText ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

function isEmailPasswordDisabledError(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    code === 'auth/configuration-not-found' ||
    msg.includes('operation-not-allowed') ||
    msg.includes('configuration-not-found')
  );
}

let tutorSignInInFlight = false;

async function extractGoogleIdentity(user: User): Promise<{
  email: string | null;
  emailVerified: boolean;
}> {
  let tokenEmail: string | null = null;
  let tokenVerified = false;

  try {
    const tokenResult = await user.getIdTokenResult();
    tokenEmail =
      typeof tokenResult.claims.email === 'string' && tokenResult.claims.email.trim().length > 0
        ? tokenResult.claims.email.trim()
        : null;
    tokenVerified = tokenResult.claims.email_verified === true;
  } catch {
    // Fallback to user profile properties below
  }

  const googleProviderProfile = user.providerData.find((p) => p.providerId === 'google.com');
  const fallbackProfileEmail =
    googleProviderProfile?.email?.trim() ||
    user.providerData.find((p) => Boolean(p.email))?.email?.trim() ||
    null;

  const email = tokenEmail || user.email?.trim() || fallbackProfileEmail;
  const emailVerified =
    tokenVerified || user.emailVerified || Boolean(googleProviderProfile?.email);

  return { email, emailVerified };
}

/**
 * Resolve current Firebase Auth User into Tutor, Student, or Guest session.
 */
export async function resolveAuthSession(
  user: User | null,
  options?: { autoSignOutUnauthorized?: boolean }
): Promise<ActiveSession> {
  if (!user) return { role: 'guest' };

  const shouldSignOutUnauthorized =
    options?.autoSignOutUnauthorized ?? !tutorSignInInFlight;

  // 1. Check if synthetic student account
  const parsedStudentId = parseStudentIdFromAuthEmail(user.email);
  if (parsedStudentId) {
    try {
      const snap = await getDoc(doc(db, 'studentAccounts', parsedStudentId));
      if (!snap.exists()) {
        if (shouldSignOutUnauthorized) await signOut(auth);
        return { role: 'guest' };
      }
      const account = mapStudentAccount(snap.data());
      if (account.authUid !== user.uid || account.status !== 'active') {
        if (shouldSignOutUnauthorized) await signOut(auth);
        return { role: 'guest' };
      }
      return { role: 'student', uid: user.uid, account };
    } catch {
      if (shouldSignOutUnauthorized) await signOut(auth);
      return { role: 'guest' };
    }
  }

  // 2. Check if verified Tutor Admin (checks ID token claims, user.email, and providerData)
  const { email, emailVerified } = await extractGoogleIdentity(user);
  if (email && emailVerified) {
    if (isBootstrappedTutorEmail(email)) {
      return { role: 'tutor', uid: user.uid, email };
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        return { role: 'tutor', uid: user.uid, email };
      }
    } catch {
      // Not an admin
    }
  }

  // Signed in with an unauthorized Google account -> sign out cleanly
  if (shouldSignOutUnauthorized) {
    await signOut(auth);
  }
  return { role: 'guest' };
}

/**
 * Tutor Sign-In via Google Login (pre-configured by Firebase).
 */
export async function signInTutorWithGoogle(): Promise<ActiveSession> {
  tutorSignInInFlight = true;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const identity = await extractGoogleIdentity(cred.user);
    const session = await resolveAuthSession(cred.user, { autoSignOutUnauthorized: false });

    if (session.role !== 'tutor') {
      await signOut(auth);
      if (identity.email) {
        throw new Error(
          `Google signed in as "${identity.email}" (verified: ${identity.emailVerified ? 'yes' : 'no'}), which is not authorised as the Tutor Admin. Please select ${BOOTSTRAPPED_TUTOR_EMAIL} in the Google account chooser.`
        );
      }
      throw new Error(
        `Google did not return an email address for this sign-in. Please ensure ${BOOTSTRAPPED_TUTOR_EMAIL} is selected in the Google account chooser and try again.`
      );
    }
    return session;
  } finally {
    tutorSignInInFlight = false;
  }
}

/**
 * Student Sign-In using ONLY their pre-issued Student ID + Password.
 */
export async function signInStudentWithId(
  rawStudentId: string,
  password: string
): Promise<Extract<ActiveSession, { role: 'student' }>> {
  const studentId = normalizeStudentCode(rawStudentId);
  if (!isValidStudentCode(studentId)) {
    throw new Error('Enter a valid Student ID (e.g., Y2CYBER-01).');
  }
  if (!password) {
    throw new Error('Enter your password.');
  }

  // Look up non-PII credential version in studentDirectory
  const dirPath = `studentDirectory/${studentId}`;
  let authVersion = 1;
  try {
    const dirSnap = await getDoc(doc(db, 'studentDirectory', studentId));
    if (!dirSnap.exists()) {
      throw new Error('Student ID not recognised. Ask your tutor for your pre-issued ID.');
    }
    const dirData = dirSnap.data();
    if (!dirData.active) {
      throw new Error('This Student ID has been disabled by your tutor.');
    }
    authVersion = Number(dirData.authVersion ?? 1);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Student ID')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, dirPath);
  }

  const syntheticEmail = buildStudentAuthEmail(studentId, authVersion);

  let cred;
  try {
    cred = await signInWithEmailAndPassword(auth, syntheticEmail, password);
  } catch (error) {
    if (isEmailPasswordDisabledError(error)) {
      throw new Error('EMAIL_PASSWORD_DISABLED');
    }
    throw new Error('Incorrect Student ID or password. Please try again or ask your tutor for a reset.');
  }

  const accountPath = `studentAccounts/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'studentAccounts', studentId));
    if (!snap.exists()) {
      await signOut(auth);
      throw new Error('Student account record not found. Contact your tutor.');
    }
    const account = mapStudentAccount(snap.data());
    if (account.status !== 'active' || account.authUid !== cred.user.uid) {
      await signOut(auth);
      throw new Error('This credential is no longer active. Ask your tutor for your current login.');
    }

    // Record login timestamp if password change is already complete
    if (!account.mustChangePassword) {
      await updateDoc(doc(db, 'studentAccounts', studentId), {
        mustChangePassword: false,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      role: 'student',
      uid: cred.user.uid,
      account,
      tempPasswordUsed: account.mustChangePassword ? password : undefined,
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Student') || error.message.includes('credential'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, accountPath);
  }
}

/**
 * Completes the mandatory first-login password change in Firebase Auth + Firestore.
 */
export async function completeFirstLoginPasswordChange(
  account: StudentAccountRecord,
  newPassword: string
): Promise<StudentAccountRecord> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== account.authUid) {
    throw new Error('Your session expired. Please sign in again with your temporary password.');
  }

  await updatePassword(currentUser, newPassword);

  const path = `studentAccounts/${account.studentId}`;
  try {
    await updateDoc(doc(db, 'studentAccounts', account.studentId), {
      mustChangePassword: false,
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...account,
      mustChangePassword: false,
      lastLoginAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

/**
 * Persist a student's completed mock exam report & dossier to Firestore.
 */
export async function saveStudentExamAttempt(params: {
  studentAccount: StudentAccountRecord;
  report: FinalExamReport;
  dossierText: string;
}): Promise<string> {
  const { studentAccount, report, dossierText } = params;
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== studentAccount.authUid) {
    throw new Error('Not signed in as active student.');
  }

  const attemptId = `${studentAccount.studentId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `examAttempts/${attemptId}`;

  try {
    await setDoc(doc(db, 'examAttempts', attemptId), {
      attemptId,
      studentId: studentAccount.studentId,
      authUid: uid,
      scenarioId: report.scenarioId,
      scenarioTitle: report.scenarioTitle.slice(0, 120),
      mode: report.mode,
      responseFormat: report.responseFormat ?? 'guided',
      grade: report.grade,
      overallPercent: Math.max(0, Math.min(100, Math.round(report.overallPercent))),
      totalPoints: Math.max(0, Math.round(report.totalPoints)),
      maxPoints: Math.max(1, Math.round(report.maxPoints)),
      task1aPercent: Math.max(0, Math.min(100, Math.round(report.task1aPercent))),
      task1bPercent: Math.max(0, Math.min(100, Math.round(report.task1bPercent))),
      task1cPercent: Math.max(0, Math.min(100, Math.round(report.task1cPercent))),
      task1aBand: report.task1aBand,
      task1bBand: report.task1bBand,
      task1cBand: report.task1cBand,
      evidenceBonusPoints: Math.max(0, Math.round(report.evidenceBonusPoints ?? 0)),
      pushbackBonusPoints: Math.max(0, Math.round(report.pushbackBonusPoints ?? 0)),
      attacksBlocked: Math.max(0, Math.round(report.attacksBlocked ?? 0)),
      totalAttacks: Math.max(1, Math.round(report.totalAttacks ?? 4)),
      simulatedLossGbp: Math.max(0, Math.round(report.simulatedLossGbp ?? 0)),
      elapsedSeconds: Math.max(0, Math.round(report.elapsedSeconds)),
      dossierText: truncateDossierForFirestore(dossierText),
      createdAt: serverTimestamp(),
    });
    return attemptId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Fetch a student's own historical exam attempts and compute best scenario badges.
 */
export async function fetchStudentSavedProgress(
  authUid: string
): Promise<Record<string, SavedScenarioProgress>> {
  const path = 'examAttempts';
  try {
    const q = query(
      collection(db, path),
      where('authUid', '==', authUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const progress: Record<string, SavedScenarioProgress> = {};

    snap.forEach((docSnap) => {
      const attempt = mapExamAttempt(docSnap.data());
      const prev = progress[attempt.scenarioId];
      if (!prev || attempt.overallPercent >= prev.bestPercent) {
        progress[attempt.scenarioId] = {
          bestPercent: attempt.overallPercent,
          bestGrade: attempt.grade,
          attempts: (prev?.attempts ?? 0) + 1,
          lastPlayedIso: new Date(attempt.createdAtMs).toISOString(),
        };
      } else {
        progress[attempt.scenarioId] = {
          ...prev,
          attempts: prev.attempts + 1,
        };
      }
    });

    return progress;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildDraftDocId(studentId: string, scenarioId: string): string {
  return `${studentId}_${scenarioId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
}

/**
 * Save or update an in-progress mock exam draft in Firestore for multi-lesson resume.
 */
export async function saveStudentExamDraft(params: {
  studentAccount: StudentAccountRecord;
  draft: SavedExamDraft;
}): Promise<void> {
  const { studentAccount, draft } = params;
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== studentAccount.authUid) {
    throw new Error('Not signed in as active student.');
  }

  const draftId = buildDraftDocId(studentAccount.studentId, draft.scenarioId);
  const path = `examDrafts/${draftId}`;

  const safeDeliverableDrafts = {
    executiveSummary: (draft.deliverableDrafts.executiveSummary ?? '').slice(0, 8000),
    phasedRoadmap: (draft.deliverableDrafts.phasedRoadmap ?? '').slice(0, 8000),
    testingAndDr: (draft.deliverableDrafts.testingAndDr ?? '').slice(0, 8000),
  };

  try {
    await setDoc(doc(db, 'examDrafts', draftId), {
      draftId,
      studentId: studentAccount.studentId,
      authUid: uid,
      scenarioId: draft.scenarioId,
      mode: draft.mode,
      responseFormat: draft.responseFormat,
      timerLimitSeconds: Math.max(300, Math.min(21600, Math.round(draft.timerLimitSeconds))),
      phase: draft.phase,
      highestUnlockedPhase: draft.highestUnlockedPhase,
      elapsedSeconds: Math.max(0, Math.min(86400, Math.round(draft.elapsedSeconds))),
      pushbackTriggered: Boolean(draft.pushbackTriggered),
      task1a: stripUndefinedDeep(draft.task1a),
      task1b: stripUndefinedDeep(draft.task1b),
      task1c: stripUndefinedDeep(draft.task1c),
      pushback: draft.pushback ? stripUndefinedDeep(draft.pushback) : null,
      deliverableDrafts: safeDeliverableDrafts,
      deliverablesSubmission: draft.deliverablesSubmission
        ? stripUndefinedDeep(draft.deliverablesSubmission)
        : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Fetch all active saved exam drafts for the signed-in student.
 */
export async function fetchStudentExamDrafts(
  authUid: string
): Promise<Record<string, SavedExamDraft>> {
  const path = 'examDrafts';
  try {
    const q = query(collection(db, path), where('authUid', '==', authUid), limit(20));
    const snap = await getDocs(q);
    const drafts: Record<string, SavedExamDraft> = {};

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const scenarioId = String(data.scenarioId ?? '');
      if (!scenarioId) return;
      const deliverableDraftsRaw = (data.deliverableDrafts ?? {}) as Record<string, unknown>;
      drafts[scenarioId] = {
        scenarioId,
        mode: data.mode === 'mock' ? 'mock' : 'study',
        responseFormat: data.responseFormat === 'written' ? 'written' : 'guided',
        timerLimitSeconds: Number(data.timerLimitSeconds ?? 900),
        phase: (data.phase as TaskPhase) ?? '1a',
        highestUnlockedPhase: (data.highestUnlockedPhase as TaskPhase) ?? '1a',
        elapsedSeconds: Number(data.elapsedSeconds ?? 0),
        task1a: (data.task1a ?? {}) as Record<string, Task1aSubmission>,
        task1b: (data.task1b ?? {}) as Record<string, Task1bSubmission>,
        task1c: (data.task1c ?? {}) as Record<string, Task1cSubmission>,
        pushback: (data.pushback ?? null) as BoardroomPushbackSubmission | null,
        pushbackTriggered: Boolean(data.pushbackTriggered),
        deliverableDrafts: {
          executiveSummary: String(deliverableDraftsRaw.executiveSummary ?? ''),
          phasedRoadmap: String(deliverableDraftsRaw.phasedRoadmap ?? ''),
          testingAndDr: String(deliverableDraftsRaw.testingAndDr ?? ''),
        },
        deliverablesSubmission: (data.deliverablesSubmission ?? null) as
          | ExtendedDeliverablesSubmission
          | null,
        updatedAtIso: new Date(timestampToMs(data.updatedAt)).toISOString(),
      };
    });

    return drafts;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Delete a student's saved draft once the mock exam is submitted or discarded.
 */
export async function deleteStudentExamDraft(
  studentAccount: StudentAccountRecord,
  scenarioId: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== studentAccount.authUid) return;
  const draftId = buildDraftDocId(studentAccount.studentId, scenarioId);
  const path = `examDrafts/${draftId}`;
  try {
    await deleteDoc(doc(db, 'examDrafts', draftId));
  } catch {
    // Draft may not exist; ignore non-existent deletes
  }
}

export type ModularTaskId =
  | 'csdc-bristol-task1'
  | 'csdc-bristol-task2'
  | 'csdc-bristol-task3'
  | 'esp-19601-task1'
  | 'esp-19601-task2'
  | 'esp-19601-task3'
  | 'esp-19601-task4a'
  | 'esp-19601-task4b';

export interface CloudModularDraft {
  taskId: ModularTaskId;
  elapsedSeconds: number;
  payload: Record<string, unknown>;
  updatedAtIso: string;
}

/**
 * Save or overwrite an in-progress CSDC Task 1, 2, or 3 draft to Firestore
 * so signed-in students can resume across shared college PCs.
 */
export async function saveStudentModularDraft(params: {
  studentAccount: StudentAccountRecord;
  taskId: ModularTaskId;
  elapsedSeconds: number;
  payload: Record<string, unknown>;
}): Promise<void> {
  const { studentAccount, taskId, elapsedSeconds, payload } = params;
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== studentAccount.authUid) {
    throw new Error('Not signed in as active student.');
  }

  const draftId = buildDraftDocId(studentAccount.studentId, taskId);
  const path = `modularDrafts/${draftId}`;

  try {
    await setDoc(doc(db, 'modularDrafts', draftId), {
      draftId,
      studentId: studentAccount.studentId,
      authUid: uid,
      taskId,
      elapsedSeconds: Math.max(0, Math.min(86400, Math.round(elapsedSeconds))),
      payload: stripUndefinedDeep(payload),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Fetch all active cloud-synced modular Task 1/2/3 drafts for the signed-in student.
 */
export async function fetchStudentModularDrafts(
  authUid: string
): Promise<Partial<Record<ModularTaskId, CloudModularDraft>>> {
  const path = 'modularDrafts';
  try {
    const q = query(collection(db, path), where('authUid', '==', authUid), limit(10));
    const snap = await getDocs(q);
    const out: Partial<Record<ModularTaskId, CloudModularDraft>> = {};

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const taskId = String(data.taskId ?? '') as ModularTaskId;
      if (
        taskId !== 'csdc-bristol-task1' &&
        taskId !== 'csdc-bristol-task2' &&
        taskId !== 'csdc-bristol-task3' &&
        taskId !== 'esp-19601-task1' &&
        taskId !== 'esp-19601-task2' &&
        taskId !== 'esp-19601-task3' &&
        taskId !== 'esp-19601-task4a' &&
        taskId !== 'esp-19601-task4b'
      ) {
        return;
      }
      out[taskId] = {
        taskId,
        elapsedSeconds: Number(data.elapsedSeconds ?? 0),
        payload: (data.payload ?? {}) as Record<string, unknown>,
        updatedAtIso: new Date(timestampToMs(data.updatedAt)).toISOString(),
      };
    });

    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Delete a student's cloud modular draft once the task is submitted or reset.
 */
export async function deleteStudentModularDraft(
  studentAccount: StudentAccountRecord,
  taskId: ModularTaskId
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== studentAccount.authUid) return;
  const draftId = buildDraftDocId(studentAccount.studentId, taskId);
  try {
    await deleteDoc(doc(db, 'modularDrafts', draftId));
  } catch {
    // Draft may not exist; ignore non-existent deletes
  }
}

// =========================================================
// TUTOR ADMIN OPERATIONS
// =========================================================

export async function fetchAllStudentAccounts(): Promise<StudentAccountRecord[]> {
  const path = 'studentAccounts';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapStudentAccount(d.data()))
      .sort((a, b) => a.studentId.localeCompare(b.studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllExamAttempts(): Promise<CloudExamAttempt[]> {
  const path = 'examAttempts';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapExamAttempt(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Tutor Admin: Batch-provision pre-issued Student IDs with temporary passwords.
 * Temporary passwords exist ONLY in memory for immediate tutor CSV export and are never saved to Firestore.
 */
export async function provisionStudentBatch(params: {
  prefix: string;
  startNumber: number;
  count: number;
  cohortLabel: string;
  yearGroup: 'year1' | 'year2';
  codeFormat?: StudentCodeFormat;
  existingIds: Set<string>;
  onProgress?: (done: number, total: number) => void;
  onItemCreated?: (item: GeneratedCredentialItem) => void;
}): Promise<{ created: GeneratedCredentialItem[]; skipped: string[] }> {
  // Always merge with the latest Firestore studentAccounts so stale UI state cannot cause overwrite conflicts
  const mergedExistingIds = new Set<string>(params.existingIds);
  try {
    const latestAccounts = await fetchAllStudentAccounts();
    latestAccounts.forEach((acc) => mergedExistingIds.add(acc.studentId));
  } catch {
    // Fall back to caller-provided existingIds if list refresh fails
  }

  const batchItems = buildBatchCredentials({
    prefix: params.prefix,
    startNumber: params.startNumber,
    count: params.count,
    cohortLabel: params.cohortLabel.slice(0, COHORT_LABEL_MAX_LENGTH),
    yearGroup: params.yearGroup,
    codeFormat: params.codeFormat,
    existingIds: mergedExistingIds,
  });

  if (batchItems.length === 0) {
    throw new Error('No new Student IDs could be generated (they may already exist).');
  }

  const provisionAuth = getProvisioningAuth();
  const created: GeneratedCredentialItem[] = [];
  const skipped: string[] = [];

  for (let i = 0; i < batchItems.length; i += 1) {
    const item = batchItems[i];

    // If a previously deleted/purged Student ID left an orphaned Firebase Auth email behind,
    // automatically advance authVersion (v1 -> v2 -> ... -> v25) so the ID can be re-issued cleanly.
    let newUid = '';
    let resolvedAuthVersion = 1;
    let allocated = false;

    for (let version = 1; version <= 25; version += 1) {
      const syntheticEmail = buildStudentAuthEmail(item.studentId, version);
      try {
        const cred = await createUserWithEmailAndPassword(
          provisionAuth,
          syntheticEmail,
          item.temporaryPassword
        );
        newUid = cred.user.uid;
        resolvedAuthVersion = version;
        allocated = true;
        await signOut(provisionAuth);
        break;
      } catch (error) {
        if (isEmailPasswordDisabledError(error)) {
          throw new Error('EMAIL_PASSWORD_DISABLED');
        }
        const code = (error as { code?: string })?.code ?? '';
        if (code === 'auth/email-already-in-use') {
          continue;
        }
        if (code === 'auth/too-many-requests') {
          throw new Error(
            `Firebase Authentication temporarily rate-limited batch creation after ${created.length} account(s). Wait 30–60 seconds and generate the remaining IDs.`
          );
        }
        throw error;
      }
    }

    if (!allocated || !newUid) {
      skipped.push(item.studentId);
      params.onProgress?.(i + 1, batchItems.length);
      continue;
    }

    const writePath = `studentAccounts/${item.studentId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'studentAccounts', item.studentId), {
        studentId: item.studentId,
        authUid: newUid,
        authVersion: resolvedAuthVersion,
        cohortLabel: item.cohortLabel,
        yearGroup: item.yearGroup,
        mustChangePassword: true,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: null,
      });
      batch.set(doc(db, 'studentDirectory', item.studentId), {
        studentId: item.studentId,
        authVersion: resolvedAuthVersion,
        active: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      created.push(item);
      params.onItemCreated?.(item);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, writePath);
    }

    params.onProgress?.(i + 1, batchItems.length);
  }

  return { created, skipped };
}

/**
 * Tutor Admin: Issue a new one-time temporary password by rotating authVersion (v1 -> v2).
 * Instantly revokes the student's forgotten credential via the Firestore Master Gate.
 */
export async function resetStudentPassword(
  account: StudentAccountRecord
): Promise<GeneratedCredentialItem> {
  const nextVersion = account.authVersion + 1;
  if (nextVersion > 99) {
    throw new Error('Maximum password reset count reached for this Student ID. Create a fresh ID.');
  }

  const temporaryPassword = generateTemporaryPassword();
  const nextEmail = buildStudentAuthEmail(account.studentId, nextVersion);
  const provisionAuth = getProvisioningAuth();

  let newUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(provisionAuth, nextEmail, temporaryPassword);
    newUid = cred.user.uid;
    await signOut(provisionAuth);
  } catch (error) {
    if (isEmailPasswordDisabledError(error)) {
      throw new Error('EMAIL_PASSWORD_DISABLED');
    }
    throw error;
  }

  const path = `studentAccounts/${account.studentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'studentAccounts', account.studentId), {
      authUid: newUid,
      authVersion: nextVersion,
      mustChangePassword: true,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'studentDirectory', account.studentId),
      {
        studentId: account.studentId,
        authVersion: nextVersion,
        active: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batch.delete(doc(db, 'studentPresence', account.studentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    studentId: account.studentId,
    temporaryPassword,
    cohortLabel: account.cohortLabel,
    yearGroup: account.yearGroup,
  };
}

export async function updateStudentYearGroup(
  studentId: string,
  yearGroup: 'year1' | 'year2'
): Promise<void> {
  const path = `studentAccounts/${studentId}`;
  try {
    await updateDoc(doc(db, 'studentAccounts', studentId), {
      yearGroup,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleStudentStatus(account: StudentAccountRecord): Promise<'active' | 'disabled'> {
  const nextStatus = account.status === 'active' ? 'disabled' : 'active';
  const path = `studentAccounts/${account.studentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'studentAccounts', account.studentId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'studentDirectory', account.studentId), {
      active: nextStatus === 'active',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentAndAttempts(studentId: string): Promise<void> {
  const path = `studentAccounts/${studentId}`;
  try {
    const [attemptsSnap, draftsSnap, modularDraftsSnap, mcqSubsSnap] = await Promise.all([
      getDocs(query(collection(db, 'examAttempts'), where('studentId', '==', studentId), limit(200))),
      getDocs(query(collection(db, 'examDrafts'), where('studentId', '==', studentId), limit(50))),
      getDocs(query(collection(db, 'modularDrafts'), where('studentId', '==', studentId), limit(20))),
      getDocs(query(collection(db, 'mcqSubmissions'), where('studentId', '==', studentId), limit(200))),
    ]);
    const batch = writeBatch(db);
    attemptsSnap.docs.forEach((d) => batch.delete(d.ref));
    draftsSnap.docs.forEach((d) => batch.delete(d.ref));
    modularDraftsSnap.docs.forEach((d) => batch.delete(d.ref));
    mcqSubsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'studentAccounts', studentId));
    batch.delete(doc(db, 'studentDirectory', studentId));
    batch.delete(doc(db, 'studentPresence', studentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * UK GDPR Storage Limitation: Purge all student accounts, directory entries, live presence, exam drafts, modular drafts, MCQ submissions, and exam attempts.
 */
export async function purgeEntireCohortData(): Promise<{ deletedCount: number }> {
  let deletedCount = 0;
  const collectionsToPurge = [
    'examAttempts',
    'examDrafts',
    'modularDrafts',
    'mcqSubmissions',
    'studentPresence',
    'studentAccounts',
    'studentDirectory',
  ] as const;

  for (const colName of collectionsToPurge) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(400)));
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => {
        batch.delete(d.ref);
        deletedCount += 1;
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }

  return { deletedCount };
}
