import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassTriageInsights,
  buildTopicReadinessSummary,
  computeDecayedRetention,
  computeMeanBrierScore,
  pickDuePracticeQuestions,
  recordSpacedPracticeAttempt,
  Year1PracticeState,
} from './year1Readiness';
import type { StudentAccountRecord } from './cloudService';
import type { McqQuestion, McqQuiz, McqSubmission } from './mcqTypes';

const SAMPLE_Q: McqQuestion = {
  id: 'c71-1',
  prompt: 'Why use ECC RAM?',
  options: ['Speed', 'Non-volatile', 'Fixes single-bit errors', 'Replaces NVMe'],
  correctIndex: 2,
  explanation: 'Corrects single-bit memory flips.',
  difficulty: 'foundation',
  topicTag: 'CA7 7.1 (7.1.1)',
};

test('Leitner spaced practice applies hypercorrection on high-confidence errors and tracks Brier calibration', () => {
  let state: Year1PracticeState = { cards: {}, brierHistory: [] };
  const t0 = 1_700_000_000_000;

  state = recordSpacedPracticeAttempt(state, SAMPLE_Q, 2, true, t0);
  assert.equal(state.cards['c71-1'].box, 1);
  assert.equal(state.cards['c71-1'].ewma, 100);

  // Confident wrong answer must hypercorrect straight to box 0
  state = recordSpacedPracticeAttempt(state, SAMPLE_Q, 0, true, t0 + 1000);
  assert.equal(state.cards['c71-1'].box, 0);
  assert.ok(state.cards['c71-1'].ewma < 100);

  const meanBrier = computeMeanBrierScore(state.brierHistory);
  assert.ok(meanBrier !== null && meanBrier > 0);
});

test('computeDecayedRetention declines cleanly over days without falling below floor', () => {
  const day0 = computeDecayedRetention(100, 0, 2, false);
  const day30 = computeDecayedRetention(100, 30, 1, false);
  const day365 = computeDecayedRetention(100, 365, 1, false);
  assert.equal(day0, 100);
  assert.ok(day30 < 100 && day30 >= 45);
  assert.equal(day365, 45);
});

test('pickDuePracticeQuestions, buildTopicReadinessSummary, and buildClassTriageInsights surface actionable insights', () => {
  const due = pickDuePracticeQuestions({ cards: {}, brierHistory: [] }, 5);
  assert.equal(due.length, 5);

  const accounts: StudentAccountRecord[] = [
    {
      studentId: 'Y1-A',
      authUid: 'u1',
      authVersion: 1,
      cohortLabel: 'Group A',
      yearGroup: 'year1',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
    {
      studentId: 'Y1-B',
      authUid: 'u2',
      authVersion: 1,
      cohortLabel: 'Group A',
      yearGroup: 'year1',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
    {
      studentId: 'Y1-C',
      authUid: 'u3',
      authVersion: 1,
      cohortLabel: 'Group A',
      yearGroup: 'year1',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
  ];

  const quiz: McqQuiz = {
    quizId: 'q-net',
    title: 'Networking Check',
    description: 'OSI test',
    topic: 'CA7 7.3 Networks',
    yearGroup: 'year1',
    sourceType: 'manual',
    status: 'published',
    opensAtMs: 1000,
    closesAtMs: 9_999_999_999_999,
    manualOverride: 'force_open',
    timeLimitMinutes: 20,
    allowResubmission: false,
    maxAttempts: 1,
    scoringPolicy: 'highest',
    showAnswersPolicy: 'immediate',
    shuffleQuestions: false,
    shuffleOptions: false,
    questions: [SAMPLE_Q],
    createdByUid: 'tutor',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const now = 2_000_000_000_000;
  const subs: McqSubmission[] = [
    {
      submissionId: 'Y1-A_q-net_a1',
      quizId: 'q-net',
      quizTitle: 'Networking Check',
      studentId: 'Y1-A',
      authUid: 'u1',
      cohortLabel: 'Group A',
      yearGroup: 'year1',
      attemptNumber: 1,
      answers: { 'c71-1': 0 },
      correctCount: 0,
      totalQuestions: 1,
      scorePercent: 35,
      elapsedSeconds: 90,
      autoSubmitted: false,
      submittedAtMs: now - 1000,
    },
  ];

  const triage = buildClassTriageInsights({ quizzes: [quiz], submissions: subs, accounts, nowMs: now });
  assert.equal(triage.worthTeaching.length, 1);
  assert.equal(triage.worthTeaching[0].strugglingOrUntouched, 3);
  assert.ok(triage.worthAWord.some((s) => s.studentId === 'Y1-A' && s.flag === 'behind'));
  assert.ok(triage.worthAWord.some((s) => s.studentId === 'Y1-B' && s.flag === 'not started'));

  const readiness = buildTopicReadinessSummary([quiz], subs, { cards: {}, brierHistory: [] }, now);
  assert.equal(readiness[0].rawAccuracyPct, 35);
});
