import { useState } from 'react';
import { ChevronDown, ChevronUp, Compass } from 'lucide-react';
import { TaskGuidanceSpec } from '../game/taskGuidance';

interface TaskInstructionBannerProps {
  guidance: TaskGuidanceSpec;
}

export function TaskInstructionBanner({ guidance }: TaskInstructionBannerProps) {
  const [expanded, setExpanded] = useState<boolean>(true);

  return (
    <section
      aria-label={guidance.heading}
      data-testid="task-instruction-banner"
      className="bg-[#101A28] border border-slate-700/80 rounded-xl overflow-hidden shrink-0"
    >
      <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[#132032] border-b border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xs sm:text-sm font-semibold text-slate-100 tracking-wide">
            {guidance.heading}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <span>{expanded ? 'Hide steps' : 'Show steps'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <ol className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800/90">
          {guidance.steps.map((step) => (
            <li key={step.stepNumber} className="px-4 py-2.5 flex items-start gap-2.5">
              <span className="font-mono text-xs font-bold text-amber-400 tabular-nums mt-0.5 shrink-0">
                0{step.stepNumber}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 leading-snug">
                  {step.title}
                </div>
                <p className="text-xs text-slate-300 leading-snug mt-0.5">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
