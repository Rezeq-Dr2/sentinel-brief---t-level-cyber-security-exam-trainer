import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  PenTool,
  XCircle,
} from 'lucide-react';
import { TLevelBand } from '../game/types';
import {
  evaluateExaminerChallenge,
  EXAMINER_CHALLENGES,
  ExaminerChallengeGrade,
  ExaminerTaskTag,
} from '../game/examinerChallenges';
import { evaluateExaminerRewrite } from '../game/writtenEvaluator';
import { soundFx } from '../game/sound';
import { SentinelEmblem } from './NodeIcon';
import { TaskInstructionBanner } from './TaskInstructionBanner';
import { ExaminerXRayBar } from './ExaminerXRayBar';
import { WrittenAiCoachPanel } from './WrittenAiCoachPanel';

function formatExaminerTaskLabel(tag: ExaminerTaskTag): string {
  if (tag === 'task2') return 'Task 2';
  if (tag === 'task3') return 'Task 3';
  return `Task ${tag}`;
}

interface ExaminerChallengeViewProps {
  onReturnToTitle: () => void;
}

const BAND_CHOICES: { band: TLevelBand; label: string; sub: string }[] = [
  { band: 0, label: 'Band 0', sub: 'No credit' },
  { band: 1, label: 'Band 1', sub: 'Basic / Pass' },
  { band: 2, label: 'Band 2', sub: 'Merit' },
  { band: 3, label: 'Band 3', sub: 'Distinction' },
];

const EXAMINER_GUIDANCE = {
  heading: 'How to complete Be the Examiner (Red-Pen Mode)',
  steps: [
    {
      stepNumber: 1,
      title: 'Red-pen the 2 errors',
      detail: 'Read the candidate script below and click the 2 flawed sentences to mark them wrong.',
    },
    {
      stepNumber: 2,
      title: 'Award the real T-Level Band',
      detail: 'Decide which Best-Fit Band (0–3) the candidate actually earned.',
    },
    {
      stepNumber: 3,
      title: 'Rewrite to Distinction',
      detail: 'Fix the weak points in the editor until every Examiner X-Ray check turns green.',
    },
  ],
};

export function ExaminerChallengeView({ onReturnToTitle }: ExaminerChallengeViewProps) {
  const [selectedId, setSelectedId] = useState<string>(EXAMINER_CHALLENGES[0].id);
  const [gradesById, setGradesById] = useState<
    Record<
      string,
      {
        grade: ExaminerChallengeGrade;
        flaggedIds: string[];
        selectedBand: TLevelBand;
        rewriteText: string;
      }
    >
  >({});

  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [selectedBand, setSelectedBand] = useState<TLevelBand | null>(null);
  const [rewriteText, setRewriteText] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');

  const activeCase =
    EXAMINER_CHALLENGES.find((c) => c.id === selectedId) ?? EXAMINER_CHALLENGES[0];
  const existingRecord = gradesById[activeCase.id];

  useEffect(() => {
    setValidationError('');
    const rec = gradesById[selectedId];
    if (rec) {
      setFlaggedIds(rec.flaggedIds);
      setSelectedBand(rec.selectedBand);
      setRewriteText(rec.rewriteText);
    } else {
      setFlaggedIds([]);
      setSelectedBand(null);
      setRewriteText('');
    }
  }, [selectedId, gradesById]);

  const completedCount = Object.keys(gradesById).length;
  const totalEarned = Object.values(gradesById).reduce((sum, r) => sum + r.grade.totalPoints, 0);
  const maxPossible = EXAMINER_CHALLENGES.length * 50;

  const wordCount = rewriteText.trim() ? rewriteText.trim().split(/\s+/).length : 0;
  const liveRewriteEval = evaluateExaminerRewrite(rewriteText, activeCase.rewriteCriteria);

  const toggleSegment = (segId: string) => {
    if (existingRecord) return;
    soundFx.playClick();
    setValidationError('');
    setFlaggedIds((prev) =>
      prev.includes(segId) ? prev.filter((id) => id !== segId) : [...prev, segId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (existingRecord) return;

    if (flaggedIds.length === 0) {
      setValidationError(
        'Complete Question 1: click at least one flawed sentence in the candidate script above.'
      );
      soundFx.playError();
      return;
    }
    if (selectedBand === null) {
      setValidationError(
        'Complete Question 2: select the Best-Fit T-Level Band (0–3) this candidate deserves.'
      );
      soundFx.playError();
      return;
    }
    if (wordCount < 8) {
      setValidationError(
        'Complete Question 3: write at least 8 words upgrading the flawed script to Distinction standard.'
      );
      soundFx.playError();
      return;
    }

    const grade = evaluateExaminerChallenge({
      challenge: activeCase,
      flaggedSegmentIds: flaggedIds,
      selectedBand,
      rewriteText: rewriteText.trim(),
    });

    setGradesById((prev) => ({
      ...prev,
      [activeCase.id]: {
        grade,
        flaggedIds: [...flaggedIds],
        selectedBand,
        rewriteText: rewriteText.trim(),
      },
    }));

    if (grade.totalPoints >= 45) soundFx.playSuccess();
    else if (grade.totalPoints >= 25) soundFx.playPartial();
    else soundFx.playError();
  };

  const handleNextUnmarked = () => {
    const next = EXAMINER_CHALLENGES.find((c) => !gradesById[c.id] && c.id !== selectedId);
    if (next) {
      soundFx.playScanSelect();
      setSelectedId(next.id);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col bg-[#0B111A] text-slate-100"
      data-testid="examiner-challenge-view"
    >
      {/* Top Header */}
      <header className="w-full bg-[#101824] border-b border-slate-800">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SentinelEmblem className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-sm font-semibold text-slate-100 truncate">
                Be the Examiner · Red-Pen Upgrade Lab
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Mark flawed Year 2 T-Level scripts &amp; rewrite them to Band 3 Distinction
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Examiner Score
              </div>
              <div className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                {totalEarned} / {maxPossible} · {completedCount}/{EXAMINER_CHALLENGES.length} Marked
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onReturnToTitle();
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Scenarios</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-5 flex flex-col gap-4">
        <TaskInstructionBanner guidance={EXAMINER_GUIDANCE} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
          {/* Left: 6 Candidate Scripts */}
          <aside className="lg:col-span-4 bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 border-b border-slate-800 bg-[#152030]">
              <h2 className="font-display text-base font-semibold text-slate-100 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-sky-400" />
                <span>Candidate Scripts ({EXAMINER_CHALLENGES.length})</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick a script below to spot its 2 exam mistakes and upgrade it.
              </p>
            </div>

            <div className="p-3 space-y-2 overflow-y-auto flex-1">
              {EXAMINER_CHALLENGES.map((item, idx) => {
                const rec = gradesById[item.id];
                const isSelected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundFx.playScanSelect();
                      setSelectedId(item.id);
                    }}
                    aria-pressed={isSelected}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#192638] border-sky-400 ring-1 ring-sky-400/50'
                        : rec
                        ? 'bg-[#11211E] border-emerald-800/70 hover:border-emerald-600'
                        : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-amber-400 font-semibold">
                        Case {idx + 1} · {formatExaminerTaskLabel(item.taskPhase)}
                      </span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {rec ? `${rec.grade.totalPoints}/50` : 'Unmarked'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-100 leading-snug">
                      {item.scenarioLabel}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{item.candidateName}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Active Red-Pen Workspace */}
          <section className="lg:col-span-8 bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs text-amber-400">
                  {activeCase.scenarioLabel} · {activeCase.candidateName}
                </div>
                <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                  {activeCase.questionPrompt}
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800 text-xs text-slate-300 leading-relaxed">
                <strong className="text-slate-100 font-semibold">Brief Context:</strong>{' '}
                {activeCase.evidenceSummary}
              </div>

              {/* Question 1: Red-Pen Segment Flagging */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Question 1 of 3 · Click the 2 flawed sentences in this candidate&apos;s script
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Two statements are solid and two contain classic T-Level exam mistakes. Click
                      only the flawed statements to mark them with red ink.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-rose-300 tabular-nums shrink-0">
                    {flaggedIds.length} flagged
                  </span>
                </div>

                <div className="space-y-2">
                  {activeCase.segments.map((seg, idx) => {
                    const isFlagged = flaggedIds.includes(seg.id);
                    const revealed = Boolean(existingRecord);

                    let segStyle = 'bg-[#0B111A] border-slate-700/80 hover:border-slate-500';
                    if (revealed) {
                      if (seg.isFlawed) {
                        segStyle = 'bg-rose-950/35 border-rose-500/70';
                      } else if (isFlagged) {
                        segStyle = 'bg-amber-950/30 border-amber-500/60';
                      } else {
                        segStyle = 'bg-emerald-950/20 border-emerald-800/50';
                      }
                    } else if (isFlagged) {
                      segStyle = 'bg-rose-950/40 border-rose-400 ring-1 ring-rose-400/60';
                    }

                    return (
                      <button
                        key={seg.id}
                        type="button"
                        disabled={revealed}
                        onClick={() => toggleSegment(seg.id)}
                        aria-pressed={isFlagged}
                        className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                          revealed ? 'cursor-default' : 'cursor-pointer'
                        } ${segStyle}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="font-mono text-xs text-slate-500 mt-0.5 shrink-0">
                              S{idx + 1}
                            </span>
                            <span className="text-xs text-slate-100 leading-relaxed">
                              &ldquo;{seg.text}&rdquo;
                            </span>
                          </div>
                          {!revealed && isFlagged && (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-rose-300 shrink-0">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Flagged</span>
                            </span>
                          )}
                          {revealed && (
                            <span
                              className={`font-mono text-[11px] font-semibold shrink-0 ${
                                seg.isFlawed ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {seg.isFlawed ? 'Actual Flaw' : 'Valid Point'}
                            </span>
                          )}
                        </div>
                        {revealed && (
                          <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300 leading-relaxed">
                            {seg.flawExplanation}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!existingRecord ? (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Question 2: Band Assignment */}
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Question 2 of 3 · Which Best-Fit Band does this original script deserve?
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 mb-2">
                      Judge the candidate&apos;s script as written before your corrections.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {BAND_CHOICES.map((choice) => (
                        <button
                          key={choice.band}
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            setSelectedBand(choice.band);
                            setValidationError('');
                          }}
                          aria-pressed={selectedBand === choice.band}
                          className={`py-2.5 px-3 rounded-lg border text-center transition-colors cursor-pointer ${
                            selectedBand === choice.band
                              ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                              : 'bg-[#0B111A] border-slate-700 text-slate-200 hover:border-slate-500'
                          }`}
                        >
                          <div className="font-mono text-xs font-semibold">{choice.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{choice.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Question 3: Distinction Upgrade Rewrite */}
                  <div className="space-y-2">
                    <div>
                      <label
                        htmlFor="examiner-rewrite-input"
                        className="block text-xs font-semibold text-slate-100"
                      >
                        Question 3 of 3 · Upgrade the weak script to Band 3 (Distinction)
                      </label>
                      <p className="text-xs text-slate-400 mt-0.5">{activeCase.rewritePrompt}</p>
                    </div>
                    <textarea
                      id="examiner-rewrite-input"
                      rows={4}
                      value={rewriteText}
                      onChange={(e) => {
                        setRewriteText(e.target.value);
                        setValidationError('');
                      }}
                      placeholder="Write your upgraded Distinction-level answer here..."
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
                    />
                    <ExaminerXRayBar evaluation={liveRewriteEval} wordCount={wordCount} />
                    <WrittenAiCoachPanel
                      taskPrompt={`${activeCase.questionPrompt} — ${activeCase.rewritePrompt}`}
                      rubricChecklist={liveRewriteEval.criteria.map((c) => `${c.label}: ${c.hint}`)}
                      candidateResponse={rewriteText}
                    />
                  </div>

                  {validationError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>{validationError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>Mark Script &amp; Compare Distinction Rewrite</span>
                  </button>
                </form>
              ) : (
                <div
                  className="rounded-lg border border-emerald-700/60 bg-[#0E1B1A] p-5 space-y-4"
                  data-testid="examiner-challenge-feedback"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      <span>Examiner Moderation Complete</span>
                    </div>
                    <span className="font-mono text-base font-bold text-slate-100 tabular-nums">
                      {existingRecord.grade.totalPoints} / {existingRecord.grade.maxPoints} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#0B111A] border border-slate-800 text-center">
                    <div>
                      <div className="text-[11px] text-slate-400">Red-Pen Flaws</div>
                      <div className="font-mono text-sm font-semibold text-amber-300 tabular-nums mt-0.5">
                        {existingRecord.grade.flawPrecisionPoints} /{' '}
                        {existingRecord.grade.flawMaxPoints}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">
                        Band Match (Actual: B{activeCase.actualBand})
                      </div>
                      <div className="font-mono text-sm font-semibold text-sky-300 tabular-nums mt-0.5">
                        {existingRecord.grade.bandPoints} / {existingRecord.grade.bandMaxPoints}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">
                        Rewrite (Band {existingRecord.grade.rewriteEval.band})
                      </div>
                      <div className="font-mono text-sm font-semibold text-emerald-300 tabular-nums mt-0.5">
                        {existingRecord.grade.rewritePoints} /{' '}
                        {existingRecord.grade.rewriteMaxPoints}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed">
                    <strong className="text-slate-100">Why Band {activeCase.actualBand}:</strong>{' '}
                    {activeCase.bandRationale} {existingRecord.grade.rewriteEval.summaryFeedback}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 space-y-1">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                        Your Distinction Upgrade
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {existingRecord.rewriteText}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0C1D19] border border-emerald-800/60 space-y-1">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                        Band 3 Distinction Model Answer
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {activeCase.modelDistinctionAnswer}
                      </p>
                    </div>
                  </div>

                  {completedCount < EXAMINER_CHALLENGES.length ? (
                    <button
                      type="button"
                      onClick={handleNextUnmarked}
                      className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Mark Next Candidate Script</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onReturnToTitle}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      All {EXAMINER_CHALLENGES.length} Scripts Moderated · Return to Scenarios
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
