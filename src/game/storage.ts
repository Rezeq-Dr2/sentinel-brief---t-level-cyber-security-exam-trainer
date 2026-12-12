import { FinalExamReport, SavedExamDraft, SavedScenarioProgress } from './types';

const STORAGE_KEY = 'sentinel_brief_tlevel_progress_v1';
const DRAFTS_STORAGE_KEY = 'sentinel_brief_tlevel_drafts_v1';

export function loadSavedProgress(): Record<string, SavedScenarioProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as Record<string, SavedScenarioProgress>;
  } catch {
    return {};
  }
}

export function saveScenarioResult(report: FinalExamReport): Record<string, SavedScenarioProgress> {
  const existing = loadSavedProgress();
  const prev = existing[report.scenarioId];

  const isNewBest = !prev || report.overallPercent >= prev.bestPercent;
  const updated: Record<string, SavedScenarioProgress> = {
    ...existing,
    [report.scenarioId]: {
      bestPercent: isNewBest ? report.overallPercent : prev.bestPercent,
      bestGrade: isNewBest ? report.grade : prev.bestGrade,
      attempts: (prev?.attempts ?? 0) + 1,
      lastPlayedIso: new Date().toISOString(),
    },
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

export function loadLocalDrafts(): Record<string, SavedExamDraft> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as Record<string, SavedExamDraft>;
  } catch {
    return {};
  }
}

export function saveLocalDraft(draft: SavedExamDraft): Record<string, SavedExamDraft> {
  const existing = loadLocalDrafts();
  const updated: Record<string, SavedExamDraft> = {
    ...existing,
    [draft.scenarioId]: draft,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

export function deleteLocalDraft(scenarioId: string): Record<string, SavedExamDraft> {
  const existing = loadLocalDrafts();
  if (!(scenarioId in existing)) return existing;
  const updated = { ...existing };
  delete updated[scenarioId];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}
