import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { StudentAccountRecord } from './cloudService';
import {
  clampPresenceInt,
  PresenceState,
  sanitizePresenceText,
  StudentActivityDescriptor,
  StudentPresenceRecord,
} from './presenceEngine';

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as Timestamp).toMillis === 'function'
  ) {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

function mapPresenceDoc(data: Record<string, unknown>): StudentPresenceRecord {
  const rawState = String(data.state ?? 'offline');
  const state: PresenceState =
    rawState === 'active' ||
    rawState === 'idle' ||
    rawState === 'hidden' ||
    rawState === 'offline'
      ? rawState
      : 'offline';

  return {
    studentId: String(data.studentId ?? ''),
    authUid: String(data.authUid ?? ''),
    yearGroup: data.yearGroup === 'year1' ? 'year1' : 'year2',
    cohortLabel: String(data.cohortLabel ?? ''),
    sessionId: String(data.sessionId ?? ''),
    state,
    activityScreen: String(data.activityScreen ?? 'hub'),
    activityTitle: String(data.activityTitle ?? 'Portal'),
    activityDetail: String(data.activityDetail ?? ''),
    sessionStartedAtMs: Number(data.sessionStartedAtMs ?? Date.now()),
    lastInteractionAtMs: Number(data.lastInteractionAtMs ?? Date.now()),
    activeSeconds: Number(data.activeSeconds ?? 0),
    idleSeconds: Number(data.idleSeconds ?? 0),
    tabBlurCount: Number(data.tabBlurCount ?? 0),
    heartbeatAtMs: timestampToMs(data.heartbeatAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export interface PresenceHeartbeatPayload {
  account: StudentAccountRecord;
  sessionId: string;
  state: PresenceState;
  activity: StudentActivityDescriptor;
  sessionStartedAtMs: number;
  lastInteractionAtMs: number;
  activeSeconds: number;
  idleSeconds: number;
  tabBlurCount: number;
}

/**
 * Writes the signed-in student's live presence & active/idle heartbeat to /studentPresence/{studentId}.
 * Strictly adheres to the StudentPresence schema in firebase-blueprint.json & firestore.rules.
 */
export async function upsertStudentPresenceHeartbeat(
  payload: PresenceHeartbeatPayload
): Promise<void> {
  const studentId = payload.account.studentId;
  const path = `studentPresence/${studentId}`;
  const nowFloor = Math.max(1600000000000, Math.min(4102444800000, Date.now()));
  const safeSessionStart = clampPresenceInt(payload.sessionStartedAtMs, 1600000000000, nowFloor + 60_000);
  const safeLastInteract = clampPresenceInt(payload.lastInteractionAtMs, 1600000000000, nowFloor + 60_000);
  const safeSessionId = payload.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'session';

  try {
    await setDoc(doc(db, 'studentPresence', studentId), {
      studentId,
      authUid: payload.account.authUid,
      yearGroup: payload.account.yearGroup === 'year1' ? 'year1' : 'year2',
      cohortLabel: sanitizePresenceText(payload.account.cohortLabel, 64, 'Cohort'),
      sessionId: safeSessionId,
      state: payload.state,
      activityScreen: sanitizePresenceText(payload.activity.screen, 40, 'hub'),
      activityTitle: sanitizePresenceText(payload.activity.title, 120, 'Assessment Portal'),
      activityDetail: sanitizePresenceText(payload.activity.detail, 140, ''),
      sessionStartedAtMs: safeSessionStart,
      lastInteractionAtMs: safeLastInteract,
      activeSeconds: clampPresenceInt(payload.activeSeconds, 0, 86400),
      idleSeconds: clampPresenceInt(payload.idleSeconds, 0, 86400),
      tabBlurCount: clampPresenceInt(payload.tabBlurCount, 0, 5000),
      heartbeatAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Surface structured error context for diagnostics without crashing the student's active quiz
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Non-fatal: student can continue assessment even on transient network drop
    }
  }
}

/**
 * Tutor-only live Firestore subscription to /studentPresence (bounded to 250 student docs).
 * Automatically updates in real time whenever any Year 1 or Year 2 student connects, switches task, goes idle, or disconnects.
 */
export function subscribeToClassroomPresence(
  onUpdate: (presenceByStudentId: Record<string, StudentPresenceRecord>) => void,
  onError?: (message: string) => void
): Unsubscribe {
  const path = 'studentPresence';
  const liveQuery = query(collection(db, path), limit(250));
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const map: Record<string, StudentPresenceRecord> = {};
      snapshot.docs.forEach((d) => {
        const mapped = mapPresenceDoc(d.data() as Record<string, unknown>);
        if (mapped.studentId) {
          map[mapped.studentId] = mapped;
        }
      });
      onUpdate(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped.message : 'Unable to stream live presence.');
        }
      }
    }
  );
}
