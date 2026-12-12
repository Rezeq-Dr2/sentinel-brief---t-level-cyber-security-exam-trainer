import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { McqQuiz, McqSubmission } from '../game/mcqTypes';
import {
  buildTopicReadinessSummary,
  computeMeanBrierScore,
  loadYear1PracticeState,
  pickDuePracticeQuestions,
  recordSpacedPracticeAttempt,
  saveYear1PracticeState,
  Year1PracticeState,
} from '../game/year1Readiness';
import { soundFx } from '../game/sound';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface Year1ReadinessSprintPanelProps {
  quizzes: McqQuiz[];
  submissions: McqSubmission[];
  studentIdLabel?: string;
}

export function Year1ReadinessSprintPanel({
  quizzes,
  submissions,
  studentIdLabel,
}: Year1ReadinessSprintPanelProps) {
  const practiceKey = studentIdLabel?.trim() || 'GUEST-Y1';
  const [practiceState, setPracticeState] = useState<Year1PracticeState>(() =>
    loadYear1PracticeState(practiceKey)
  );
  const [sprintOpen, setSprintOpen] = useState<boolean>(false);
  const [deckIndex, setDeckIndex] = useState<number>(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [confident, setConfident] = useState<boolean>(true);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [sessionDoneCount, setSessionDoneCount] = useState<number>(0);

  useEffect(() => {
    setPracticeState(loadYear1PracticeState(practiceKey));
    setSprintOpen(false);
    setDeckIndex(0);
    setPickedIndex(null);
    setRevealed(false);
    setSessionDoneCount(0);
  }, [practiceKey]);

  const nowMs = Date.now();
  const topicReadiness = useMemo(
    () => buildTopicReadinessSummary(quizzes, submissions, practiceState, nowMs),
    [quizzes, submissions, practiceState, nowMs]
  );
  const meanBrier = useMemo(
    () => computeMeanBrierScore(practiceState.brierHistory),
    [practiceState.brierHistory]
  );
  const dueDeck = useMemo(
    () => pickDuePracticeQuestions(practiceState, 6, nowMs),
    // Refresh deck only when opening sprint or restarting
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [practiceKey, sprintOpen]
  );

  const reviewedCardsCount = Object.keys(practiceState.cards).length;
  const activeCard = dueDeck[deckIndex] ?? null;

  const handleStartSprint = () => {
    soundFx.playPhaseAdvance();
    setDeckIndex(0);
    setPickedIndex(null);
    setConfident(true);
    setRevealed(false);
    setSessionDoneCount(0);
    setSprintOpen(true);
  };

  const handleConfirmAnswer = () => {
    if (!activeCard || pickedIndex === null || revealed) return;
    const next = recordSpacedPracticeAttempt(practiceState, activeCard, pickedIndex, confident);
    saveYear1PracticeState(practiceKey, next);
    setPracticeState(next);
    setRevealed(true);
    setSessionDoneCount((c) => c + 1);
    if (pickedIndex === activeCard.correctIndex) {
      soundFx.playDeployControl();
    } else {
      soundFx.playError();
    }
  };

  const handleNextCard = () => {
    soundFx.playClick();
    if (deckIndex + 1 < dueDeck.length) {
      setDeckIndex((i) => i + 1);
      setPickedIndex(null);
      setConfident(true);
      setRevealed(false);
    } else {
      setSprintOpen(false);
    }
  };

  const handleResetProgress = () => {
    soundFx.playClick();
    const empty: Year1PracticeState = { cards: {}, brierHistory: [] };
    saveYear1PracticeState(practiceKey, empty);
    setPracticeState(empty);
    setSprintOpen(false);
  };

  const cardWasCorrect = activeCard && pickedIndex === activeCard.correctIndex;
  const cardState = activeCard ? practiceState.cards[activeCard.id] : undefined;

  return (
    <section
      data-testid="y1-readiness-sprint-panel"
      className="p-4 rounded-2xl bg-[#101825] border border-slate-800 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            <span>Year 1 Spaced Review &amp; Readiness Tracker</span>
          </div>
          <p className="text-xs text-slate-400">
            Leitner recall cards from the CA7 core bank with decay-adjusted topic readiness and
            confidence calibration ({reviewedCardsCount} cards tracked
            {meanBrier !== null ? ` · Mean Brier ${meanBrier.toFixed(2)}` : ''}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {reviewedCardsCount > 0 && (
            <button
              type="button"
              onClick={handleResetProgress}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#0B111A] hover:border-slate-500 text-slate-300 text-xs inline-flex items-center gap-1 cursor-pointer"
              title="Reset local Leitner progress for this ID"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (sprintOpen ? setSprintOpen(false) : handleStartSprint())}
            data-testid="start-y1-spaced-sprint-btn"
            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {sprintOpen ? <RefreshCw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{sprintOpen ? 'Close Sprint' : 'Start 6-Card Review Sprint'}</span>
          </button>
        </div>
      </div>

      {/* Decayed Topic Readiness Strip */}
      {topicReadiness.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {topicReadiness.slice(0, 8).map((item) => {
            const tone =
              item.decayedReadinessPct >= 75
                ? 'border-emerald-700/60 bg-emerald-950/30 text-emerald-200'
                : item.decayedReadinessPct >= 50
                  ? 'border-amber-700/60 bg-amber-950/30 text-amber-200'
                  : 'border-rose-700/60 bg-rose-950/30 text-rose-200';
            return (
              <div
                key={item.topic}
                className={`px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-2 ${tone}`}
                title={`Raw score: ${item.rawAccuracyPct}%, Decayed retention: ${item.decayedReadinessPct}% (${item.daysSinceLast}d ago, ${item.attemptsCount} check(s))`}
              >
                <span className="font-medium truncate max-w-[180px]">{item.topic}</span>
                <span className="font-mono font-bold tabular-nums">{item.decayedReadinessPct}%</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive 6-Card Spaced Sprint */}
      {sprintOpen && activeCard && (
        <div
          data-testid="y1-sprint-card"
          className="p-4 rounded-xl bg-[#0B111A] border border-amber-500/40 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span className="text-amber-300 font-semibold">
              Card {deckIndex + 1} of {dueDeck.length} · {activeCard.topicTag}
            </span>
            <span>
              {activeCard.difficulty.toUpperCase()} · {sessionDoneCount} completed this sprint
            </span>
          </div>

          <p className="text-sm font-medium text-slate-100 leading-relaxed">{activeCard.prompt}</p>

          <div className="space-y-1.5">
            {activeCard.options.map((opt, idx) => {
              const isSelected = pickedIndex === idx;
              const isCorrectOpt = idx === activeCard.correctIndex;
              let btnStyle =
                'bg-[#101825] border-slate-700 text-slate-200 hover:border-slate-500';
              if (revealed) {
                if (isCorrectOpt) {
                  btnStyle = 'bg-emerald-950/50 border-emerald-500 text-emerald-100';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-950/50 border-rose-500 text-rose-100';
                }
              } else if (isSelected) {
                btnStyle = 'bg-amber-500/15 border-amber-400 text-amber-100';
              }
              return (
                <button
                  key={`${activeCard.id}-${idx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => {
                    soundFx.playClick();
                    setPickedIndex(idx);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-start gap-2.5 transition-colors ${
                    revealed ? 'cursor-default' : 'cursor-pointer'
                  } ${btnStyle}`}
                >
                  <span className="font-mono font-bold shrink-0">{OPTION_LETTERS[idx]}.</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {!revealed ? (
              <>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-400 text-[11px]">Confidence:</span>
                  <button
                    type="button"
                    onClick={() => setConfident(true)}
                    className={`px-2.5 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                      confident
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                        : 'bg-[#101825] border-slate-700 text-slate-400'
                    }`}
                  >
                    Confident
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfident(false)}
                    className={`px-2.5 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                      !confident
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#101825] border-slate-700 text-slate-400'
                    }`}
                  >
                    Unsure / Guess
                  </button>
                </div>
                <button
                  type="button"
                  disabled={pickedIndex === null}
                  onClick={handleConfirmAnswer}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Check Answer</span>
                </button>
              </>
            ) : (
              <div className="w-full space-y-2">
                <div
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    cardWasCorrect
                      ? 'bg-emerald-950/35 border-emerald-700/60 text-emerald-200'
                      : 'bg-rose-950/35 border-rose-700/60 text-rose-200'
                  }`}
                >
                  <div className="font-semibold flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      {cardWasCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400" />
                      )}
                      <span>
                        {cardWasCorrect
                          ? 'Correct — Promoted'
                          : confident
                            ? 'High-Confidence Miss (Hypercorrection -> Box 0)'
                            : 'Incorrect — Scheduled for Soon'}
                      </span>
                    </span>
                    {cardState && (
                      <span className="font-mono text-[11px]">Box {cardState.box}/5</span>
                    )}
                  </div>
                  <p className="text-slate-300 leading-relaxed">{activeCard.explanation}</p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextCard}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    {deckIndex + 1 < dueDeck.length ? 'Next Card →' : 'Finish Sprint'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
