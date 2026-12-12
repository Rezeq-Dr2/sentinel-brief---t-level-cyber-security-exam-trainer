import { CheckCircle2, Circle } from 'lucide-react';
import { WrittenEvaluationResult } from '../game/types';

interface ExaminerXRayBarProps {
  evaluation: WrittenEvaluationResult;
  wordCount: number;
}

export function ExaminerXRayBar({ evaluation, wordCount }: ExaminerXRayBarProps) {
  const bandLabel =
    evaluation.band === 3
      ? 'Band 3 · Distinction'
      : evaluation.band === 2
      ? 'Band 2 · Merit'
      : 'Band 1 · Pass';

  const bandColor =
    evaluation.band === 3
      ? 'text-emerald-300'
      : evaluation.band === 2
      ? 'text-sky-300'
      : 'text-amber-300';

  return (
    <div
      className="rounded-lg bg-[#0D1522] border border-slate-800 px-3 py-2.5 space-y-2"
      data-testid="examiner-xray-bar"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-slate-400">
          Examiner X-Ray · Live Rubric Check
        </span>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="text-slate-400">{wordCount} words</span>
          <span className={`font-semibold ${bandColor}`}>
            {wordCount === 0 ? 'Start writing...' : bandLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {evaluation.criteria.map((item) => (
          <div
            key={item.id}
            title={item.hint}
            className={`flex items-center gap-1.5 text-xs transition-colors ${
              item.met ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {item.met ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium whitespace-nowrap">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
