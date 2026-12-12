import * as XLSX from 'xlsx';
import type { StudentAccountRecord } from './cloudService';
import {
  McqQuestion,
  McqQuiz,
  McqScoringPolicy,
  McqSubmission,
} from './mcqTypes';

export type EffectiveQuizAvailability = 'draft' | 'scheduled' | 'open' | 'closed';

export function getEffectiveQuizAvailability(
  quiz: Pick<McqQuiz, 'status' | 'manualOverride' | 'opensAtMs' | 'closesAtMs'>,
  nowMs = Date.now()
): EffectiveQuizAvailability {
  if (quiz.status === 'draft') return 'draft';
  if (quiz.status === 'closed' || quiz.manualOverride === 'force_closed') return 'closed';
  if (quiz.manualOverride === 'force_open') return 'open';
  if (nowMs < quiz.opensAtMs) return 'scheduled';
  if (nowMs > quiz.closesAtMs) return 'closed';
  return 'open';
}

export function canRevealAnswers(
  quiz: Pick<McqQuiz, 'status' | 'manualOverride' | 'opensAtMs' | 'closesAtMs' | 'showAnswersPolicy'>,
  nowMs = Date.now()
): boolean {
  if (quiz.showAnswersPolicy === 'immediate') return true;
  if (quiz.showAnswersPolicy === 'score_only') return false;
  return getEffectiveQuizAvailability(quiz, nowMs) === 'closed';
}

export interface AttemptEligibility {
  allowed: boolean;
  reason?: string;
  attemptsUsed: number;
  nextAttemptNumber: number;
  maxAttemptsLabel: string;
}

export function canStudentStartAttempt(
  quiz: McqQuiz,
  studentQuizSubmissions: McqSubmission[],
  nowMs = Date.now()
): AttemptEligibility {
  const attemptsUsed = studentQuizSubmissions.length;
  const maxAttemptsLabel = !quiz.allowResubmission
    ? '1 attempt only'
    : quiz.maxAttempts === 0
      ? 'Unlimited attempts'
      : `Up to ${quiz.maxAttempts} attempts`;

  const availability = getEffectiveQuizAvailability(quiz, nowMs);
  if (availability === 'draft') {
    return {
      allowed: false,
      reason: 'This quiz is not published yet.',
      attemptsUsed,
      nextAttemptNumber: attemptsUsed + 1,
      maxAttemptsLabel,
    };
  }
  if (availability === 'scheduled') {
    return {
      allowed: false,
      reason: `Opens ${formatShortDateTime(quiz.opensAtMs)}`,
      attemptsUsed,
      nextAttemptNumber: attemptsUsed + 1,
      maxAttemptsLabel,
    };
  }
  if (availability === 'closed') {
    return {
      allowed: false,
      reason: 'Quiz window is closed.',
      attemptsUsed,
      nextAttemptNumber: attemptsUsed + 1,
      maxAttemptsLabel,
    };
  }

  if (!quiz.allowResubmission && attemptsUsed >= 1) {
    return {
      allowed: false,
      reason: 'Resubmissions are disabled for this quiz (1/1 submitted).',
      attemptsUsed,
      nextAttemptNumber: attemptsUsed + 1,
      maxAttemptsLabel,
    };
  }

  if (quiz.allowResubmission && quiz.maxAttempts > 0 && attemptsUsed >= quiz.maxAttempts) {
    return {
      allowed: false,
      reason: `Maximum attempts reached (${attemptsUsed}/${quiz.maxAttempts}).`,
      attemptsUsed,
      nextAttemptNumber: attemptsUsed + 1,
      maxAttemptsLabel,
    };
  }

  return {
    allowed: true,
    attemptsUsed,
    nextAttemptNumber: attemptsUsed + 1,
    maxAttemptsLabel,
  };
}

/**
 * Deterministic PRNG (Mulberry32) seeded from a string so shuffled question and
 * option orders remain identical if a student refreshes mid-attempt.
 */
function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface RenderedQuizQuestion {
  question: McqQuestion;
  displayOptions: Array<{
    displaySlot: number;
    canonicalIndex: 0 | 1 | 2 | 3;
    text: string;
  }>;
}

export function buildSeededQuizOrder(
  quiz: McqQuiz,
  studentKey: string,
  attemptNumber: number
): RenderedQuizQuestion[] {
  const baseRng = mulberry32(hashSeed(`${quiz.quizId}::${studentKey}::${attemptNumber}`));
  const orderedQuestions = quiz.shuffleQuestions
    ? deterministicShuffle(quiz.questions, baseRng)
    : [...quiz.questions];

  return orderedQuestions.map((question) => {
    const rawOptions: Array<{ canonicalIndex: 0 | 1 | 2 | 3; text: string }> = [
      { canonicalIndex: 0, text: question.options[0] },
      { canonicalIndex: 1, text: question.options[1] },
      { canonicalIndex: 2, text: question.options[2] },
      { canonicalIndex: 3, text: question.options[3] },
    ];
    const optRng = mulberry32(
      hashSeed(`${quiz.quizId}::${studentKey}::${attemptNumber}::${question.id}`)
    );
    const orderedOptions = quiz.shuffleOptions
      ? deterministicShuffle(rawOptions, optRng)
      : rawOptions;

    return {
      question,
      displayOptions: orderedOptions.map((o, idx) => ({
        displaySlot: idx,
        canonicalIndex: o.canonicalIndex,
        text: o.text,
      })),
    };
  });
}

export interface QuestionGradeOutcome {
  questionId: string;
  selectedIndex: number; // -1 if unanswered
  correctIndex: -1 | 0 | 1 | 2 | 3;
  isCorrect: boolean;
}

export interface McqGradeResult {
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  outcomes: QuestionGradeOutcome[];
}

export function gradeMcqAttempt(
  quiz: Pick<McqQuiz, 'questions'>,
  canonicalAnswers: Record<string, number>
): McqGradeResult {
  const totalQuestions = Math.max(1, quiz.questions.length);
  let correctCount = 0;

  const outcomes: QuestionGradeOutcome[] = quiz.questions.map((q) => {
    const raw = canonicalAnswers[q.id];
    const selectedIndex =
      typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3 ? raw : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
    };
  });

  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  return {
    correctCount,
    totalQuestions,
    scorePercent,
    outcomes,
  };
}

export interface AggregatedStudentQuizGrade {
  finalScorePercent: number;
  finalCorrectCount: number;
  totalQuestions: number;
  attemptsCount: number;
  latestSubmittedAtMs: number;
  primarySubmission: McqSubmission;
}

export function computeStudentQuizFinalGrade(
  submissions: McqSubmission[],
  policy: McqScoringPolicy
): AggregatedStudentQuizGrade | null {
  if (submissions.length === 0) return null;

  const sortedByAttempt = [...submissions].sort(
    (a, b) => a.attemptNumber - b.attemptNumber || a.submittedAtMs - b.submittedAtMs
  );
  const latest = sortedByAttempt[sortedByAttempt.length - 1];

  if (policy === 'latest') {
    return {
      finalScorePercent: latest.scorePercent,
      finalCorrectCount: latest.correctCount,
      totalQuestions: latest.totalQuestions,
      attemptsCount: submissions.length,
      latestSubmittedAtMs: latest.submittedAtMs,
      primarySubmission: latest,
    };
  }

  if (policy === 'average') {
    const avgPercent = Math.round(
      submissions.reduce((sum, s) => sum + s.scorePercent, 0) / submissions.length
    );
    const avgCorrect = Number(
      (submissions.reduce((sum, s) => sum + s.correctCount, 0) / submissions.length).toFixed(1)
    );
    return {
      finalScorePercent: avgPercent,
      finalCorrectCount: avgCorrect,
      totalQuestions: latest.totalQuestions,
      attemptsCount: submissions.length,
      latestSubmittedAtMs: latest.submittedAtMs,
      primarySubmission: latest,
    };
  }

  // Default: highest
  const best = sortedByAttempt.reduce((top, cur) =>
    cur.scorePercent > top.scorePercent ||
    (cur.scorePercent === top.scorePercent && cur.submittedAtMs > top.submittedAtMs)
      ? cur
      : top
  );
  return {
    finalScorePercent: best.scorePercent,
    finalCorrectCount: best.correctCount,
    totalQuestions: best.totalQuestions,
    attemptsCount: submissions.length,
    latestSubmittedAtMs: latest.submittedAtMs,
    primarySubmission: best,
  };
}

export interface QuizQuestionHeatmapItem {
  questionIndex: number;
  questionId: string;
  prompt: string;
  topicTag: string;
  difficulty: McqQuestion['difficulty'];
  correctIndex: -1 | 0 | 1 | 2 | 3;
  correctOptionText: string;
  totalResponses: number;
  correctCount: number;
  accuracyPercent: number;
  missPercent: number;
  optionDistribution: [number, number, number, number];
  unansweredCount: number;
  mostMissedDistractorIndex: number | null;
  mostMissedDistractorText: string | null;
  mostMissedDistractorPercent: number;
  needsReteaching: boolean;
}

export interface QuizStudentTrackerRow {
  studentId: string;
  cohortLabel: string;
  status: 'active' | 'disabled';
  submitted: boolean;
  attemptsCount: number;
  finalScorePercent: number | null;
  finalCorrectCount: number | null;
  totalQuestions: number;
  latestSubmittedAtMs: number | null;
  primarySubmission: McqSubmission | null;
  allSubmissions: McqSubmission[];
}

export interface QuizClassroomAnalytics {
  totalRosterStudents: number;
  submittedCount: number;
  missingCount: number;
  completionPercent: number;
  averagePercent: number | null;
  highestPercent: number | null;
  lowestPercent: number | null;
  passRatePercent: number | null;
  submittedRows: QuizStudentTrackerRow[];
  missingRows: QuizStudentTrackerRow[];
  allRows: QuizStudentTrackerRow[];
  questionHeatmap: QuizQuestionHeatmapItem[];
}

export function buildQuizAnalytics(params: {
  quiz: McqQuiz;
  accounts: StudentAccountRecord[];
  submissions: McqSubmission[];
  cohortFilter?: string;
}): QuizClassroomAnalytics {
  const { quiz, accounts, submissions, cohortFilter } = params;
  const targetYear = quiz.yearGroup;
  const normalizedCohort = cohortFilter?.trim().toLowerCase() ?? '';

  const rosterAccounts = accounts
    .filter((acc) => acc.yearGroup === targetYear && acc.status === 'active')
    .filter(
      (acc) => !normalizedCohort || acc.cohortLabel.toLowerCase() === normalizedCohort
    )
    .sort((a, b) => a.studentId.localeCompare(b.studentId));

  const quizSubs = submissions.filter((s) => s.quizId === quiz.quizId);
  const subsByStudent = new Map<string, McqSubmission[]>();
  for (const sub of quizSubs) {
    const list = subsByStudent.get(sub.studentId) ?? [];
    list.push(sub);
    subsByStudent.set(sub.studentId, list);
  }

  // Include any student who submitted even if later disabled or moved cohort (unless filtered out)
  const seenIds = new Set(rosterAccounts.map((a) => a.studentId));
  const extraSubmitters: StudentAccountRecord[] = [];
  for (const [stuId, stuSubs] of subsByStudent.entries()) {
    if (seenIds.has(stuId)) continue;
    const sample = stuSubs[0];
    if (normalizedCohort && sample.cohortLabel.toLowerCase() !== normalizedCohort) continue;
    extraSubmitters.push({
      studentId: stuId,
      authUid: sample.authUid,
      authVersion: 1,
      cohortLabel: sample.cohortLabel,
      yearGroup: sample.yearGroup,
      mustChangePassword: false,
      status: 'active',
      createdAtMs: sample.submittedAtMs,
      updatedAtMs: sample.submittedAtMs,
      lastLoginAtMs: sample.submittedAtMs,
    });
  }

  const combinedRoster = [...rosterAccounts, ...extraSubmitters].sort((a, b) =>
    a.studentId.localeCompare(b.studentId)
  );

  const allRows: QuizStudentTrackerRow[] = combinedRoster.map((acc) => {
    const stuSubs = (subsByStudent.get(acc.studentId) ?? []).sort(
      (a, b) => a.attemptNumber - b.attemptNumber
    );
    const agg = computeStudentQuizFinalGrade(stuSubs, quiz.scoringPolicy);
    return {
      studentId: acc.studentId,
      cohortLabel: acc.cohortLabel,
      status: acc.status,
      submitted: Boolean(agg),
      attemptsCount: stuSubs.length,
      finalScorePercent: agg ? agg.finalScorePercent : null,
      finalCorrectCount: agg ? agg.finalCorrectCount : null,
      totalQuestions: quiz.questions.length,
      latestSubmittedAtMs: agg ? agg.latestSubmittedAtMs : null,
      primarySubmission: agg ? agg.primarySubmission : null,
      allSubmissions: stuSubs,
    };
  });

  const submittedRows = allRows.filter((r) => r.submitted);
  const missingRows = allRows.filter((r) => !r.submitted);
  const totalRosterStudents = allRows.length;
  const submittedCount = submittedRows.length;
  const missingCount = missingRows.length;
  const completionPercent =
    totalRosterStudents > 0 ? Math.round((submittedCount / totalRosterStudents) * 100) : 0;

  const scores = submittedRows
    .map((r) => r.finalScorePercent)
    .filter((v): v is number => v !== null);
  const averagePercent =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const highestPercent = scores.length > 0 ? Math.max(...scores) : null;
  const lowestPercent = scores.length > 0 ? Math.min(...scores) : null;
  const passRatePercent =
    scores.length > 0
      ? Math.round((scores.filter((s) => s >= 50).length / scores.length) * 100)
      : null;

  // Use each submitted student's primary submission for question item analysis
  const primarySubmissions = submittedRows
    .map((r) => r.primarySubmission)
    .filter((s): s is McqSubmission => Boolean(s));

  const questionHeatmap: QuizQuestionHeatmapItem[] = quiz.questions.map((q, idx) => {
    const dist: [number, number, number, number] = [0, 0, 0, 0];
    let unansweredCount = 0;
    let correctCount = 0;

    for (const sub of primarySubmissions) {
      const chosen = sub.answers[q.id];
      if (typeof chosen === 'number' && chosen >= 0 && chosen <= 3) {
        dist[chosen] += 1;
        if (chosen === q.correctIndex) correctCount += 1;
      } else {
        unansweredCount += 1;
      }
    }

    const totalResponses = primarySubmissions.length;
    const accuracyPercent =
      totalResponses > 0 ? Math.round((correctCount / totalResponses) * 100) : 0;
    const missPercent = totalResponses > 0 ? 100 - accuracyPercent : 0;

    let worstDistractorIdx: number | null = null;
    let worstDistractorCount = 0;
    for (let optIdx = 0; optIdx < 4; optIdx += 1) {
      if (optIdx === q.correctIndex) continue;
      if (dist[optIdx] > worstDistractorCount) {
        worstDistractorCount = dist[optIdx];
        worstDistractorIdx = optIdx;
      }
    }

    return {
      questionIndex: idx,
      questionId: q.id,
      prompt: q.prompt,
      topicTag: q.topicTag,
      difficulty: q.difficulty,
      correctIndex: q.correctIndex,
      correctOptionText:
        q.correctIndex === 0 || q.correctIndex === 1 || q.correctIndex === 2 || q.correctIndex === 3
          ? q.options[q.correctIndex]
          : 'Protected Key (Tutor/Server View)',
      totalResponses,
      correctCount,
      accuracyPercent,
      missPercent,
      optionDistribution: dist,
      unansweredCount,
      mostMissedDistractorIndex: worstDistractorIdx,
      mostMissedDistractorText:
        worstDistractorIdx !== null ? q.options[worstDistractorIdx] : null,
      mostMissedDistractorPercent:
        totalResponses > 0 && worstDistractorCount > 0
          ? Math.round((worstDistractorCount / totalResponses) * 100)
          : 0,
      needsReteaching: totalResponses > 0 && accuracyPercent < 60,
    };
  });

  return {
    totalRosterStudents,
    submittedCount,
    missingCount,
    completionPercent,
    averagePercent,
    highestPercent,
    lowestPercent,
    passRatePercent,
    submittedRows,
    missingRows,
    allRows,
    questionHeatmap,
  };
}

export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function formatShortDateTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

export function formatDurationCompact(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function renderSingleAnswerSheetSection(quiz: McqQuiz, submission: McqSubmission): string {
  const rowsHtml = quiz.questions
    .map((q, idx) => {
      const selected = submission.answers[q.id];
      const hasAnswer = typeof selected === 'number' && selected >= 0 && selected <= 3;
      const isCorrect = hasAnswer && selected === q.correctIndex;
      const statusText = isCorrect ? 'CORRECT' : hasAnswer ? 'INCORRECT' : 'UNANSWERED';
      const statusClass = isCorrect ? 'ok' : 'bad';

      const optionsHtml = q.options
        .map((opt, optIdx) => {
          const isPicked = hasAnswer && selected === optIdx;
          const isKey = optIdx === q.correctIndex;
          const markers: string[] = [];
          if (isPicked) markers.push('Student Answer');
          if (isKey) markers.push('Correct Answer');
          const cls = isKey ? 'opt-correct' : isPicked ? 'opt-wrong' : '';
          return `<li class="${cls}"><strong>${OPTION_LETTERS[optIdx]}.</strong> ${escapeHtml(opt)}${
            markers.length > 0 ? ` <em>(${markers.join(' · ')})</em>` : ''
          }</li>`;
        })
        .join('');

      return `
        <div class="q-block">
          <div class="q-head">
            <span>Q${idx + 1} · ${escapeHtml(q.topicTag)} (${escapeHtml(q.difficulty)})</span>
            <span class="status ${statusClass}">${statusText}</span>
          </div>
          <p class="q-stem">${escapeHtml(q.prompt)}</p>
          <ul class="opts">${optionsHtml}</ul>
          <p class="exp"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</p>
        </div>`;
    })
    .join('\n');

  return `
    <section class="sheet">
      <header class="sheet-header">
        <div>
          <h1>${escapeHtml(quiz.title)}</h1>
          <p class="meta">
            Student ID: <strong>${escapeHtml(submission.studentId)}</strong> ·
            Cohort: ${escapeHtml(submission.cohortLabel)} ·
            Attempt #${submission.attemptNumber} ·
            Submitted: ${escapeHtml(formatShortDateTime(submission.submittedAtMs))} ·
            Time Spent: ${escapeHtml(formatDurationCompact(submission.elapsedSeconds))}
            ${submission.autoSubmitted ? ' · Auto-submitted at deadline' : ''}
          </p>
        </div>
        <div class="score-box">
          <div class="score-pct">${submission.scorePercent}%</div>
          <div class="score-raw">${submission.correctCount} / ${submission.totalQuestions}</div>
        </div>
      </header>
      ${rowsHtml}
    </section>`;
}

export function buildAnswerSheetDocumentHtml(
  quiz: McqQuiz,
  submissions: McqSubmission[],
  titleLabel?: string
): string {
  const docTitle = titleLabel ?? `${quiz.title} — Answer Sheet`;
  const sections = submissions.map((s) => renderSingleAnswerSheetSection(quiz, s)).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(docTitle)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #ffffff; margin: 24px; line-height: 1.5; }
  .sheet { max-width: 860px; margin: 0 auto 36px auto; page-break-after: always; }
  .sheet:last-child { page-break-after: auto; }
  .sheet-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { font-size: 20px; margin: 0 0 6px 0; }
  .meta { font-size: 12px; color: #334155; margin: 0; }
  .score-box { text-align: right; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 14px; min-width: 96px; }
  .score-pct { font-size: 22px; font-weight: 700; color: #0f172a; }
  .score-raw { font-size: 12px; color: #475569; }
  .q-block { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; break-inside: avoid; }
  .q-head { display: flex; justify-content: space-between; font-size: 11px; color: #475569; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px; }
  .status { font-weight: 700; }
  .status.ok { color: #047857; }
  .status.bad { color: #be123c; }
  .q-stem { font-size: 14px; font-weight: 600; margin: 0 0 8px 0; }
  .opts { list-style: none; padding: 0; margin: 0 0 8px 0; font-size: 13px; }
  .opts li { padding: 4px 8px; border-radius: 4px; margin-bottom: 3px; }
  .opt-correct { background: #ecfdf5; color: #065f46; }
  .opt-wrong { background: #fff1f2; color: #9f1239; }
  .exp { font-size: 12px; color: #334155; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 6px; }
  @media print { body { margin: 10mm; } }
</style>
</head>
<body>
${sections}
</body>
</html>`;
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadStudentAnswerSheet(quiz: McqQuiz, submission: McqSubmission): void {
  const html = buildAnswerSheetDocumentHtml(
    quiz,
    [submission],
    `${submission.studentId} — ${quiz.title} (Attempt ${submission.attemptNumber})`
  );
  const safeQuizSlug = quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerFileDownload(
    blob,
    `answer-sheet-${submission.studentId}-${safeQuizSlug}-attempt${submission.attemptNumber}.html`
  );
}

export function downloadCohortAnswerSheets(quiz: McqQuiz, submissions: McqSubmission[]): void {
  if (submissions.length === 0) return;
  const html = buildAnswerSheetDocumentHtml(
    quiz,
    submissions,
    `Class Answer Sheets — ${quiz.title}`
  );
  const safeQuizSlug = quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerFileDownload(blob, `class-answer-sheets-${safeQuizSlug}.html`);
}

function safeExcelText(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

/**
 * Generates and downloads a genuine multi-sheet Excel (.xlsx) workbook mapping
 * every pre-issued Year 1 Student ID to their quiz grades, attempts, and item analysis.
 */
export function exportYear1GradebookExcel(params: {
  quizzes: McqQuiz[];
  submissions: McqSubmission[];
  accounts: StudentAccountRecord[];
  selectedQuiz?: McqQuiz | null;
  cohortFilter?: string;
}): void {
  const { quizzes, submissions, accounts, selectedQuiz, cohortFilter } = params;
  const normalizedCohort = cohortFilter?.trim().toLowerCase() ?? '';
  const targetQuizzes = selectedQuiz
    ? [selectedQuiz]
    : [...quizzes].filter((q) => q.yearGroup === 'year1').sort((a, b) => a.createdAtMs - b.createdAtMs);

  const year1Accounts = accounts
    .filter((a) => a.yearGroup === 'year1')
    .filter((a) => !normalizedCohort || a.cohortLabel.toLowerCase() === normalizedCohort)
    .sort((a, b) => a.studentId.localeCompare(b.studentId));

  // Build Sheet 1: Gradebook Summary keyed by Student ID
  const summaryRows = year1Accounts.map((acc) => {
    const row: Record<string, string | number> = {
      'Student ID': safeExcelText(acc.studentId),
      'Year Group': 'Year 1',
      Cohort: safeExcelText(acc.cohortLabel),
      'Account Status': acc.status === 'active' ? 'Active' : 'Disabled',
    };

    const completedPercents: number[] = [];

    for (const quiz of targetQuizzes) {
      const stuQuizSubs = submissions.filter(
        (s) => s.studentId === acc.studentId && s.quizId === quiz.quizId
      );
      const agg = computeStudentQuizFinalGrade(stuQuizSubs, quiz.scoringPolicy);
      const shortTitle = quiz.title.slice(0, 26);

      if (agg) {
        completedPercents.push(agg.finalScorePercent);
        row[`${shortTitle} (%)`] = agg.finalScorePercent;
        row[`${shortTitle} (Score)`] = `${agg.finalCorrectCount}/${agg.totalQuestions}`;
        row[`${shortTitle} (Attempts)`] = agg.attemptsCount;
        row[`${shortTitle} (Policy)`] = quiz.scoringPolicy;
        row[`${shortTitle} (Submitted)`] = formatShortDateTime(agg.latestSubmittedAtMs);
      } else {
        row[`${shortTitle} (%)`] = 'Not Submitted';
        row[`${shortTitle} (Score)`] = '—';
        row[`${shortTitle} (Attempts)`] = 0;
        row[`${shortTitle} (Policy)`] = quiz.scoringPolicy;
        row[`${shortTitle} (Submitted)`] = '—';
      }
    }

    row['Quizzes Completed'] = `${completedPercents.length}/${targetQuizzes.length}`;
    row['Overall Average (%)'] =
      completedPercents.length > 0
        ? Math.round(completedPercents.reduce((a, b) => a + b, 0) / completedPercents.length)
        : '—';

    return row;
  });

  // Build Sheet 2: Full Attempt History
  const relevantQuizIds = new Set(targetQuizzes.map((q) => q.quizId));
  const attemptRows = submissions
    .filter((s) => relevantQuizIds.has(s.quizId))
    .filter((s) => !normalizedCohort || s.cohortLabel.toLowerCase() === normalizedCohort)
    .sort((a, b) => a.studentId.localeCompare(b.studentId) || a.attemptNumber - b.attemptNumber)
    .map((s) => ({
      'Student ID': safeExcelText(s.studentId),
      Cohort: safeExcelText(s.cohortLabel),
      'Quiz Title': safeExcelText(s.quizTitle),
      'Attempt #': s.attemptNumber,
      'Correct Answers': s.correctCount,
      'Total Questions': s.totalQuestions,
      'Score (%)': s.scorePercent,
      'Time Spent': formatDurationCompact(s.elapsedSeconds),
      'Auto-Submitted': s.autoSubmitted ? 'Yes' : 'No',
      'Submitted At': formatShortDateTime(s.submittedAtMs),
    }));

  const workbook = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.length > 0
      ? summaryRows
      : [{ Notice: 'No Year 1 Student IDs provisioned for the selected filter yet.' }]
  );
  XLSX.utils.book_append_sheet(workbook, wsSummary, 'Gradebook by Student ID');

  const wsAttempts = XLSX.utils.json_to_sheet(
    attemptRows.length > 0
      ? attemptRows
      : [{ Notice: 'No MCQ quiz submissions recorded yet.' }]
  );
  XLSX.utils.book_append_sheet(workbook, wsAttempts, 'All Attempts Log');

  // Build Sheet 3: Question Item Analysis (for selected quiz or all target quizzes)
  const itemAnalysisRows: Array<Record<string, string | number>> = [];
  for (const quiz of targetQuizzes) {
    const analytics = buildQuizAnalytics({
      quiz,
      accounts: year1Accounts,
      submissions,
      cohortFilter,
    });
    for (const item of analytics.questionHeatmap) {
      itemAnalysisRows.push({
        'Quiz Title': safeExcelText(quiz.title),
        'Q#': item.questionIndex + 1,
        Topic: safeExcelText(item.topicTag),
        Difficulty: item.difficulty,
        Question: safeExcelText(item.prompt),
        'Correct Option': `${
          item.correctIndex === 0 || item.correctIndex === 1 || item.correctIndex === 2 || item.correctIndex === 3
            ? OPTION_LETTERS[item.correctIndex]
            : '?'
        }: ${safeExcelText(item.correctOptionText)}`,
        'Responses': item.totalResponses,
        'Correct (%)': item.accuracyPercent,
        'Missed (%)': item.missPercent,
        'Most Common Wrong Choice':
          item.mostMissedDistractorIndex !== null && item.mostMissedDistractorText
            ? `${OPTION_LETTERS[item.mostMissedDistractorIndex]} (${item.mostMissedDistractorPercent}%): ${safeExcelText(item.mostMissedDistractorText)}`
            : 'None',
        'Flagged for Reteach': item.needsReteaching ? 'Yes (<60%)' : 'No',
      });
    }
  }
  const wsItems = XLSX.utils.json_to_sheet(
    itemAnalysisRows.length > 0
      ? itemAnalysisRows
      : [{ Notice: 'No question analysis data available yet.' }]
  );
  XLSX.utils.book_append_sheet(workbook, wsItems, 'Question Analytics');

  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug = selectedQuiz
    ? selectedQuiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)
    : 'all-year1-quizzes';
  XLSX.writeFile(workbook, `sentinel-brief-y1-grades-${slug}-${dateStamp}.xlsx`);
}
