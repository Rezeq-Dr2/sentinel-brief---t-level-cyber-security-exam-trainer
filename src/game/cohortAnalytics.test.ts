import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCohortAnalytics, buildGradebookCsv } from './cohortAnalytics';
import { CloudExamAttempt, StudentAccountRecord } from './cloudService';

const SAMPLE_ACCOUNTS: StudentAccountRecord[] = [
  {
    studentId: 'Y2CYBER-01',
    authUid: 'uid-1',
    authVersion: 1,
    cohortLabel: 'Group A',
    yearGroup: 'year2',
    mustChangePassword: false,
    status: 'active',
    createdAtMs: 1_700_000_000_000,
    updatedAtMs: 1_700_000_000_000,
    lastLoginAtMs: 1_700_010_000_000,
  },
  {
    studentId: 'Y2CYBER-02',
    authUid: 'uid-2',
    authVersion: 1,
    cohortLabel: '=EVILFORMULA',
    yearGroup: 'year2',
    mustChangePassword: true,
    status: 'active',
    createdAtMs: 1_700_000_000_000,
    updatedAtMs: 1_700_000_000_000,
    lastLoginAtMs: null,
  },
];

function makeAttempt(overrides: Partial<CloudExamAttempt>): CloudExamAttempt {
  return {
    attemptId: 'att-1',
    studentId: 'Y2CYBER-01',
    authUid: 'uid-1',
    scenarioId: 'csdc-bristol-task1',
    scenarioTitle: 'Task 1',
    mode: 'study',
    responseFormat: 'written',
    grade: 'Distinction',
    overallPercent: 86,
    totalPoints: 44,
    maxPoints: 51,
    task1aPercent: 89,
    task1bPercent: 83,
    task1cPercent: 89,
    task1aBand: 3,
    task1bBand: 3,
    task1cBand: 3,
    evidenceBonusPoints: 5,
    pushbackBonusPoints: 0,
    attacksBlocked: 4,
    totalAttacks: 4,
    simulatedLossGbp: 0,
    elapsedSeconds: 1800,
    dossierText: 'Sample dossier',
    createdAtMs: 1_700_020_000_000,
    ...overrides,
  };
}

test('buildCohortAnalytics aggregates best scores across Task 1, Task 2, Task 3 and spots zero-attempt students', () => {
  const attempts: CloudExamAttempt[] = [
    makeAttempt({ attemptId: 'a1', scenarioId: 'csdc-bristol-task1', overallPercent: 68, grade: 'Merit', totalPoints: 35, maxPoints: 51 }),
    makeAttempt({ attemptId: 'a2', scenarioId: 'csdc-bristol-task1', overallPercent: 88, grade: 'Distinction', totalPoints: 45, maxPoints: 51 }),
    makeAttempt({ attemptId: 'a3', scenarioId: 'csdc-bristol-task2', overallPercent: 82, grade: 'Distinction', totalPoints: 37, maxPoints: 45 }),
    makeAttempt({ attemptId: 'a4', scenarioId: 'csdc-bristol-task3', overallPercent: 71, grade: 'Merit', totalPoints: 32, maxPoints: 45 }),
  ];

  const summary = buildCohortAnalytics(SAMPLE_ACCOUNTS, attempts);
  assert.equal(summary.activeStudentCount, 2);
  assert.equal(summary.zeroAttemptStudents, 1);
  assert.equal(summary.fullSuiteCompletedStudents, 1);

  const s1 = summary.rows.find((r) => r.studentId === 'Y2CYBER-01');
  assert.ok(s1);
  assert.equal(s1.task1.bestPercent, 88);
  assert.equal(s1.task1.attempts, 2);
  assert.equal(s1.task2.bestPercent, 82);
  assert.equal(s1.task3.bestPercent, 71);
  assert.equal(s1.tasksCompletedCount, 3);

  const t1Stat = summary.taskStats.find((s) => s.taskKey === 'task1');
  assert.ok(t1Stat);
  assert.equal(t1Stat.completionPercent, 50);
  assert.equal(t1Stat.averageBestPercent, 88);
  assert.equal(t1Stat.distinctionCount, 1);
});

test('buildGradebookCsv escapes formula injection and includes all Task 1–3 columns', () => {
  const csv = buildGradebookCsv(SAMPLE_ACCOUNTS, [
    makeAttempt({ attemptId: 'a1', scenarioId: 'csdc-bristol-task2', overallPercent: 91, totalPoints: 41, maxPoints: 45 }),
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /Task 1 Best Grade/);
  assert.match(lines[0], /Task 2 Best Grade/);
  assert.match(lines[0], /Task 3 Best Grade/);
  assert.match(lines[1], /"Y2CYBER-01"/);
  assert.match(lines[1], /"41\/45"/);
  // Formula injection on cohortLabel must be neutralised with leading apostrophe
  assert.match(lines[2], /"'=EVILFORMULA"/);
});
