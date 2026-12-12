import { Home, Play, RotateCcw, Save } from 'lucide-react';
import { GameMode, Scenario } from '../game/types';
import { formatTimeRemaining } from '../game/scoring';

interface PauseModalProps {
  scenario: Scenario;
  mode: GameMode;
  livePoints: number;
  maxPoints: number;
  timeSeconds: number;
  onResume: () => void;
  onSaveAndExit?: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

export function PauseModal({
  scenario,
  mode,
  livePoints,
  maxPoints,
  timeSeconds,
  onResume,
  onSaveAndExit,
  onRestart,
  onExitToTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="w-full max-w-md bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl p-6 space-y-5">
        <div>
          <h2 id="pause-modal-title" className="font-display text-2xl font-bold text-slate-100">
            Assessment Paused
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {scenario.title} · {mode === 'mock' ? 'Timed Mock' : 'Study Mode'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-lg bg-[#0B111A] border border-slate-800">
            <div className="text-[11px] text-slate-400">Current Score</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {livePoints} / {maxPoints}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#0B111A] border border-slate-800">
            <div className="text-[11px] text-slate-400">
              {mode === 'mock' ? 'Time Left' : 'Time Elapsed'}
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-amber-400 tabular-nums">
              {formatTimeRemaining(timeSeconds)}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume Assessment</span>
          </button>

          {onSaveAndExit && (
            <button
              type="button"
              onClick={onSaveAndExit}
              data-testid="pause-save-exit-btn"
              className="w-full py-2.5 px-4 rounded-lg border border-emerald-500/60 bg-emerald-950/35 hover:border-emerald-400 text-emerald-200 hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4 text-emerald-400" />
              <span>Save Draft &amp; Return to Title</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Scenario</span>
          </button>

          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-800 bg-[#0E1623] hover:border-slate-600 text-slate-300 hover:text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Exit Without Saving</span>
          </button>
        </div>
      </div>
    </div>
  );
}
