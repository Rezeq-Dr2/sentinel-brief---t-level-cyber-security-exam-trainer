/**
 * Learner Accessibility & Exam Access Arrangements (extra time, text scaling,
 * dyslexia spacing, surface tint, and optional read-aloud speech synthesis).
 */

export type ExtraTimePct = 0 | 25 | 50;
export type TextScaleOption = 'normal' | 'large' | 'xlarge';
export type SurfaceTintOption = 'dark' | 'slate_warm' | 'high_contrast';

export interface AccessibilityPrefs {
  extraTimePct: ExtraTimePct;
  textScale: TextScaleOption;
  dyslexiaSpacing: boolean;
  surfaceTint: SurfaceTintOption;
  readAloud: boolean;
}

const STORAGE_KEY = 'sentinel_brief_a11y_prefs_v1';

export const DEFAULT_A11Y_PREFS: AccessibilityPrefs = {
  extraTimePct: 0,
  textScale: 'normal',
  dyslexiaSpacing: false,
  surfaceTint: 'dark',
  readAloud: false,
};

export function loadAccessibilityPrefs(): AccessibilityPrefs {
  try {
    if (typeof window === 'undefined') return DEFAULT_A11Y_PREFS;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y_PREFS;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return {
      extraTimePct:
        parsed.extraTimePct === 25 || parsed.extraTimePct === 50 ? parsed.extraTimePct : 0,
      textScale:
        parsed.textScale === 'large' || parsed.textScale === 'xlarge'
          ? parsed.textScale
          : 'normal',
      dyslexiaSpacing: Boolean(parsed.dyslexiaSpacing),
      surfaceTint:
        parsed.surfaceTint === 'slate_warm' || parsed.surfaceTint === 'high_contrast'
          ? parsed.surfaceTint
          : 'dark',
      readAloud: Boolean(parsed.readAloud),
    };
  } catch {
    return DEFAULT_A11Y_PREFS;
  }
}

export function saveAccessibilityPrefs(prefs: AccessibilityPrefs): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyAccessibilityPrefsToDocument(prefs: AccessibilityPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.textScale = prefs.textScale;
  root.dataset.dyslexia = prefs.dyslexiaSpacing ? 'true' : 'false';
  root.dataset.tint = prefs.surfaceTint;
}

export function applyExtraTimeSeconds(baseSeconds: number, extraTimePct: ExtraTimePct): number {
  if (baseSeconds <= 0) return 0;
  return Math.round(baseSeconds * (1 + extraTimePct / 100));
}

export function applyExtraTimeMinutes(baseMinutes: number, extraTimePct: ExtraTimePct): number {
  if (baseMinutes <= 0) return 0;
  return Math.round(baseMinutes * (1 + extraTimePct / 100));
}

export function speakAccessibilityText(text: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore browser speech synthesis failures
  }
}

export function stopAccessibilitySpeech(): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
