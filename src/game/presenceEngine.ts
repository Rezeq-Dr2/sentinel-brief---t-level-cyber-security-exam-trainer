import type { StudentAccountRecord } from './cloudService';

export const IDLE_THRESHOLD_MS = 60_000;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const OFFLINE_TIMEOUT_MS = 75_000;

export type PresenceState = 'active' | 'idle' | 'hidden' | 'offline';
export type LivePresenceStatus = 'active' | 'idle' | 'hidden' | 'offline' | 'never_connected';
export type LiveMonitorSortKey = 'status' | 'idle' | 'active' | 'tabSwitches' | 'studentId';

export interface StudentActivityDescriptor {
  screen: string;
  title: string;
  detail: string;
}

export interface StudentPresenceRecord {
  studentId: string;
  authUid: string;
  yearGroup: 'year1' | 'year2';
  cohortLabel: string;
  sessionId: string;
  state: PresenceState;
  activityScreen: string;
  activityTitle: string;
  activityDetail: string;
  sessionStartedAtMs: number;
  lastInteractionAtMs: number;
  activeSeconds: number;
  idleSeconds: number;
  tabBlurCount: number;
  heartbeatAtMs: number;
  updatedAtMs: number;
}

export interface LiveStudentMonitorRow {
  studentId: string;
  yearGroup: 'year1' | 'year2';
  cohortLabel: string;
  accountStatus: 'active' | 'disabled';
  effectiveStatus: LivePresenceStatus;
  isConnected: boolean;
  activityScreen: string;
  activityTitle: string;
  activityDetail: string;
  liveActiveSeconds: number;
  liveIdleSeconds: number;
  currentIdleStreakSeconds: number;
  sessionDurationSeconds: number;
  engagementPercent: number | null;
  tabBlurCount: number;
  lastSeenAtMs: number | null;
  lastSeenAgoSeconds: number | null;
  sessionStartedAtMs: number | null;
}

export interface LiveClassroomSummary {
  totalStudents: number;
  connectedCount: number;
  activeCount: number;
  idleCount: number;
  hiddenCount: number;
  offlineCount: number;
  year1Connected: number;
  year2Connected: number;
  avgEngagementPercent: number | null;
}

export function sanitizePresenceText(input: string, maxLength: number, fallback = ''): string {
  const cleaned = String(input ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

export function clampPresenceInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function deriveEffectivePresenceStatus(
  presence: StudentPresenceRecord | null | undefined,
  nowMs: number
): LivePresenceStatus {
  if (!presence) return 'never_connected';
  if (presence.state === 'offline') return 'offline';
  const sinceHeartbeat = Math.max(0, nowMs - presence.heartbeatAtMs);
  if (sinceHeartbeat > OFFLINE_TIMEOUT_MS) return 'offline';
  if (presence.state === 'hidden') return 'hidden';
  if (presence.state === 'idle' || nowMs - presence.lastInteractionAtMs >= IDLE_THRESHOLD_MS) {
    return 'idle';
  }
  return 'active';
}

export function buildLiveMonitorRows(
  accounts: StudentAccountRecord[],
  presenceByStudentId: Record<string, StudentPresenceRecord>,
  nowMs: number
): LiveStudentMonitorRow[] {
  const rows: LiveStudentMonitorRow[] = [];
  const seenIds = new Set<string>();

  for (const account of accounts) {
    seenIds.add(account.studentId);
    const presence = presenceByStudentId[account.studentId] ?? null;
    rows.push(buildSingleRow(account, presence, nowMs));
  }

  // Include any presence doc whose account wasn't in the loaded list yet
  for (const [studentId, presence] of Object.entries(presenceByStudentId)) {
    if (seenIds.has(studentId)) continue;
    const syntheticAccount: StudentAccountRecord = {
      studentId: presence.studentId,
      authUid: presence.authUid,
      authVersion: 1,
      cohortLabel: presence.cohortLabel,
      yearGroup: presence.yearGroup,
      mustChangePassword: false,
      status: 'active',
      createdAtMs: presence.sessionStartedAtMs,
      updatedAtMs: presence.updatedAtMs,
      lastLoginAtMs: presence.heartbeatAtMs,
    };
    rows.push(buildSingleRow(syntheticAccount, presence, nowMs));
  }

  return rows;
}

function buildSingleRow(
  account: StudentAccountRecord,
  presence: StudentPresenceRecord | null,
  nowMs: number
): LiveStudentMonitorRow {
  const effectiveStatus = deriveEffectivePresenceStatus(presence, nowMs);
  const isConnected =
    effectiveStatus === 'active' ||
    effectiveStatus === 'idle' ||
    effectiveStatus === 'hidden';

  if (!presence) {
    const lastSeenAtMs = account.lastLoginAtMs ?? null;
    return {
      studentId: account.studentId,
      yearGroup: account.yearGroup,
      cohortLabel: account.cohortLabel,
      accountStatus: account.status,
      effectiveStatus,
      isConnected: false,
      activityScreen: 'none',
      activityTitle: 'Not connected yet',
      activityDetail: account.mustChangePassword
        ? 'Awaiting first student login'
        : 'No live session recorded yet',
      liveActiveSeconds: 0,
      liveIdleSeconds: 0,
      currentIdleStreakSeconds: 0,
      sessionDurationSeconds: 0,
      engagementPercent: null,
      tabBlurCount: 0,
      lastSeenAtMs,
      lastSeenAgoSeconds:
        lastSeenAtMs !== null ? Math.max(0, Math.floor((nowMs - lastSeenAtMs) / 1000)) : null,
      sessionStartedAtMs: null,
    };
  }

  // Smoothly extrapolate live active/idle seconds between 30s heartbeats while connected
  const deltaSinceHeartbeatSec = isConnected
    ? Math.max(0, Math.min(75, Math.floor((nowMs - presence.heartbeatAtMs) / 1000)))
    : 0;

  let liveActiveSeconds = Math.max(0, presence.activeSeconds);
  let liveIdleSeconds = Math.max(0, presence.idleSeconds);

  if (effectiveStatus === 'active') {
    liveActiveSeconds += deltaSinceHeartbeatSec;
  } else if (effectiveStatus === 'idle' || effectiveStatus === 'hidden') {
    liveIdleSeconds += deltaSinceHeartbeatSec;
  }

  const currentIdleStreakSeconds =
    effectiveStatus === 'idle' || effectiveStatus === 'hidden'
      ? Math.max(0, Math.floor((nowMs - presence.lastInteractionAtMs) / 1000))
      : 0;

  const totalTracked = liveActiveSeconds + liveIdleSeconds;
  const sessionDurationSeconds = isConnected
    ? Math.max(totalTracked, Math.floor(Math.max(0, nowMs - presence.sessionStartedAtMs) / 1000))
    : totalTracked;

  const engagementPercent =
    totalTracked > 0 ? Math.round((liveActiveSeconds / totalTracked) * 100) : null;

  const lastSeenAtMs = presence.heartbeatAtMs;
  const lastSeenAgoSeconds = Math.max(0, Math.floor((nowMs - lastSeenAtMs) / 1000));

  return {
    studentId: account.studentId,
    yearGroup: account.yearGroup,
    cohortLabel: account.cohortLabel,
    accountStatus: account.status,
    effectiveStatus,
    isConnected,
    activityScreen: presence.activityScreen,
    activityTitle: presence.activityTitle,
    activityDetail: presence.activityDetail,
    liveActiveSeconds,
    liveIdleSeconds,
    currentIdleStreakSeconds,
    sessionDurationSeconds,
    engagementPercent,
    tabBlurCount: presence.tabBlurCount,
    lastSeenAtMs,
    lastSeenAgoSeconds,
    sessionStartedAtMs: presence.sessionStartedAtMs,
  };
}

export function summarizeLiveClassroom(rows: LiveStudentMonitorRow[]): LiveClassroomSummary {
  let activeCount = 0;
  let idleCount = 0;
  let hiddenCount = 0;
  let offlineCount = 0;
  let year1Connected = 0;
  let year2Connected = 0;
  let engagementSum = 0;
  let engagementCount = 0;

  for (const row of rows) {
    if (row.effectiveStatus === 'active') activeCount += 1;
    else if (row.effectiveStatus === 'idle') idleCount += 1;
    else if (row.effectiveStatus === 'hidden') hiddenCount += 1;
    else offlineCount += 1;

    if (row.isConnected) {
      if (row.yearGroup === 'year1') year1Connected += 1;
      else year2Connected += 1;
      if (row.engagementPercent !== null) {
        engagementSum += row.engagementPercent;
        engagementCount += 1;
      }
    }
  }

  return {
    totalStudents: rows.length,
    connectedCount: activeCount + idleCount + hiddenCount,
    activeCount,
    idleCount,
    hiddenCount,
    offlineCount,
    year1Connected,
    year2Connected,
    avgEngagementPercent:
      engagementCount > 0 ? Math.round(engagementSum / engagementCount) : null,
  };
}

const STATUS_PRIORITY: Record<LivePresenceStatus, number> = {
  active: 0,
  hidden: 1,
  idle: 2,
  offline: 3,
  never_connected: 4,
};

export function sortLiveMonitorRows(
  rows: LiveStudentMonitorRow[],
  sortBy: LiveMonitorSortKey
): LiveStudentMonitorRow[] {
  return [...rows].sort((a, b) => {
    if (sortBy === 'studentId') {
      return a.studentId.localeCompare(b.studentId);
    }
    if (sortBy === 'idle') {
      if (b.currentIdleStreakSeconds !== a.currentIdleStreakSeconds) {
        return b.currentIdleStreakSeconds - a.currentIdleStreakSeconds;
      }
      if (b.liveIdleSeconds !== a.liveIdleSeconds) {
        return b.liveIdleSeconds - a.liveIdleSeconds;
      }
      return a.studentId.localeCompare(b.studentId);
    }
    if (sortBy === 'active') {
      if (b.liveActiveSeconds !== a.liveActiveSeconds) {
        return b.liveActiveSeconds - a.liveActiveSeconds;
      }
      return a.studentId.localeCompare(b.studentId);
    }
    if (sortBy === 'tabSwitches') {
      if (b.tabBlurCount !== a.tabBlurCount) {
        return b.tabBlurCount - a.tabBlurCount;
      }
      return STATUS_PRIORITY[a.effectiveStatus] - STATUS_PRIORITY[b.effectiveStatus];
    }
    // Default: status triage order (Active -> Tab Away -> Idle -> Offline -> Never Connected)
    const prioDiff = STATUS_PRIORITY[a.effectiveStatus] - STATUS_PRIORITY[b.effectiveStatus];
    if (prioDiff !== 0) return prioDiff;
    if (a.isConnected && b.isConnected && b.liveActiveSeconds !== a.liveActiveSeconds) {
      return b.liveActiveSeconds - a.liveActiveSeconds;
    }
    return a.studentId.localeCompare(b.studentId);
  });
}

export function formatDurationShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s < 60) return `${s}s`;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function formatRelativeTimeAgo(seconds: number | null): string {
  if (seconds === null) return 'Never';
  const s = Math.max(0, Math.floor(seconds));
  if (s < 10) return 'Just now';
  if (s < 60) return `${s}s ago`;
  const mins = Math.floor(s / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function safeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function buildLiveAttendanceCsv(rows: LiveStudentMonitorRow[], nowMs: number): string {
  const timestamp = new Date(nowMs).toISOString();
  const headers = [
    'Snapshot_UTC',
    'Student_ID',
    'Year_Group',
    'Cohort',
    'Live_Status',
    'Current_Activity',
    'Activity_Detail',
    'Active_Duration',
    'Idle_Duration',
    'Current_Idle_Streak',
    'Engagement_Percent',
    'Tab_Switches',
    'Last_Seen',
  ];

  const lines = [headers.join(',')];
  for (const row of rows) {
    const statusLabel =
      row.effectiveStatus === 'active'
        ? 'Active'
        : row.effectiveStatus === 'hidden'
          ? 'Tab Away'
          : row.effectiveStatus === 'idle'
            ? 'Idle'
            : row.effectiveStatus === 'offline'
              ? 'Offline'
              : 'Not Connected';

    lines.push(
      [
        timestamp,
        row.studentId,
        row.yearGroup === 'year1' ? 'Year 1' : 'Year 2',
        row.cohortLabel,
        statusLabel,
        row.activityTitle,
        row.activityDetail,
        formatDurationShort(row.liveActiveSeconds),
        formatDurationShort(row.liveIdleSeconds),
        row.currentIdleStreakSeconds > 0 ? formatDurationShort(row.currentIdleStreakSeconds) : '0s',
        row.engagementPercent !== null ? `${row.engagementPercent}%` : 'N/A',
        row.tabBlurCount,
        row.lastSeenAtMs ? new Date(row.lastSeenAtMs).toISOString() : 'Never',
      ]
        .map(safeCsvCell)
        .join(',')
    );
  }

  return lines.join('\n');
}
