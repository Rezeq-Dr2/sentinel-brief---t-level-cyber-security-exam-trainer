import { useEffect } from 'react';
import { Accessibility, Clock, Type, Volume2, X } from 'lucide-react';
import {
  AccessibilityPrefs,
  DEFAULT_A11Y_PREFS,
  ExtraTimePct,
  SurfaceTintOption,
  TextScaleOption,
} from '../game/accessibility';
import { soundFx } from '../game/sound';

interface AccessibilityDrawerProps {
  open: boolean;
  prefs: AccessibilityPrefs;
  onChange: (next: AccessibilityPrefs) => void;
  onClose: () => void;
}

export function AccessibilityDrawer({
  open,
  prefs,
  onChange,
  onClose,
}: AccessibilityDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-drawer-title"
      data-testid="a11y-modal"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#121B28] border border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Accessibility className="w-5 h-5 text-sky-400" />
            <div>
              <h2 id="a11y-drawer-title" className="font-display text-base font-bold text-slate-100">
                Accessibility &amp; Exam Access Arrangements
              </h2>
              <p className="text-[11px] text-slate-400">
                Saved locally for timed Year 1 quizzes &amp; Year 2 mocks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="Close accessibility settings"
            className="w-8 h-8 rounded-lg border border-slate-700 bg-[#0E1623] text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Extra Time */}
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Exam Extra Time Allowance</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([0, 25, 50] as ExtraTimePct[]).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onChange({ ...prefs, extraTimePct: pct });
                  }}
                  className={`py-2 rounded-lg border font-mono font-semibold cursor-pointer ${
                    prefs.extraTimePct === pct
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#0B111A] text-slate-300 border-slate-700'
                  }`}
                >
                  {pct === 0 ? 'Standard (0%)' : `+${pct}% Time`}
                </button>
              ))}
            </div>
          </div>

          {/* Text Scale */}
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-sky-400" />
              <span>Reading Text Size</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'normal', label: 'Standard' },
                  { id: 'large', label: 'Large (+12%)' },
                  { id: 'xlarge', label: 'Extra Large (+25%)' },
                ] as { id: TextScaleOption; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onChange({ ...prefs, textScale: opt.id });
                  }}
                  className={`py-2 px-2 rounded-lg border font-semibold cursor-pointer ${
                    prefs.textScale === opt.id
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0B111A] text-slate-300 border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Surface Contrast / Tint */}
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-200">Surface Contrast &amp; Visual Comfort</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'dark', label: 'Default Navy' },
                  { id: 'slate_warm', label: 'Warm Low-Glare' },
                  { id: 'high_contrast', label: 'High Contrast' },
                ] as { id: SurfaceTintOption; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onChange({ ...prefs, surfaceTint: t.id });
                  }}
                  className={`py-2 px-2 rounded-lg border font-semibold cursor-pointer ${
                    prefs.surfaceTint === t.id
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-[#0B111A] text-slate-300 border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B111A] border border-slate-800 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-100">Dyslexia-Friendly Spacing</div>
                <div className="text-[11px] text-slate-400">
                  Increases letter, word &amp; line spacing across prompts
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.dyslexiaSpacing}
                onChange={(e) => onChange({ ...prefs, dyslexiaSpacing: e.target.checked })}
                className="w-4 h-4 accent-sky-500"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B111A] border border-slate-800 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Show Read-Aloud Question Controls</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Adds text-to-speech button on Year 1 quiz items
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.readAloud}
                onChange={(e) => onChange({ ...prefs, readAloud: e.target.checked })}
                className="w-4 h-4 accent-emerald-500"
              />
            </label>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0E1623] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onChange(DEFAULT_A11Y_PREFS);
            }}
            className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
