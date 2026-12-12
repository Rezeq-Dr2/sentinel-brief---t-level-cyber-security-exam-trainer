import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { auth } from '../firebase';
import type { WrittenAiEvaluationResult } from '../../server/writtenAiGrader';
import { soundFx } from '../game/sound';

interface WrittenAiCoachPanelProps {
  taskPrompt: string;
  rubricChecklist: string[];
  candidateResponse: string;
}

/**
 * Study-mode AI Examiner check with mandatory self-mark calibration gate
 * (adapted from Syllatra mark flow: student judges their own band before AI reveal).
 */
export function WrittenAiCoachPanel({
  taskPrompt,
  rubricChecklist,
  candidateResponse,
}: WrittenAiCoachPanelProps) {
  const [selfBand, setSelfBand] = useState<1 | 2 | 3>(2);
  const [selfChecked, setSelfChecked] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [result, setResult] = useState<WrittenAiEvaluationResult | null>(null);

  const canCallApi = Boolean(auth.currentUser);

  const handleRequestAiMark = async () => {
    if (loading || !selfChecked) return;
    if (!auth.currentUser) {
      setError('Sign in with your Student ID or Tutor account to use AI Examiner coaching.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/written/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          taskPrompt,
          rubricChecklist,
          candidateResponse,
          selfAssessedBand: selfBand,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as WrittenAiEvaluationResult & {
        error?: string;
      };
      if (!res.ok || typeof json.band !== 'number') {
        throw new Error(json.error || `AI coaching failed (HTTP ${res.status}).`);
      }
      soundFx.playDeployControl();
      setResult(json);
    } catch (err) {
      soundFx.playError();
      setError(err instanceof Error ? err.message : 'Unable to evaluate draft right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#0D1624] border border-sky-700/40 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-sky-300 inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Study Mode · Self-Check &amp; AI Examiner Coaching</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400">My band estimate:</span>
          {([1, 2, 3] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                setSelfBand(b);
                setSelfChecked(true);
              }}
              className={`px-2 py-0.5 rounded font-mono text-[11px] border cursor-pointer ${
                selfChecked && selfBand === b
                  ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                  : 'bg-[#0B111A] text-slate-300 border-slate-700'
              }`}
            >
              Band {b}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {!selfChecked
            ? 'Step 1: Rate your own draft Band 1–3 before requesting AI examiner marking.'
            : !canCallApi
              ? 'Sign in with a Student ID or Tutor account to unlock AI examiner feedback.'
              : candidateResponse.trim().length < 20
                ? 'Write at least a few sentences above to request AI feedback.'
                : `Self-mark locked (Band ${selfBand}) — ready for semantic check.`}
        </span>
        <button
          type="button"
          disabled={!selfChecked || loading || candidateResponse.trim().length < 20}
          onClick={() => void handleRequestAiMark()}
          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{loading ? 'Checking Rubric...' : 'Check with AI Examiner'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-1.5 text-rose-300 bg-rose-950/35 border border-rose-700/60 rounded-lg p-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="p-3 rounded-lg bg-[#09121D] border border-emerald-700/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-emerald-300 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>AI Examiner Estimate: Band {result.band}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Your self-mark: Band {selfBand}
            </span>
          </div>
          {result.strengths.length > 0 && (
            <div className="text-emerald-200/90">
              <strong>Strengths:</strong> {result.strengths.join(' · ')}
            </div>
          )}
          {result.gaps.length > 0 && (
            <div className="text-amber-200/90">
              <strong>Gaps to close:</strong> {result.gaps.join(' · ')}
            </div>
          )}
          <div className="text-slate-300">
            <strong>Next step:</strong> {result.examinerAdvice}
          </div>
        </div>
      )}
    </div>
  );
}
