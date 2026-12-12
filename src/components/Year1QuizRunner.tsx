import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  Lock,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  applyExtraTimeMinutes,
  ExtraTimePct,
  speakAccessibilityText,
} from '../game/accessibility';
import type { StudentAccountRecord } from '../game/cloudService';
import { fetchAuthorizedQuizReview, submitMcqQuizAttempt } from '../game/mcqCloudService';
import {
  buildSeededQuizOrder,
  canRevealAnswers,
  downloadStudentAnswerSheet,
  formatDurationCompact,
  formatShortDateTime,
  gradeMcqAttempt,
} from '../game/mcqEngine';
import { McqLocalDraft, McqQuiz, McqSubmission } from '../game/mcqTypes';
import { soundFx } from '../game/sound';

interface Year1QuizRunnerProps {
  quiz: McqQuiz;
  attemptNumber: number;
  studentAccount: StudentAccountRecord | null;
  existingSubmission?: McqSubmission | null;
  isPreviewMode: boolean;
  extraTimePct?: ExtraTimePct;
  readAloudEnabled?: boolean;
  onSubmissionSaved: (submission: McqSubmission) => void;
  onActivityDetailChange?: (detail: string) => void;
  onExit: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Year1QuizRunner({
  quiz,
  attemptNumber,
  studentAccount,
  existingSubmission = null,
  isPreviewMode,
  extraTimePct = 0,
  readAloudEnabled = false,
  onSubmissionSaved,
  onActivityDetailChange,
  onExit,
}: Year1QuizRunnerProps) {
  const studentKey = studentAccount?.studentId ?? (isPreviewMode ? 'GUEST-Y1' : 'STUDENT');
  const draftStorageKey = `sentinel_y1_mcq_draft_v1_${studentKey}_${quiz.quizId}_${attemptNumber}`;

  const renderedQuestions = useMemo(
    () => buildSeededQuizOrder(quiz, studentKey, attemptNumber),
    [quiz, studentKey, attemptNumber]
  );

  // Restore draft from localStorage if starting/resuming an active attempt
  const initialDraft = useMemo<McqLocalDraft>(() => {
    if (existingSubmission) {
      return {
        quizId: quiz.quizId,
        attemptNumber: existingSubmission.attemptNumber,
        startedAtMs: Date.now(),
        answers: existingSubmission.answers,
        flaggedIds: [],
        currentIndex: 0,
      };
    }
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<McqLocalDraft>;
        if (parsed.quizId === quiz.quizId && parsed.attemptNumber === attemptNumber) {
          return {
            quizId: quiz.quizId,
            attemptNumber,
            startedAtMs:
              typeof parsed.startedAtMs === 'number' && parsed.startedAtMs > 0
                ? parsed.startedAtMs
                : Date.now(),
            answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
            flaggedIds: Array.isArray(parsed.flaggedIds) ? parsed.flaggedIds : [],
            currentIndex:
              typeof parsed.currentIndex === 'number'
                ? Math.max(0, Math.min(renderedQuestions.length - 1, parsed.currentIndex))
                : 0,
          };
        }
      }
    } catch {
      // Ignore storage access failures
    }
    return {
      quizId: quiz.quizId,
      attemptNumber,
      startedAtMs: Date.now(),
      answers: {},
      flaggedIds: [],
      currentIndex: 0,
    };
  }, [attemptNumber, draftStorageKey, existingSubmission, quiz.quizId, renderedQuestions.length]);

  const [answers, setAnswers] = useState<Record<string, number>>(initialDraft.answers);
  const [flaggedIds, setFlaggedIds] = useState<string[]>(initialDraft.flaggedIds);
  const [currentIndex, setCurrentIndex] = useState<number>(initialDraft.currentIndex);
  const [startedAtMs] = useState<number>(initialDraft.startedAtMs);
  const [completedSubmission, setCompletedSubmission] = useState<McqSubmission | null>(
    existingSubmission
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [reviewModalOpen, setReviewModalOpen] = useState<boolean>(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [unlockedKeysById, setUnlockedKeysById] = useState<
    Record<string, { correctIndex: 0 | 1 | 2 | 3; explanation: string }>
  >({});

  const autoSubmittedRef = useRef<boolean>(false);

  // Resolve unlocked explanations & keys cleanly for server-graded quizzes on review
  useEffect(() => {
    if (!completedSubmission || !quiz.serverGraded) return;
    if (!canRevealAnswers(quiz, nowMs)) return;
    const missingAny = quiz.questions.some(
      (q) => q.correctIndex < 0 && !unlockedKeysById[q.id]
    );
    if (!missingAny) return;
    let active = true;
    void fetchAuthorizedQuizReview(quiz.quizId)
      .then((res) => {
        if (!active || !res.allowed || !res.keys) return;
        const map: Record<string, { correctIndex: 0 | 1 | 2 | 3; explanation: string }> = {};
        for (const k of res.keys) {
          map[k.id] = { correctIndex: k.correctIndex, explanation: k.explanation };
        }
        setUnlockedKeysById(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [completedSubmission, nowMs, quiz, unlockedKeysById]);

  const reviewQuiz = useMemo<McqQuiz>(() => {
    if (Object.keys(unlockedKeysById).length === 0) return quiz;
    return {
      ...quiz,
      questions: quiz.questions.map((q) => {
        const k = unlockedKeysById[q.id];
        return k ? { ...q, correctIndex: k.correctIndex, explanation: k.explanation } : q;
      }),
    };
  }, [quiz, unlockedKeysById]);

  // Persist in-progress answers locally so a refresh never wipes student progress
  useEffect(() => {
    if (completedSubmission) return;
    try {
      const draft: McqLocalDraft = {
        quizId: quiz.quizId,
        attemptNumber,
        startedAtMs,
        answers,
        flaggedIds,
        currentIndex,
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, attemptNumber, completedSubmission, currentIndex, draftStorageKey, flaggedIds, quiz.quizId, startedAtMs]);

  // Report granular progress back to the live classroom presence tracker
  useEffect(() => {
    if (!onActivityDetailChange) return;
    const total = renderedQuestions.length;
    if (completedSubmission) {
      onActivityDetailChange(
        `Reviewing result · ${completedSubmission.scorePercent}% (${completedSubmission.correctCount}/${completedSubmission.totalQuestions})`
      );
      return;
    }
    const answered = Object.values(answers).filter((v) => typeof v === 'number' && v >= 0).length;
    onActivityDetailChange(
      `Attempt #${attemptNumber} · Q${currentIndex + 1}/${total} · ${answered}/${total} answered`
    );
  }, [
    answers,
    attemptNumber,
    completedSubmission,
    currentIndex,
    onActivityDetailChange,
    renderedQuestions.length,
  ]);

  const effectiveLimitMinutes =
    quiz.timeLimitMinutes !== null && quiz.timeLimitMinutes > 0
      ? applyExtraTimeMinutes(quiz.timeLimitMinutes, extraTimePct)
      : quiz.timeLimitMinutes;

  // Compute effective deadline (earliest of per-attempt timer and quiz shutdown window)
  const effectiveDeadlineMs = useMemo(() => {
    const candidates: number[] = [];
    if (effectiveLimitMinutes !== null && effectiveLimitMinutes > 0) {
      candidates.push(startedAtMs + effectiveLimitMinutes * 60_000);
    }
    if (quiz.manualOverride !== 'force_open' && quiz.closesAtMs > startedAtMs) {
      candidates.push(quiz.closesAtMs);
    }
    return candidates.length > 0 ? Math.min(...candidates) : null;
  }, [effectiveLimitMinutes, quiz.closesAtMs, quiz.manualOverride, startedAtMs]);

  const remainingSeconds = useMemo(() => {
    if (effectiveDeadlineMs === null) return null;
    return Math.max(0, Math.ceil((effectiveDeadlineMs - nowMs) / 1000));
  }, [effectiveDeadlineMs, nowMs]);

  const handleFinalizeSubmit = useCallback(
    async (autoSubmitted: boolean) => {
      if (submitting || completedSubmission) return;
      setSubmitting(true);
      setSubmitError('');
      setReviewModalOpen(false);

      const grade = gradeMcqAttempt(quiz, answers);
      const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));

      try {
        let saved: McqSubmission;
        if (!isPreviewMode && studentAccount) {
          const submitRes = await submitMcqQuizAttempt({
            studentAccount,
            quiz,
            attemptNumber,
            answers,
            correctCount: grade.correctCount,
            totalQuestions: grade.totalQuestions,
            scorePercent: grade.scorePercent,
            elapsedSeconds,
            autoSubmitted,
          });
          saved = submitRes.submission;
          if (submitRes.unlockedReviewKeys && submitRes.unlockedReviewKeys.length > 0) {
            const map: Record<string, { correctIndex: 0 | 1 | 2 | 3; explanation: string }> = {};
            for (const k of submitRes.unlockedReviewKeys) {
              map[k.id] = { correctIndex: k.correctIndex, explanation: k.explanation };
            }
            setUnlockedKeysById(map);
          }
        } else {
          const safeAnswers: Record<string, number> = {};
          for (const q of quiz.questions) {
            const v = answers[q.id];
            safeAnswers[q.id] = typeof v === 'number' && v >= 0 && v <= 3 ? v : -1;
          }
          saved = {
            submissionId: `preview_${quiz.quizId}_${Date.now().toString(36)}`,
            quizId: quiz.quizId,
            quizTitle: quiz.title,
            studentId: studentKey,
            authUid: studentAccount?.authUid ?? 'guest',
            cohortLabel: studentAccount?.cohortLabel ?? 'Practice Preview',
            yearGroup: 'year1',
            attemptNumber,
            answers: safeAnswers,
            correctCount: grade.correctCount,
            totalQuestions: grade.totalQuestions,
            scorePercent: grade.scorePercent,
            elapsedSeconds,
            autoSubmitted,
            submittedAtMs: Date.now(),
          };
        }

        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore
        }
        setCompletedSubmission(saved);
        onSubmissionSaved(saved);
        soundFx.playDeployControl();
      } catch (err) {
        soundFx.playError();
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'Unable to submit quiz. Check your connection or confirm the quiz window is still open.'
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      answers,
      attemptNumber,
      completedSubmission,
      draftStorageKey,
      isPreviewMode,
      onSubmissionSaved,
      quiz,
      startedAtMs,
      studentAccount,
      studentKey,
      submitting,
    ]
  );

  const finalizeSubmitRef = useRef(handleFinalizeSubmit);
  finalizeSubmitRef.current = handleFinalizeSubmit;

  // Live 1-second clock & auto-submit at 00:00 (stable interval across answer selections)
  useEffect(() => {
    if (completedSubmission || effectiveDeadlineMs === null) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (!autoSubmittedRef.current && t >= effectiveDeadlineMs) {
        autoSubmittedRef.current = true;
        void finalizeSubmitRef.current(true);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [completedSubmission, effectiveDeadlineMs]);

  useEffect(() => {
    if (!reviewModalOpen && !exitConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setReviewModalOpen(false);
        setExitConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewModalOpen, exitConfirmOpen]);

  const activeItem = renderedQuestions[currentIndex];
  const answeredCount = useMemo(
    () =>
      quiz.questions.filter((q) => {
        const v = answers[q.id];
        return typeof v === 'number' && v >= 0 && v <= 3;
      }).length,
    [answers, quiz.questions]
  );

  const selectOption = useCallback(
    (questionId: string, canonicalIndex: 0 | 1 | 2 | 3) => {
      if (completedSubmission) return;
      soundFx.playClick();
      setAnswers((prev) => ({ ...prev, [questionId]: canonicalIndex }));
    },
    [completedSubmission]
  );

  const toggleFlag = useCallback(
    (questionId: string) => {
      if (completedSubmission) return;
      soundFx.playClick();
      setFlaggedIds((prev) =>
        prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
      );
    },
    [completedSubmission]
  );

  // Keyboard shortcuts (1-4 / A-D to pick option, arrows to navigate, F to flag)
  useEffect(() => {
    if (completedSubmission || reviewModalOpen || exitConfirmOpen || !activeItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowright') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(renderedQuestions.length - 1, i + 1));
      } else if (key === 'arrowleft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (key === 'f') {
        e.preventDefault();
        toggleFlag(activeItem.question.id);
      } else if (['1', '2', '3', '4', 'a', 'b', 'c', 'd'].includes(key)) {
        const slot =
          key === '1' || key === 'a'
            ? 0
            : key === '2' || key === 'b'
              ? 1
              : key === '3' || key === 'c'
                ? 2
                : 3;
        const opt = activeItem.displayOptions[slot];
        if (opt) {
          e.preventDefault();
          selectOption(activeItem.question.id, opt.canonicalIndex);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeItem,
    completedSubmission,
    exitConfirmOpen,
    renderedQuestions.length,
    reviewModalOpen,
    selectOption,
    toggleFlag,
  ]);

  // =========================================================
  // COMPLETED / AUTO-GRADED RESULT & FEEDBACK VIEW
  // =========================================================
  if (completedSubmission) {
    const revealAllowed = canRevealAnswers(quiz, nowMs);
    const gradeTone =
      completedSubmission.scorePercent >= 70
        ? 'text-emerald-300 border-emerald-500/50 bg-emerald-950/25'
        : completedSubmission.scorePercent >= 50
          ? 'text-sky-300 border-sky-500/50 bg-sky-950/25'
          : 'text-rose-300 border-rose-500/50 bg-rose-950/25';

    return (
      <div className="min-h-screen bg-[#0B111A] text-slate-100" data-testid="y1-quiz-results">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0E1623]/95 backdrop-blur px-4 sm:px-6 py-3.5">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onExit();
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Year 1 Quizzes</span>
            </button>

            <div className="flex items-center gap-2">
              {revealAllowed && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    downloadStudentAnswerSheet(reviewQuiz, completedSubmission);
                  }}
                  data-testid="download-my-answer-sheet-btn"
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Full Answer Sheet</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          {/* Score Summary Card */}
          <section className="p-6 rounded-2xl bg-[#101825] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-emerald-400 uppercase tracking-wider">
                Year 1 Auto-Graded Result · Attempt #{completedSubmission.attemptNumber}
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-100">{quiz.title}</h1>
              <p className="text-xs text-slate-400">
                Student ID: <strong className="font-mono text-slate-200">{completedSubmission.studentId}</strong> ·
                Submitted {formatShortDateTime(completedSubmission.submittedAtMs)} · Time spent{' '}
                {formatDurationCompact(completedSubmission.elapsedSeconds)}
                {completedSubmission.autoSubmitted ? ' · Auto-submitted at deadline' : ''}
              </p>
              {isPreviewMode && (
                <p className="text-xs text-amber-300 pt-1">
                  Practice preview mode — sign in with your Year 1 Student ID to record official
                  tutor-graded submissions.
                </p>
              )}
            </div>

            <div className={`px-6 py-4 rounded-xl border text-center shrink-0 ${gradeTone}`}>
              <div className="font-mono text-3xl font-bold tabular-nums">
                {completedSubmission.scorePercent}%
              </div>
              <div className="text-xs font-mono text-slate-300 tabular-nums mt-0.5">
                {completedSubmission.correctCount} / {completedSubmission.totalQuestions} correct
              </div>
            </div>
          </section>

          {/* Answer Review / Policy Gate */}
          {!revealAllowed ? (
            <section className="p-6 rounded-xl bg-[#101825] border border-slate-800 flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-slate-100">
                  {quiz.showAnswersPolicy === 'after_close'
                    ? 'Detailed Answers Unlock After Quiz Shutdown'
                    : 'Score-Only Feedback Enabled by Your Tutor'}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {quiz.showAnswersPolicy === 'after_close'
                    ? `Your score has been recorded. Correct options, explanations, and your downloadable answer sheet will unlock automatically once the quiz closes at ${formatShortDateTime(quiz.closesAtMs)}.`
                    : 'Your tutor has configured this quiz to confirm your score only while keeping the answer key restricted.'}
                </p>
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-100">
                  Question-by-Question Review &amp; Explanations
                </h2>
                <span className="text-xs text-slate-400">
                  {completedSubmission.correctCount} correct ·{' '}
                  {completedSubmission.totalQuestions - completedSubmission.correctCount} to review
                </span>
              </div>

              {reviewQuiz.questions.map((q, idx) => {
                const chosen = completedSubmission.answers[q.id];
                const hasAnswer = typeof chosen === 'number' && chosen >= 0 && chosen <= 3;
                const isCorrect = hasAnswer && chosen === q.correctIndex;

                return (
                  <article
                    key={q.id}
                    className="p-5 rounded-xl bg-[#101825] border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400">
                        Q{idx + 1} · {q.topicTag} · <span className="capitalize">{q.difficulty}</span>
                      </span>
                      {isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Correct</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                          <XCircle className="w-4 h-4" />
                          <span>{hasAnswer ? 'Incorrect' : 'Unanswered'}</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-100 leading-relaxed">
                      {q.prompt}
                    </p>

                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const isKey = optIdx === q.correctIndex;
                        const isPicked = hasAnswer && chosen === optIdx;
                        const cls = isKey
                          ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-100'
                          : isPicked
                            ? 'border-rose-500/60 bg-rose-950/30 text-rose-100'
                            : 'border-slate-800/80 bg-[#0B111A] text-slate-400';
                        return (
                          <div
                            key={optIdx}
                            className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${cls}`}
                          >
                            <span>
                              <strong className="font-mono mr-2">{OPTION_LETTERS[optIdx]}.</strong>
                              {opt}
                            </span>
                            <span className="font-mono text-[11px] shrink-0">
                              {isKey && isPicked
                                ? 'Your Answer · Correct'
                                : isKey
                                  ? 'Correct Answer'
                                  : isPicked
                                    ? 'Your Answer'
                                    : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 text-xs text-slate-300 leading-relaxed">
                      <strong className="text-slate-100">Explanation:</strong> {q.explanation}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </main>
      </div>
    );
  }

  // =========================================================
  // ACTIVE QUIZ-TAKING WORKSPACE
  // =========================================================
  const isTimerUrgent = remainingSeconds !== null && remainingSeconds <= 180;
  const activeQuestion = activeItem?.question;
  const activeSelected = activeQuestion ? answers[activeQuestion.id] : undefined;
  const isFlagged = activeQuestion ? flaggedIds.includes(activeQuestion.id) : false;

  return (
    <div className="min-h-screen bg-[#0B111A] text-slate-100 flex flex-col" data-testid="y1-quiz-runner">
      {/* Distraction-Free Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0E1623]/95 backdrop-blur px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                if (answeredCount > 0) {
                  setExitConfirmOpen(true);
                } else {
                  onExit();
                }
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-slate-100 truncate">
                {quiz.title}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Attempt #{attemptNumber} · {answeredCount}/{quiz.questions.length} answered
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {remainingSeconds !== null && (
              <div
                className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold tabular-nums inline-flex items-center gap-1.5 ${
                  isTimerUrgent
                    ? 'border-amber-500/70 bg-amber-950/40 text-amber-300'
                    : 'border-slate-700 bg-[#121B28] text-slate-100'
                }`}
                aria-label="Time remaining"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatClock(remainingSeconds)}</span>
                {extraTimePct > 0 && (
                  <span className="text-[10px] text-amber-300">(+{extraTimePct}%)</span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setReviewModalOpen(true);
              }}
              data-testid="open-review-submit-btn"
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Review &amp; Submit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Question Navigator Rail */}
        <aside className="p-4 rounded-xl bg-[#101825] border border-slate-800 space-y-3 lg:sticky lg:top-20">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Questions</span>
            <span className="font-mono text-slate-400 tabular-nums">
              {answeredCount}/{renderedQuestions.length}
            </span>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-4 gap-1.5">
            {renderedQuestions.map((item, idx) => {
              const qId = item.question.id;
              const isAnswered =
                typeof answers[qId] === 'number' && answers[qId] >= 0 && answers[qId] <= 3;
              const isCurrent = idx === currentIndex;
              const qFlagged = flaggedIds.includes(qId);

              return (
                <button
                  key={qId}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setCurrentIndex(idx);
                  }}
                  aria-label={`Question ${idx + 1}${isAnswered ? ', answered' : ', unanswered'}${qFlagged ? ', flagged' : ''}`}
                  className={`relative h-9 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer border ${
                    isCurrent
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : isAnswered
                        ? 'border-emerald-600/60 bg-emerald-950/35 text-emerald-200 hover:border-emerald-400'
                        : 'border-slate-800 bg-[#0B111A] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {idx + 1}
                  {qFlagged && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-[#101825]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div>Shortcuts: 1–4 or A–D to answer</div>
            <div>← / → to move · F to flag</div>
          </div>
        </aside>

        {/* Active Question Panel */}
        {activeItem && activeQuestion && (
          <section className="space-y-4">
            {submitError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-700/70 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="p-6 rounded-2xl bg-[#101825] border border-slate-800 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-400">
                  Question {currentIndex + 1} of {renderedQuestions.length} ·{' '}
                  <span className="text-emerald-400">{activeQuestion.topicTag}</span> ·{' '}
                  <span className="capitalize">{activeQuestion.difficulty}</span>
                </div>

                <div className="flex items-center gap-2">
                  {readAloudEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        const opts = activeItem.displayOptions
                          .map((o, i) => `${OPTION_LETTERS[i]}: ${o.text}`)
                          .join('. ');
                        speakAccessibilityText(`${activeQuestion.prompt}. ${opts}`);
                      }}
                      className="px-3 py-1 rounded-lg border border-sky-700/60 bg-sky-950/35 hover:border-sky-400 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleFlag(activeQuestion.id)}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isFlagged
                        ? 'border-amber-500/70 bg-amber-950/35 text-amber-300'
                        : 'border-slate-700 bg-[#0B111A] text-slate-300 hover:border-amber-500/50'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{isFlagged ? 'Flagged for Review' : 'Flag Question'}</span>
                  </button>
                </div>
              </div>

              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100 leading-relaxed">
                {activeQuestion.prompt}
              </h2>

              <div className="space-y-2.5" role="radiogroup" aria-label={`Question ${currentIndex + 1} options`}>
                {activeItem.displayOptions.map((opt, displaySlot) => {
                  const isSelected = activeSelected === opt.canonicalIndex;
                  return (
                    <button
                      key={opt.canonicalIndex}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => selectOption(activeQuestion.id, opt.canonicalIndex)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                        isSelected
                          ? 'border-emerald-400 bg-emerald-950/35 text-slate-100'
                          : 'border-slate-800 bg-[#0B111A] hover:border-slate-600 text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 border ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#121B28] text-slate-300 border-slate-700'
                        }`}
                      >
                        {OPTION_LETTERS[displaySlot]}
                      </span>
                      <span className="text-sm leading-relaxed pt-0.5">{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    soundFx.playClick();
                    setCurrentIndex((i) => Math.max(0, i - 1));
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-slate-500 disabled:opacity-40 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                {currentIndex < renderedQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setCurrentIndex((i) => Math.min(renderedQuestions.length - 1, i + 1));
                    }}
                    className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Next Question</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setReviewModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Review &amp; Submit Quiz</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Review Before Submit Modal */}
      {reviewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#05080F]/90 p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-submit-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#121B28] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h3 id="review-submit-title" className="font-display text-lg font-bold text-slate-100">
              Submit Year 1 Quiz?
            </h3>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800">
                <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                  {answeredCount}
                </div>
                <div className="text-[11px] text-slate-400">Answered</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800">
                <div className="font-mono text-lg font-bold text-rose-300 tabular-nums">
                  {renderedQuestions.length - answeredCount}
                </div>
                <div className="text-[11px] text-slate-400">Unanswered</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800">
                <div className="font-mono text-lg font-bold text-amber-300 tabular-nums">
                  {flaggedIds.length}
                </div>
                <div className="text-[11px] text-slate-400">Flagged</div>
              </div>
            </div>

            {renderedQuestions.length - answeredCount > 0 && (
              <p className="text-xs text-amber-200 leading-relaxed">
                You still have {renderedQuestions.length - answeredCount} unanswered{' '}
                {renderedQuestions.length - answeredCount === 1 ? 'question' : 'questions'}. You
                can go back and finish them or submit now for instant auto-grading.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0E1623] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalizeSubmit(false)}
                data-testid="confirm-submit-y1-quiz-btn"
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Grading...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#05080F]/90 p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-quiz-title"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#121B28] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h3 id="exit-quiz-title" className="font-display text-base font-bold text-slate-100">
              Leave quiz for now?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your selected answers are saved locally on this browser so you can resume, but your
              quiz timer and shutdown window continue running.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0E1623] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Stay in Quiz
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Exit to Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
