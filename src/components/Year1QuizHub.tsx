import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  canRevealAnswers,
  canStudentStartAttempt,
  computeStudentQuizFinalGrade,
  formatShortDateTime,
  getEffectiveQuizAvailability,
} from '../game/mcqEngine';
import { McqQuiz, McqSubmission } from '../game/mcqTypes';
import { soundFx } from '../game/sound';
import { Year1ReadinessSprintPanel } from './Year1ReadinessSprintPanel';

interface Year1QuizHubProps {
  quizzes: McqQuiz[];
  submissions: McqSubmission[];
  loading: boolean;
  loadError?: string;
  isGuest: boolean;
  isTutorPreview: boolean;
  studentIdLabel?: string;
  onStartQuiz: (quiz: McqQuiz, nextAttemptNumber: number) => void;
  onReviewSubmission: (quiz: McqQuiz, submission: McqSubmission) => void;
  onRefresh: () => void;
  onOpenHowToUse: () => void;
  onOpenStudentLogin: () => void;
  onOpenTutorConsole?: () => void;
  onOpenCa7SimLab?: () => void;
}

export function Year1QuizHub({
  quizzes,
  submissions,
  loading,
  loadError,
  isGuest,
  isTutorPreview,
  studentIdLabel,
  onStartQuiz,
  onReviewSubmission,
  onRefresh,
  onOpenHowToUse,
  onOpenStudentLogin,
  onOpenTutorConsole,
  onOpenCa7SimLab,
}: Year1QuizHubProps) {
  const [selectedReviewSubId, setSelectedReviewSubId] = useState<Record<string, string>>({});
  const nowMs = Date.now();

  const submissionsByQuiz = useMemo(() => {
    const map = new Map<string, McqSubmission[]>();
    for (const sub of submissions) {
      const list = map.get(sub.quizId) ?? [];
      list.push(sub);
      map.set(sub.quizId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.attemptNumber - b.attemptNumber || a.submittedAtMs - b.submittedAtMs);
    }
    return map;
  }, [submissions]);

  const { openQuizzes, scheduledQuizzes, closedQuizzes } = useMemo(() => {
    const openList: McqQuiz[] = [];
    const scheduledList: McqQuiz[] = [];
    const closedList: McqQuiz[] = [];

    for (const quiz of quizzes) {
      const state = getEffectiveQuizAvailability(quiz, nowMs);
      if (state === 'open') openList.push(quiz);
      else if (state === 'scheduled') scheduledList.push(quiz);
      else if (state === 'closed') closedList.push(quiz);
    }

    return {
      openQuizzes: openList,
      scheduledQuizzes: scheduledList.sort((a, b) => a.opensAtMs - b.opensAtMs),
      closedQuizzes: closedList.sort((a, b) => b.closesAtMs - a.closesAtMs),
    };
  }, [quizzes, nowMs]);

  const renderQuizCard = (quiz: McqQuiz) => {
    const stuSubs = submissionsByQuiz.get(quiz.quizId) ?? [];
    const eligibility = canStudentStartAttempt(quiz, stuSubs, nowMs);
    const agg = computeStudentQuizFinalGrade(stuSubs, quiz.scoringPolicy);
    const availability = getEffectiveQuizAvailability(quiz, nowMs);
    const revealAllowed = canRevealAnswers(quiz, nowMs);

    const chosenSubId = selectedReviewSubId[quiz.quizId];
    const activeReviewSub =
      stuSubs.find((s) => s.submissionId === chosenSubId) ??
      agg?.primarySubmission ??
      stuSubs[stuSubs.length - 1] ??
      null;

    return (
      <article
        key={quiz.quizId}
        data-testid={`y1-quiz-card-${quiz.quizId}`}
        className="p-5 rounded-2xl bg-[#101825] border border-slate-800 hover:border-slate-700 transition-colors flex flex-col justify-between gap-4"
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {availability === 'open' ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold shrink-0 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Open Now</span>
                </span>
              ) : availability === 'scheduled' ? (
                <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold shrink-0 whitespace-nowrap">
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Scheduled</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold shrink-0 whitespace-nowrap">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Closed</span>
                </span>
              )}
              <span className="text-slate-600 shrink-0">·</span>
              <span className="text-slate-400 truncate">{quiz.topic}</span>
            </div>

            <span className="font-mono text-slate-300 tabular-nums shrink-0 whitespace-nowrap">
              {quiz.questions.length} MCQs
              {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes}m timer` : ''}
            </span>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-slate-100 leading-snug">
              {quiz.title}
            </h3>
            {quiz.description && (
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{quiz.description}</p>
            )}
          </div>

          <div className="text-xs text-slate-400 space-y-1 pt-1">
            <div>
              Window: <span className="text-slate-300">{formatShortDateTime(quiz.opensAtMs)}</span> →{' '}
              <span className="text-slate-300">{formatShortDateTime(quiz.closesAtMs)}</span>
            </div>
            <div>
              Attempts: <span className="text-slate-300">{eligibility.maxAttemptsLabel}</span>
              {stuSubs.length > 0 && (
                <span className="text-emerald-300 font-mono">
                  {' '}
                  ({stuSubs.length} submitted)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Recorded Score Strip + Action Footer */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            {agg ? (
              <div className="text-xs">
                <span className="text-slate-400">
                  Recorded ({quiz.scoringPolicy}):{' '}
                </span>
                <strong className="font-mono text-sm text-emerald-300 tabular-nums">
                  {agg.finalScorePercent}% ({agg.finalCorrectCount}/{agg.totalQuestions})
                </strong>
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                {eligibility.reason ?? 'Ready to begin'}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeReviewSub && (
              <div className="inline-flex items-center gap-1.5">
                {stuSubs.length > 1 && (
                  <select
                    value={activeReviewSub.submissionId}
                    onChange={(e) =>
                      setSelectedReviewSubId((prev) => ({
                        ...prev,
                        [quiz.quizId]: e.target.value,
                      }))
                    }
                    aria-label={`Select attempt to review for ${quiz.title}`}
                    className="rounded-lg bg-[#0B111A] border border-slate-700 px-2 py-1.5 text-xs font-mono text-slate-200"
                  >
                    {stuSubs.map((s) => (
                      <option key={s.submissionId} value={s.submissionId}>
                        Attempt #{s.attemptNumber} ({s.scorePercent}%)
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onReviewSubmission(quiz, activeReviewSub);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-sky-400 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                  <span>{revealAllowed ? 'View Feedback' : 'View Score'}</span>
                </button>
              </div>
            )}

            {eligibility.allowed && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onStartQuiz(quiz, eligibility.nextAttemptNumber);
                }}
                data-testid={`start-y1-quiz-${quiz.quizId}`}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {stuSubs.length > 0 ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Resubmit (Attempt #{eligibility.nextAttemptNumber})</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Quiz</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8" data-testid="year1-quiz-hub">
      {/* Centered Year 1 Hero */}
      <section className="text-center max-w-2xl mx-auto space-y-3">
        <div className="text-xs font-mono uppercase tracking-[0.16em] text-emerald-400">
          Year 1 · T-Level Digital Support &amp; Security Core
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-100 tracking-tight">
          Year 1 Multiple-Choice Assessments
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Complete scheduled auto-graded quizzes set by your tutor, review instant explanations when
          unlocked, and download your full annotated answer sheets.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onOpenHowToUse();
            }}
            data-testid="y1-how-to-use-btn"
            className="px-4 py-2 rounded-lg border border-slate-700 bg-[#121B28] hover:border-emerald-400 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>How to Use (Year 1)</span>
          </button>

          {!isGuest && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onRefresh();
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#121B28] hover:border-slate-500 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Check for New Quizzes</span>
            </button>
          )}

          {isTutorPreview && onOpenTutorConsole && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenTutorConsole();
              }}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Manage Year 1 Quizzes in Tutor Console</span>
            </button>
          )}
        </div>
      </section>

      {/* Cloud Load Error Banner */}
      {loadError && (
        <section
          role="alert"
          className="p-4 rounded-xl bg-rose-950/35 border border-rose-700/60 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onRefresh();
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold cursor-pointer"
          >
            Retry Cloud Sync
          </button>
        </section>
      )}

      {/* CA7 Self-Study Workbook & Interactive Visual Simulations Companion */}
      <section
        data-testid="y1-ca7-companion-banner"
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <div className="p-4 rounded-2xl bg-[#101A26] border border-emerald-500/35 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              CA7 Revision Companion · Topics 7.0–7.6
            </div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Full CA7 Digital Environments Workbook &amp; Labs
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              41 interactive study units, 48 technical diagrams, 8 helpdesk triage tickets,
              formula trainers, Paper 2 mocks &amp; Leitner spaced review.
            </p>
          </div>
          <div className="pt-1 flex items-center gap-2">
            <a
              href="/ca7/index.html"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="open-ca7-workbook-link"
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Open CA7 Workbook (/ca7/) ↗</span>
            </a>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#101828] border border-sky-500/35 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 font-semibold">
              Interactive Visual Animations · Year 1 Core
            </div>
            <h2 className="font-display text-base font-bold text-slate-100">
              CA7 Interactive Network, Storage &amp; Virtualisation Labs
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Animate DHCP DORA / DNS / NAT packet journeys, Layer 2 CRC drops vs TCP recovery,
              Full/Incremental/Differential restore chains, UPS blackouts, and vSwitch migrations.
            </p>
          </div>
          <div className="pt-1 flex items-center gap-2">
            {onOpenCa7SimLab ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  onOpenCa7SimLab();
                }}
                data-testid="open-ca7-sim-lab-btn"
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Launch CA7 Visual Sim Lab</span>
              </button>
            ) : (
              <span className="text-xs font-mono text-slate-500">Interactive lab workspace</span>
            )}
          </div>
        </div>
      </section>

      {/* Year 1 Topic Readiness & Leitner Spaced Review Sprint */}
      <Year1ReadinessSprintPanel
        quizzes={quizzes}
        submissions={submissions}
        studentIdLabel={studentIdLabel}
      />

      {/* Guest Info Banner */}
      {isGuest && (
        <section className="p-4 rounded-xl bg-[#101825] border border-emerald-700/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <UserCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-slate-100">
                Try the Sample Quiz Below — or Sign In with Your Year 1 Student ID
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Tutor-scheduled classroom quizzes and recorded grades appear automatically once you
                sign in with your issued Year 1 Student ID (e.g. <span className="font-mono text-slate-200">Y1CYBER-01</span>).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onOpenStudentLogin();
            }}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Student ID Sign-In
          </button>
        </section>
      )}

      {/* Signed-in Student Status Strip */}
      {!isGuest && !isTutorPreview && studentIdLabel && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#101825] border border-slate-800 text-xs text-slate-300">
          <div className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              Signed in as <strong className="font-mono text-emerald-300">{studentIdLabel}</strong>{' '}
              · Year 1 Cohort
            </span>
          </div>
          <span className="font-mono text-slate-400 tabular-nums">
            {openQuizzes.length} open · {scheduledQuizzes.length} upcoming · {submissions.length}{' '}
            recorded {submissions.length === 1 ? 'submission' : 'submissions'}
          </span>
        </div>
      )}

      {/* Loading State */}
      {loading && quizzes.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#101825] border border-slate-800 text-center text-sm text-slate-400">
          Loading Year 1 MCQ quizzes...
        </div>
      ) : quizzes.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#101825] border border-slate-800 text-center space-y-2">
          <Clock className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="font-display text-base font-bold text-slate-100">
            No Year 1 Quizzes Published Yet
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            When your tutor schedules or opens a multiple-choice quiz for Year 1, it will appear
            here automatically. Click <strong>Check for New Quizzes</strong> to refresh.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Open Now Section */}
          {openQuizzes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-100">
                  Open Now ({openQuizzes.length})
                </h2>
                <span className="text-xs text-emerald-400">Available to take right now</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {openQuizzes.map(renderQuizCard)}
              </div>
            </section>
          )}

          {/* Upcoming Scheduled Section */}
          {scheduledQuizzes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-100">
                  Upcoming Scheduled ({scheduledQuizzes.length})
                </h2>
                <span className="text-xs text-sky-400">Unlocks automatically at opening time</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scheduledQuizzes.map(renderQuizCard)}
              </div>
            </section>
          )}

          {/* Closed / Completed Section */}
          {closedQuizzes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-100">
                  Closed Quizzes &amp; Past Results ({closedQuizzes.length})
                </h2>
                <span className="text-xs text-slate-400">Submission window ended</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {closedQuizzes.map(renderQuizCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
