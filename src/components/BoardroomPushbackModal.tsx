import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { BoardroomPushbackSubmission, ResponseFormat } from '../game/types';
import { BoardroomPushbackSpec } from '../game/enhancementsData';
import { evaluateWrittenPushback } from '../game/writtenEvaluator';
import { soundFx } from '../game/sound';
import { ExaminerXRayBar } from './ExaminerXRayBar';

interface BoardroomPushbackModalProps {
  spec: BoardroomPushbackSpec;
  responseFormat: ResponseFormat;
  onComplete: (submission: BoardroomPushbackSubmission) => void;
}

export function BoardroomPushbackModal({
  spec,
  responseFormat,
  onComplete,
}: BoardroomPushbackModalProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [writtenText, setWrittenText] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [result, setResult] = useState<BoardroomPushbackSubmission | null>(null);

  const wordCount = writtenText.trim() ? writtenText.trim().split(/\s+/).length : 0;
  const liveEval = evaluateWrittenPushback(writtenText, spec);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (result) return;

    if (responseFormat === 'written') {
      if (wordCount < 8) {
        setError(
          'Write at least 8 words defending your recommendation to the executive (aim to hit all 3 Examiner X-Ray checks).'
        );
        soundFx.playError();
        return;
      }
      const bonusPoints = liveEval.band === 3 ? 20 : liveEval.band === 2 ? 12 : 5;
      const sub: BoardroomPushbackSubmission = {
        scenarioId: spec.scenarioId,
        responseFormat: 'written',
        writtenResponse: writtenText.trim(),
        band: liveEval.band,
        bonusPoints,
        maxBonusPoints: 20,
        executiveReply: liveEval.summaryFeedback,
      };
      setResult(sub);
      if (liveEval.band === 3) soundFx.playSuccess();
      else soundFx.playPartial();
      return;
    }

    const picked = spec.options.find((o) => o.id === selectedOptionId);
    if (!picked) {
      setError('Select the strongest consultancy rebuttal before sending your reply.');
      soundFx.playError();
      return;
    }

    const bonusPoints = picked.band === 3 ? 20 : picked.band === 2 ? 12 : 5;
    const execReply =
      picked.band === 3
        ? `${spec.executiveName}: "Compelling, well-evidenced defence — budget approved. Continue your remediation rollout."`
        : picked.band === 2
        ? `${spec.executiveName}: "Fair points, though the Board will still want clearer UK compliance and cost proportionality in the final report."`
        : `${spec.executiveName}: "That won't hold up in a Board review — tie your defence to root cause, UK standards, and budget risk."`;

    const sub: BoardroomPushbackSubmission = {
      scenarioId: spec.scenarioId,
      responseFormat: 'guided',
      selectedOptionId: picked.id,
      band: picked.band,
      bonusPoints,
      maxBonusPoints: 20,
      executiveReply: `${execReply} (${picked.examinerNote})`,
    };
    setResult(sub);
    if (picked.band === 3) soundFx.playSuccess();
    else soundFx.playPartial();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 overflow-y-auto p-4 md:p-6 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pushback-title"
      data-testid="boardroom-pushback-modal"
    >
      <div className="w-full max-w-2xl bg-[#121B28] border border-amber-500/60 rounded-xl shadow-2xl overflow-hidden my-auto">
        {/* Urgent Incoming Executive Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#182233] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                Live Boardroom Pushback · Up to +20 Consultancy Bonus
              </div>
              <h2
                id="pushback-title"
                className="font-display text-lg font-semibold text-slate-100 truncate"
              >
                {spec.subject}
              </h2>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Executive Message */}
          <div className="p-4 rounded-lg bg-[#0B111A] border border-slate-700/80 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-100">{spec.executiveName}</span>
              <span className="font-mono text-[11px] text-slate-400">{spec.executiveRole}</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed italic">{spec.challengeMessage}</p>
          </div>

          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-100">{spec.promptQuestion}</div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {responseFormat === 'written'
                    ? 'Reply in 2–3 crisp sentences addressing the root cause, UK compliance/risk impact, and why the spend is proportionate.'
                    : 'Choose the sharpest Distinction-level rebuttal to protect your remediation budget.'}
                </p>
              </div>

              {responseFormat === 'written' ? (
                <div className="space-y-2.5">
                  <textarea
                    rows={4}
                    aria-label="Written executive rebuttal"
                    value={writtenText}
                    onChange={(e) => {
                      setWrittenText(e.target.value);
                      setError('');
                    }}
                    placeholder="Write your reply to the executive here..."
                    className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
                  />
                  <ExaminerXRayBar evaluation={liveEval} wordCount={wordCount} />
                </div>
              ) : (
                <div className="space-y-2">
                  {spec.options.map((opt, idx) => {
                    const isPicked = selectedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedOptionId(opt.id);
                          setError('');
                        }}
                        aria-pressed={isPicked}
                        className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-[#19283B] border-sky-400 ring-1 ring-sky-400/60'
                            : 'bg-[#0E1623] border-slate-700/80 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="font-mono text-xs font-semibold text-slate-400 mt-0.5 shrink-0">
                            Reply {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="text-xs text-slate-200 leading-relaxed">{opt.text}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send Reply to Board</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-lg border space-y-2 ${
                  result.band === 3
                    ? 'border-emerald-600/60 bg-emerald-950/25'
                    : result.band === 2
                    ? 'border-amber-600/60 bg-amber-950/25'
                    : 'border-rose-600/60 bg-rose-950/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {result.band === 3 ? (
                      <>
                        <ShieldCheck className="w-5 h-5 text-emerald-400" />
                        <span className="text-emerald-300">Board Approved · Band 3 Defence</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-amber-400" />
                        <span className="text-amber-300">
                          Executive Feedback · Band {result.band} Defence
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                    +{result.bonusPoints} / {result.maxBonusPoints} bonus
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{result.executiveReply}</p>
              </div>

              <div className="p-3.5 rounded-lg bg-[#0C1D19] border border-emerald-800/50 space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                  Distinction Consultancy Model Reply
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{spec.modelRebuttal}</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onComplete(result);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Return to Task 1c Remediation
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
