import test from 'node:test';
import assert from 'node:assert/strict';
import type { StudentAccountRecord } from './cloudService';
import {
  buildLiveAttendanceCsv,
  buildLiveMonitorRows,
  deriveEffectivePresenceStatus,
  formatDurationShort,
  formatRelativeTimeAgo,
  IDLE_THRESHOLD_MS,
  OFFLINE_TIMEOUT_MS,
  sortLiveMonitorRows,
  StudentPresenceRecord,
  summarizeLiveClassroom,
} from './presenceEngine';

const NOW = 1_750_000_000_000;

function makeAccount(
  studentId: string,
  yearGroup: 'year1' | 'year2',
  cohortLabel = 'Group A'
): StudentAccountRecord {
  return {
    studentId,
    authUid: `uid-${studentId}`,
    authVersion: 1,
    cohortLabel,
    yearGroup,
    mustChangePassword: false,
    status: 'active',
    createdAtMs: NOW - 3_600_000,
    updatedAtMs: NOW - 3_600_000,
    lastLoginAtMs: NOW - 1_200_000,
  };
}

function makePresence(overrides: Partial<StudentPresenceRecord>): StudentPresenceRecord {
  return {
    studentId: 'Y1CYBER-01',
    authUid: 'uid-Y1CYBER-01',
    yearGroup: 'year1',
    cohortLabel: 'Year 1 Group A',
    sessionId: 'sess-1',
    state: 'active',
    activityScreen: 'y1-quiz',
    activityTitle: 'Network Security Quiz',
    activityDetail: 'Q3/10 · 2 answered',
    sessionStartedAtMs: NOW - 600_000,
    lastInteractionAtMs: NOW - 5_000,
    activeSeconds: 500,
    idleSeconds: 60,
    tabBlurCount: 0,
    heartbeatAtMs: NOW - 10_000,
    updatedAtMs: NOW - 10_000,
    ...overrides,
  };
}

test('deriveEffectivePresenceStatus handles active, idle, hidden, offline, stale timeout, and never_connected', () => {
  assert.equal(deriveEffectivePresenceStatus(null, NOW), 'never_connected');

  const active = makePresence({ state: 'active', heartbeatAtMs: NOW - 10_000, lastInteractionAtMs: NOW - 5_000 });
  assert.equal(deriveEffectivePresenceStatus(active, NOW), 'active');

  // Active client whose interaction stopped >= 60s ago transitions to idle even before next heartbeat
  const silentActive = makePresence({
    state: 'active',
    heartbeatAtMs: NOW - 10_000,
    lastInteractionAtMs: NOW - IDLE_THRESHOLD_MS - 5_000,
  });
  assert.equal(deriveEffectivePresenceStatus(silentActive, NOW), 'idle');

  const hidden = makePresence({ state: 'hidden', heartbeatAtMs: NOW - 15_000 });
  assert.equal(deriveEffectivePresenceStatus(hidden, NOW), 'hidden');

  // Heartbeat older than 75s is derived offline automatically (e.g. closed laptop / lost Wi-Fi)
  const stale = makePresence({
    state: 'active',
    heartbeatAtMs: NOW - OFFLINE_TIMEOUT_MS - 1_000,
  });
  assert.equal(deriveEffectivePresenceStatus(stale, NOW), 'offline');

  const explicitOffline = makePresence({ state: 'offline', heartbeatAtMs: NOW - 2_000 });
  assert.equal(deriveEffectivePresenceStatus(explicitOffline, NOW), 'offline');
});

test('buildLiveMonitorRows extrapolates live active/idle timers and summarizeLiveClassroom counts both years accurately', () => {
  const accounts = [
    makeAccount('Y1CYBER-01', 'year1', 'Year 1 Group A'),
    makeAccount('Y1CYBER-02', 'year1', 'Year 1 Group A'),
    makeAccount('Y2CYBER-01', 'year2', 'Year 2 Group B'),
    makeAccount('Y2CYBER-02', 'year2', 'Year 2 Group B'),
  ];

  const presenceMap: Record<string, StudentPresenceRecord> = {
    'Y1CYBER-01': makePresence({
      studentId: 'Y1CYBER-01',
      yearGroup: 'year1',
      state: 'active',
      activeSeconds: 300,
      idleSeconds: 30,
      heartbeatAtMs: NOW - 15_000,
      lastInteractionAtMs: NOW - 4_000,
    }),
    'Y1CYBER-02': makePresence({
      studentId: 'Y1CYBER-02',
      yearGroup: 'year1',
      state: 'hidden',
      activeSeconds: 180,
      idleSeconds: 90,
      tabBlurCount: 4,
      heartbeatAtMs: NOW - 20_000,
      lastInteractionAtMs: NOW - 95_000,
    }),
    'Y2CYBER-01': makePresence({
      studentId: 'Y2CYBER-01',
      yearGroup: 'year2',
      state: 'idle',
      activityScreen: 'y2-task1',
      activityTitle: 'CSDC Task 1 · Security Design',
      activityDetail: 'Activity C · Packet Tracer CLI',
      activeSeconds: 600,
      idleSeconds: 120,
      heartbeatAtMs: NOW - 10_000,
      lastInteractionAtMs: NOW - 130_000,
    }),
  };

  const rows = buildLiveMonitorRows(accounts, presenceMap, NOW);
  const y1Active = rows.find((r) => r.studentId === 'Y1CYBER-01')!;
  const y1Hidden = rows.find((r) => r.studentId === 'Y1CYBER-02')!;
  const y2Idle = rows.find((r) => r.studentId === 'Y2CYBER-01')!;
  const y2Never = rows.find((r) => r.studentId === 'Y2CYBER-02')!;

  assert.equal(y1Active.effectiveStatus, 'active');
  assert.equal(y1Active.liveActiveSeconds, 315); // 300 + 15s since heartbeat
  assert.equal(y1Active.liveIdleSeconds, 30);

  assert.equal(y1Hidden.effectiveStatus, 'hidden');
  assert.equal(y1Hidden.liveIdleSeconds, 110); // 90 + 20s since heartbeat
  assert.equal(y1Hidden.currentIdleStreakSeconds, 95);

  assert.equal(y2Idle.effectiveStatus, 'idle');
  assert.equal(y2Idle.liveIdleSeconds, 130); // 120 + 10s
  assert.equal(y2Never.effectiveStatus, 'never_connected');

  const summary = summarizeLiveClassroom(rows);
  assert.equal(summary.totalStudents, 4);
  assert.equal(summary.connectedCount, 3);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.hiddenCount, 1);
  assert.equal(summary.idleCount, 1);
  assert.equal(summary.offlineCount, 1);
  assert.equal(summary.year1Connected, 2);
  assert.equal(summary.year2Connected, 1);

  const sortedByStatus = sortLiveMonitorRows(rows, 'status');
  assert.deepEqual(
    sortedByStatus.map((r) => r.studentId),
    ['Y1CYBER-01', 'Y1CYBER-02', 'Y2CYBER-01', 'Y2CYBER-02']
  );

  const sortedByIdle = sortLiveMonitorRows(rows, 'idle');
  assert.equal(sortedByIdle[0].studentId, 'Y2CYBER-01');
});

test('duration formatters and CSV attendance export neutralize spreadsheet formulas', () => {
  assert.equal(formatDurationShort(42), '42s');
  assert.equal(formatDurationShort(125), '2m 05s');
  assert.equal(formatDurationShort(3725), '1h 02m');
  assert.equal(formatRelativeTimeAgo(4), 'Just now');
  assert.equal(formatRelativeTimeAgo(180), '3m ago');

  const account = makeAccount('Y2CYBER-01', 'year2', '=HYPERLINK("http://evil")');
  const rows = buildLiveMonitorRows([account], {}, NOW);
  const csv = buildLiveAttendanceCsv(rows, NOW);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"Y2CYBER-01"/);
  assert.match(csv, /"Year 2"/);
});
