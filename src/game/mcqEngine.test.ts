import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnswerSheetDocumentHtml,
  buildQuizAnalytics,
  buildSeededQuizOrder,
  canRevealAnswers,
  canStudentStartAttempt,
  computeStudentQuizFinalGrade,
  getEffectiveQuizAvailability,
  gradeMcqAttempt,
} from './mcqEngine.ts';
import { buildYear1GuestDemoQuiz, McqQuiz, McqSubmission } from './mcqTypes.ts';
import type { StudentAccountRecord } from './cloudService.ts';

function makeSampleQuiz(overrides: Partial<McqQuiz> = {}): McqQuiz {
  const base = buildYear1GuestDemoQuiz(1_700_000_000_000);
  return {
    ...base,
    quizId: 'quiz_net_01',
    opensAtMs: 1_700_000_000_000,
    closesAtMs: 1_700_003_600_000,
    manualOverride: 'none',
    questions: base.questions.slice(0, 4),
    ...overrides,
  };
}

function makeSub(overrides: Partial<McqSubmission> = {}): McqSubmission {
  return {
    submissionId: 'sub_1',
    quizId: 'quiz_net_01',
    quizTitle: 'Networking Quiz',
    studentId: 'Y1CYBER-01',
    authUid: 'uid_1',
    cohortLabel: 'Year 1 Group A',
    yearGroup: 'year1',
    attemptNumber: 1,
    answers: { demo_q1: 1, demo_q2: 1, demo_q3: 2, demo_q4: 0 },
    correctCount: 3,
    totalQuestions: 4,
    scorePercent: 75,
    elapsedSeconds: 180,
    autoSubmitted: false,
    submittedAtMs: 1_700_000_500_000,
    ...overrides,
  };
}

test('getEffectiveQuizAvailability respects scheduled windows and live tutor overrides', () => {
  const quiz = makeSampleQuiz();
  assert.equal(getEffectiveQuizAvailability(quiz, quiz.opensAtMs - 1000), 'scheduled');
  assert.equal(getEffectiveQuizAvailability(quiz, quiz.opensAtMs + 1000), 'open');
  assert.equal(getEffectiveQuizAvailability(quiz, quiz.closesAtMs + 1000), 'closed');

  assert.equal(
    getEffectiveQuizAvailability({ ...quiz, manualOverride: 'force_closed' }, quiz.opensAtMs + 1000),
    'closed'
  );
  assert.equal(
    getEffectiveQuizAvailability({ ...quiz, manualOverride: 'force_open' }, quiz.closesAtMs + 5000),
    'open'
  );
  assert.equal(
    getEffectiveQuizAvailability({ ...quiz, status: 'draft' }, quiz.opensAtMs + 1000),
    'draft'
  );
});

test('canRevealAnswers enforces immediate, after_close, and score_only policies', () => {
  const openTime = 1_700_001_000_000;
  const closedTime = 1_700_005_000_000;

  assert.equal(
    canRevealAnswers(makeSampleQuiz({ showAnswersPolicy: 'immediate' }), openTime),
    true
  );
  assert.equal(
    canRevealAnswers(makeSampleQuiz({ showAnswersPolicy: 'after_close' }), openTime),
    false
  );
  assert.equal(
    canRevealAnswers(makeSampleQuiz({ showAnswersPolicy: 'after_close' }), closedTime),
    true
  );
  assert.equal(
    canRevealAnswers(makeSampleQuiz({ showAnswersPolicy: 'score_only' }), closedTime),
    false
  );
});

test('canStudentStartAttempt enforces resubmission toggle and maxAttempts limits', () => {
  const openTime = 1_700_001_000_000;
  const singleQuiz = makeSampleQuiz({ allowResubmission: false, maxAttempts: 1 });
  assert.equal(canStudentStartAttempt(singleQuiz, [], openTime).allowed, true);
  assert.equal(canStudentStartAttempt(singleQuiz, [makeSub()], openTime).allowed, false);

  const twoAttemptQuiz = makeSampleQuiz({ allowResubmission: true, maxAttempts: 2 });
  assert.equal(canStudentStartAttempt(twoAttemptQuiz, [makeSub()], openTime).allowed, true);
  assert.equal(
    canStudentStartAttempt(
      twoAttemptQuiz,
      [makeSub({ attemptNumber: 1 }), makeSub({ submissionId: 'sub_2', attemptNumber: 2 })],
      openTime
    ).allowed,
    false
  );
});

test('buildSeededQuizOrder shuffles deterministically and preserves canonical option indices', () => {
  const quiz = makeSampleQuiz({ shuffleQuestions: true, shuffleOptions: true });
  const run1 = buildSeededQuizOrder(quiz, 'Y1CYBER-01', 1);
  const run2 = buildSeededQuizOrder(quiz, 'Y1CYBER-01', 1);
  const otherStudent = buildSeededQuizOrder(quiz, 'Y1CYBER-02', 1);

  assert.deepEqual(
    run1.map((r) => ({ id: r.question.id, opts: r.displayOptions.map((o) => o.canonicalIndex) })),
    run2.map((r) => ({ id: r.question.id, opts: r.displayOptions.map((o) => o.canonicalIndex) }))
  );

  for (const item of otherStudent) {
    const canonicals = item.displayOptions.map((o) => o.canonicalIndex).sort();
    assert.deepEqual(canonicals, [0, 1, 2, 3]);
  }
});

test('gradeMcqAttempt and computeStudentQuizFinalGrade compute exact scores across policies', () => {
  const quiz = makeSampleQuiz();
  const graded = gradeMcqAttempt(quiz, {
    demo_q1: 1, // correct
    demo_q2: 1, // correct
    demo_q3: 0, // wrong
    // demo_q4 unanswered
  });
  assert.equal(graded.correctCount, 2);
  assert.equal(graded.totalQuestions, 4);
  assert.equal(graded.scorePercent, 50);

  const s1 = makeSub({ attemptNumber: 1, correctCount: 4, scorePercent: 100, submittedAtMs: 100 });
  const s2 = makeSub({
    submissionId: 'sub_2',
    attemptNumber: 2,
    correctCount: 2,
    scorePercent: 50,
    submittedAtMs: 200,
  });

  assert.equal(computeStudentQuizFinalGrade([s1, s2], 'highest')?.finalScorePercent, 100);
  assert.equal(computeStudentQuizFinalGrade([s1, s2], 'latest')?.finalScorePercent, 50);
  assert.equal(computeStudentQuizFinalGrade([s1, s2], 'average')?.finalScorePercent, 75);
});

test('buildQuizAnalytics identifies missing Year 1 students and top missed distractors', () => {
  const quiz = makeSampleQuiz();
  const accounts: StudentAccountRecord[] = [
    {
      studentId: 'Y1CYBER-01',
      authUid: 'u1',
      authVersion: 1,
      cohortLabel: 'Year 1 Group A',
      yearGroup: 'year1',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
    {
      studentId: 'Y1CYBER-02',
      authUid: 'u2',
      authVersion: 1,
      cohortLabel: 'Year 1 Group A',
      yearGroup: 'year1',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
    {
      studentId: 'Y2CYBER-01',
      authUid: 'u3',
      authVersion: 1,
      cohortLabel: 'Year 2 Group A',
      yearGroup: 'year2',
      mustChangePassword: false,
      status: 'active',
      createdAtMs: 1,
      updatedAtMs: 1,
      lastLoginAtMs: 1,
    },
  ];

  const analytics = buildQuizAnalytics({
    quiz,
    accounts,
    submissions: [makeSub({ studentId: 'Y1CYBER-01', answers: { demo_q1: 1, demo_q2: 1, demo_q3: 2, demo_q4: 3 } })],
  });

  assert.equal(analytics.totalRosterStudents, 2); // Year 2 excluded
  assert.equal(analytics.submittedCount, 1);
  assert.equal(analytics.missingCount, 1);
  assert.equal(analytics.missingRows[0].studentId, 'Y1CYBER-02');

  const q4Heat = analytics.questionHeatmap[3];
  assert.equal(q4Heat.accuracyPercent, 0);
  assert.equal(q4Heat.mostMissedDistractorIndex, 3);
  assert.equal(q4Heat.needsReteaching, true);
});

test('buildAnswerSheetDocumentHtml escapes untrusted HTML cleanly', () => {
  const quiz = makeSampleQuiz({ title: 'Quiz <script>alert(1)</script>' });
  const html = buildAnswerSheetDocumentHtml(quiz, [makeSub()]);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
});
