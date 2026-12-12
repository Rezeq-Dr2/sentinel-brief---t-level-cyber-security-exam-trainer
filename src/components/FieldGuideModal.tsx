import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { FIELD_GUIDE_SECTIONS } from '../game/referenceData';
import { soundFx } from '../game/sound';

interface FieldGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function FieldGuideModal({ open, onClose }: FieldGuideModalProps) {
  const [activeTabId, setActiveTabId] = useState<string>(FIELD_GUIDE_SECTIONS[0].id);

  if (!open) return null;

  const activeSection =
    FIELD_GUIDE_SECTIONS.find((s) => s.id === activeTabId) ?? FIELD_GUIDE_SECTIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-guide-title"
    >
      <div className="w-full max-w-3xl max-h-[86vh] bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-400" />
            <h2 id="field-guide-title" className="font-display text-lg font-semibold text-slate-100">
              T-Level Cyber Security · Exam Field Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Exam Field Guide"
            className="w-9 h-9 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div
          className="px-6 py-3 border-b border-slate-800 bg-[#0F1724] flex flex-wrap gap-2"
          role="tablist"
          aria-label="Reference Categories"
        >
          {FIELD_GUIDE_SECTIONS.map((sec) => {
            const active = sec.id === activeTabId;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTabId(sec.id);
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#152030] text-slate-300 hover:text-white'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              {activeSection.heading}
            </h3>
            <p className="mt-1 text-sm text-slate-300 leading-relaxed">{activeSection.intro}</p>
          </div>

          <div className="space-y-3">
            {activeSection.items.map((item) => (
              <div
                key={item.term}
                className="p-4 rounded-lg bg-[#0E1623] border border-slate-800 space-y-2"
              >
                <div className="font-display text-sm font-semibold text-amber-300">
                  {item.term}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{item.detail}</p>
                <div className="pt-2 border-t border-slate-800/80 text-xs text-emerald-300">
                  <strong className="font-semibold">Examiner Tip:</strong> {item.examTip}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#101824] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
          >
            Return to Assessment
          </button>
        </div>
      </div>
    </div>
  );
}
