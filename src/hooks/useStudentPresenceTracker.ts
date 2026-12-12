import { useCallback, useEffect, useRef } from 'react';
import type { StudentAccountRecord } from '../game/cloudService';
import { upsertStudentPresenceHeartbeat } from '../game/presenceCloudService';
import {
  HEARTBEAT_INTERVAL_MS,
  IDLE_THRESHOLD_MS,
  PresenceState,
  StudentActivityDescriptor,
} from '../game/presenceEngine';

function createSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `sess_${Date.now().toString(36)}_${rand}`;
}

/**
 * Tracks a signed-in student's real-time presence, active/idle durations, tab switches,
 * and current screen/quiz/task activity, syncing compact heartbeats to Firestore.
 * Quota-safe: never writes on keystrokes or pointer moves; writes only on transitions,
 * debounced activity changes, and 30-second heartbeats.
 */
export function useStudentPresenceTracker(
  account: StudentAccountRecord | null,
  activity: StudentActivityDescriptor
): { markOfflineNow: () => Promise<void> } {
  const accountRef = useRef<StudentAccountRecord | null>(account);
  const activityRef = useRef<StudentActivityDescriptor>(activity);
  const sessionIdRef = useRef<string>(createSessionId());
  const sessionStartedAtRef = useRef<number>(Date.now());
  const lastInteractionAtRef = useRef<number>(Date.now());
  const activeSecondsRef = useRef<number>(0);
  const idleSecondsRef = useRef<number>(0);
  const tabBlurCountRef = useRef<number>(0);
  const stateRef = useRef<PresenceState>('active');
  const lastSentAtRef = useRef<number>(0);
  const lastActivitySigRef = useRef<string>('');
  const activityDebounceRef = useRef<number | null>(null);

  accountRef.current = account;
  activityRef.current = activity;

  const sendHeartbeat = useCallback(
    async (overrideState?: PresenceState) => {
      const currentAccount = accountRef.current;
      if (!currentAccount || currentAccount.status !== 'active') return;
      const effectiveState = overrideState ?? stateRef.current;
      lastSentAtRef.current = Date.now();
      await upsertStudentPresenceHeartbeat({
        account: currentAccount,
        sessionId: sessionIdRef.current,
        state: effectiveState,
        activity: activityRef.current,
        sessionStartedAtMs: sessionStartedAtRef.current,
        lastInteractionAtMs: lastInteractionAtRef.current,
        activeSeconds: activeSecondsRef.current,
        idleSeconds: idleSecondsRef.current,
        tabBlurCount: tabBlurCountRef.current,
      });
    },
    []
  );

  const markOfflineNow = useCallback(async () => {
    stateRef.current = 'offline';
    await sendHeartbeat('offline');
  }, [sendHeartbeat]);

  const studentUidKey = account ? `${account.studentId}:${account.authUid}` : '';

  // Start a fresh tracked session whenever an active student signs in
  useEffect(() => {
    if (!studentUidKey || !account) return;

    const now = Date.now();
    sessionIdRef.current = createSessionId();
    sessionStartedAtRef.current = now;
    lastInteractionAtRef.current = now;
    activeSecondsRef.current = 0;
    idleSecondsRef.current = 0;
    tabBlurCountRef.current = 0;
    stateRef.current =
      typeof document !== 'undefined' && document.visibilityState === 'hidden'
        ? 'hidden'
        : 'active';
    lastActivitySigRef.current = `${activityRef.current.screen}|${activityRef.current.title}|${activityRef.current.detail}`;

    void sendHeartbeat(stateRef.current);

    let lastMouseStamp = 0;
    const markUserInteraction = (isMouseMove = false) => {
      const ts = Date.now();
      if (isMouseMove && ts - lastMouseStamp < 2000) return;
      if (isMouseMove) lastMouseStamp = ts;
      lastInteractionAtRef.current = ts;
      if (
        stateRef.current === 'idle' &&
        (typeof document === 'undefined' || document.visibilityState === 'visible')
      ) {
        stateRef.current = 'active';
        void sendHeartbeat('active');
      }
    };

    const onKeyDown = () => markUserInteraction(false);
    const onPointerDown = () => markUserInteraction(false);
    const onTouchStart = () => markUserInteraction(false);
    const onScroll = () => markUserInteraction(true);
    const onMouseMove = () => markUserInteraction(true);
    const onFocus = () => markUserInteraction(false);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (stateRef.current !== 'hidden') {
          tabBlurCountRef.current += 1;
          stateRef.current = 'hidden';
          void sendHeartbeat('hidden');
        }
      } else {
        lastInteractionAtRef.current = Date.now();
        if (stateRef.current !== 'active') {
          stateRef.current = 'active';
          void sendHeartbeat('active');
        }
      }
    };

    const onPageHide = () => {
      stateRef.current = 'offline';
      void sendHeartbeat('offline');
    };

    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('focus', onFocus, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    const tickInterval = window.setInterval(() => {
      const ts = Date.now();
      const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      const sinceInteraction = ts - lastInteractionAtRef.current;

      if (hidden) {
        idleSecondsRef.current += 1;
        if (stateRef.current !== 'hidden') {
          stateRef.current = 'hidden';
          void sendHeartbeat('hidden');
        }
      } else if (sinceInteraction >= IDLE_THRESHOLD_MS) {
        idleSecondsRef.current += 1;
        if (stateRef.current !== 'idle') {
          stateRef.current = 'idle';
          void sendHeartbeat('idle');
        }
      } else {
        activeSecondsRef.current += 1;
        if (stateRef.current !== 'active') {
          stateRef.current = 'active';
          void sendHeartbeat('active');
        }
      }

      if (ts - lastSentAtRef.current >= HEARTBEAT_INTERVAL_MS) {
        void sendHeartbeat();
      }
    }, 1000);

    return () => {
      window.clearInterval(tickInterval);
      if (activityDebounceRef.current !== null) {
        window.clearTimeout(activityDebounceRef.current);
        activityDebounceRef.current = null;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [studentUidKey, sendHeartbeat]);

  // Debounced heartbeat whenever the student moves to a new quiz, task, phase, or question
  useEffect(() => {
    if (!studentUidKey) return;
    const sig = `${activity.screen}|${activity.title}|${activity.detail}`;
    if (sig === lastActivitySigRef.current) return;
    lastActivitySigRef.current = sig;

    if (activityDebounceRef.current !== null) {
      window.clearTimeout(activityDebounceRef.current);
    }
    activityDebounceRef.current = window.setTimeout(() => {
      activityDebounceRef.current = null;
      void sendHeartbeat();
    }, 1500);
  }, [studentUidKey, activity.screen, activity.title, activity.detail, sendHeartbeat]);

  return { markOfflineNow };
}
