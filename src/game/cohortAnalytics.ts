/**
 * Pure cohort mastery analytics and RFC-4180 CSV gradebook export for the Tutor Admin Console.
 * Zero Firebase/DOM dependencies so it is 100% deterministic and unit-tested.
 */

import { CloudExamAttempt, StudentAccountRecord } from './cloudService';
import { TLevelGrade } from './types';

export interface TaskBestSummary {
  attempts: number;
  bestPercent: number | null;
  bestPoints: number | null;
  maxPoints: number | null;
  bestGrade: TLevelGrade | null;
  lastAttemptMs: number | null;
}

export interface StudentCohortRow {
  studentId: string;
  cohortLabel: string;
  status: 'active' | 'disabled';
  mustChangePassword: boolean;
  task1: TaskBestSummary;
  task2: TaskBestSummary;
  task3: TaskBestSummary;
  meridian: TaskBestSummary;
  drills: TaskBestSummary;
  totalAttempts: number;
  tasksCompletedCount: number; // Out of 3 OS tasks (Task 1, Task 2, Task 3)
  lastActivityMs: number | null;
}

export interface TaskCohortStat {
  taskKey: 'task1' | 'task2' | 'task3' | 'meridian';
  label: string;
  attemptedStudents: number;
  totalStudents: number;
  completionPercent: number;
  averageBestPercent: number | null;
  distinctionCount: number;
  meritCount: number;
  passCount: number;
  workingTowardsCount: number;
}

export interface CohortAnalyticsSummary {
  rows: StudentCohortRow[];
  taskStats: TaskCohortStat[];
  activeStudentCount: number;
  zeroAttemptStudents: number;
  fullSuiteCompletedStudents: number;
}

function emptyTaskBest(): TaskBestSummary {
  return {
    attempts: 0,
    bestPercent: null,
    bestPoints: null,
    maxPoints: null,
    bestGrade: null,
    lastAttemptMs: null,
  };
}

function foldAttemptIntoBest(current: TaskBestSummary, att: CloudExamAttempt): TaskBestSummary {
  const isBetter = current.bestPercent === null || att.overallPercent >= current.bestPercent;
  return {
    attempts: current.attempts + 1,
    bestPercent: isBetter ? att.overallPercent : current.bestPercent,
    bestPoints: isBetter ? att.totalPoints : current.bestPoints,
    maxPoints: isBetter ? att.maxPoints : current.maxPoints,
    bestGrade: isBetter ? att.grade : current.bestGrade,
    lastAttemptMs:
      current.lastAttemptMs === null
        ? att.createdAtMs
        : Math.max(current.lastAttemptMs, att.createdAtMs),
  };
}

function bucketForScenarioId(
  scenarioId: string
): 'task1' | 'task2' | 'task3' | 'meridian' | 'drills' {
  if (scenarioId === 'csdc-bristol-task1') return 'task1';
  if (scenarioId === 'csdc-bristol-task2') return 'task2';
  if (scenarioId === 'csdc-bristol-task3') return 'task3';
  if (scenarioId === 'meridian-healthcare') return 'meridian';
  return 'drills';
}

export function buildCohortAnalytics(
  accounts: StudentAccountRecord[],
  attempts: CloudExamAttempt[]
): CohortAnalyticsSummary {
  const attemptsByStudent: Record<string, CloudExamAttempt[]> = {};
  for (const att of attempts) {
    if (!attemptsByStudent[att.studentId]) attemptsByStudent[att.studentId] = [];
    attemptsByStudent[att.studentId].push(att);
  }

  const rows: StudentCohortRow[] = accounts.map((acc) => {
    const stuAttempts = attemptsByStudent[acc.studentId] ?? [];
    let task1 = emptyTaskBest();
    let task2 = emptyTaskBest();
    let task3 = emptyTaskBest();
    let meridian = emptyTaskBest();
    let drills = emptyTaskBest();
    let lastActivityMs: number | null = acc.lastLoginAtMs;

    for (const att of stuAttempts) {
      const bucket = bucketForScenarioId(att.scenarioId);
      if (bucket === 'task1') task1 = foldAttemptIntoBest(task1, att);
      else if (bucket === 'task2') task2 = foldAttemptIntoBest(task2, att);
      else if (bucket === 'task3') task3 = foldAttemptIntoBest(task3, att);
      else if (bucket === 'meridian') meridian = foldAttemptIntoBest(meridian, att);
      else drills = foldAttemptIntoBest(drills, att);

      lastActivityMs =
        lastActivityMs === null ? att.createdAtMs : Math.max(lastActivityMs, att.createdAtMs);
    }

    const tasksCompletedCount =
      (task1.attempts > 0 ? 1 : 0) +
      (task2.attempts > 0 ? 1 : 0) +
      (task3.attempts > 0 ? 1 : 0);

    return {
      studentId: acc.studentId,
      cohortLabel: acc.cohortLabel,
      status: acc.status,
      mustChangePassword: acc.mustChangePassword,
      task1,
      task2,
      task3,
      meridian,
      drills,
      totalAttempts: stuAttempts.length,
      tasksCompletedCount,
      lastActivityMs,
    };
  });

  const totalStudents = rows.length;
  const defs: { taskKey: TaskCohortStat['taskKey']; label: string }[] = [
    { taskKey: 'task1', label: 'Task 1 · Security Design (51m)' },
    { taskKey: 'task2', label: 'Task 2 · Defects & Policy (45m)' },
    { taskKey: 'task3', label: 'Task 3 · Incident & DR (45m)' },
    { taskKey: 'meridian', label: 'Meridian Full Case Study' },
  ];

  const taskStats: TaskCohortStat[] = defs.map(({ taskKey, label }) => {
    let attemptedStudents = 0;
    let sumPct = 0;
    let distinctionCount = 0;
    let meritCount = 0;
    let passCount = 0;
    let workingTowardsCount = 0;

    for (const row of rows) {
      const summary = row[taskKey];
      if (summary.bestPercent !== null && summary.bestGrade !== null) {
        attemptedStudents += 1;
        sumPct += summary.bestPercent;
        if (summary.bestGrade === 'Distinction') distinctionCount += 1;
        else if (summary.bestGrade === 'Merit') meritCount += 1;
        else if (summary.bestGrade === 'Pass') passCount += 1;
        else workingTowardsCount += 1;
      }
    }

    return {
      taskKey,
      label,
      attemptedStudents,
      totalStudents,
      completionPercent:
        totalStudents > 0 ? Math.round((attemptedStudents / totalStudents) * 100) : 0,
      averageBestPercent:
        attemptedStudents > 0 ? Math.round(sumPct / attemptedStudents) : null,
      distinctionCount,
      meritCount,
      passCount,
      workingTowardsCount,
    };
  });

  return {
    rows,
    taskStats,
    activeStudentCount: rows.filter((r) => r.status === 'active').length,
    zeroAttemptStudents: rows.filter((r) => r.totalAttempts === 0).length,
    fullSuiteCompletedStudents: rows.filter((r) => r.tasksCompletedCount === 3).length,
  };
}

/**
 * Neutralise CSV formula injection (=, +, -, @, tab, CR) and quote per RFC 4180.
 */
function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildGradebookCsv(
  accounts: StudentAccountRecord[],
  attempts: CloudExamAttempt[]
): string {
  const analytics = buildCohortAnalytics(accounts, attempts);
  const headers = [
    'Student ID',
    'Cohort',
    'Account Status',
    'Task 1 Best Grade',
    'Task 1 Best %',
    'Task 1 Best Marks',
    'Task 2 Best Grade',
    'Task 2 Best %',
    'Task 2 Best Marks',
    'Task 3 Best Grade',
    'Task 3 Best %',
    'Task 3 Best Marks',
    'Meridian Best %',
    'Quick Drills Best %',
    'OS Suite Completed (/3)',
    'Total Attempts',
    'Last Activity (ISO)',
  ];

  const lines = [headers.map(csvCell).join(',')];

  for (const r of analytics.rows) {
    lines.push(
      [
        r.studentId,
        r.cohortLabel,
        r.status,
        r.task1.bestGrade ?? 'Not Attempted',
        r.task1.bestPercent ?? '',
        r.task1.bestPoints !== null && r.task1.maxPoints !== null
          ? `${r.task1.bestPoints}/${r.task1.maxPoints}`
          : '',
        r.task2.bestGrade ?? 'Not Attempted',
        r.task2.bestPercent ?? '',
        r.task2.bestPoints !== null && r.task2.maxPoints !== null
          ? `${r.task2.bestPoints}/${r.task2.maxPoints}`
          : '',
        r.task3.bestGrade ?? 'Not Attempted',
        r.task3.bestPercent ?? '',
        r.task3.bestPoints !== null && r.task3.maxPoints !== null
          ? `${r.task3.bestPoints}/${r.task3.maxPoints}`
          : '',
        r.meridian.bestPercent ?? '',
        r.drills.bestPercent ?? '',
        `${r.tasksCompletedCount}/3`,
        r.totalAttempts,
        r.lastActivityMs ? new Date(r.lastActivityMs).toISOString() : '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}
