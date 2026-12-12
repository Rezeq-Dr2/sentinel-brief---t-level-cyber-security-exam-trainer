import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileSignature,
  FolderOpen,
  Save,
  X,
} from 'lucide-react';
import {
  ExtendedDeliverablesSubmission,
  GameMode,
  Scenario,
} from '../game/types';
import {
  buildExtendedDeliverablesSubmission,
  countWords,
  DELIVERABLE_SPECS,
  DeliverableSectionId,
  evaluateDeliverableSection,
} from '../game/examDeliverables';
import { soundFx } from '../game/sound';
import { ExaminerXRayBar } from './ExaminerXRayBar';
import { WrittenAiCoachPanel } from './WrittenAiCoachPanel';

export interface DeliverableDraftsState {
  executiveSummary: string;
  phasedRoadmap: string;
  testingAndDr: string;
}

interface ExtendedDeliverablesModalProps {
  scenario: Scenario;
  mode: GameMode;
  drafts: DeliverableDraftsState;
  onChangeDraft: (sectionId: DeliverableSectionId, value: string) => void;
  onSaveDraft: () => void;
  onOpenCaseFile: () => void;
  onSubmitDeliverables: (submission: ExtendedDeliverablesSubmission) => void;
  onClose: () => void;
}

const MIN_WORDS_TO_SUBMIT = 20;

export function ExtendedDeliverablesModal({
  scenario,
  mode,
  drafts,
  onChangeDraft,
  onSaveDraft,
  onOpenCaseFile,
  onSubmitDeliverables,
  onClose,
}: ExtendedDeliverablesModalProps) {
  const [activeId, setActiveId] = useState<DeliverableSectionId>('executiveSummary');
  const [showModelInStudy, setShowModelInStudy] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string>('');
  const [savedPing, setSavedPing] = useState<boolean>(false);

  const activeSpec =
    DELIVERABLE_SPECS.find((s) => s.id === activeId) ?? DELIVERABLE_SPECS[0];
  const activeText = drafts[activeSpec.id];
  const activeWordCount = countWords(activeText);
  const activeEval = evaluateDeliverableSection({
    sectionId: activeSpec.id,
    text: activeText,
    scenario,
  });

  const sectionStatuses = DELIVERABLE_SPECS.map((spec) => {
    const words = countWords(drafts[spec.id]);
    const ev = evaluateDeliverableSection({
      sectionId: spec.id,
      text: drafts[spec.id],
      scenario,
    });
    return {
      spec,
      words,
      band: ev.band,
      ready: words >= MIN_WORDS_TO_SUBMIT,
    };
  });

  const completedSections = sectionStatuses.filter((s) => s.ready).length;
  const totalWords = sectionStatuses.reduce((sum, s) => sum + s.words, 0);

  const handleSaveClick = () => {
    soundFx.playClick();
    onSaveDraft();
    setSavedPing(true);
    window.setTimeout(() => setSavedPing(false), 2000);
  };

  const handleFinalSubmit = () => {
    const shortSection = sectionStatuses.find((s) => !s.ready);
    if (shortSection) {
      setActiveId(shortSection.spec.id);
      setValidationError(
        `Complete "${shortSection.spec.title}" with at least ${MIN_WORDS_TO_SUBMIT} words before submitting (currently ${shortSection.words} words).`
      );
      soundFx.playError();
      return;
    }

    setValidationError('');
    soundFx.playSuccess();
    const submission = buildExtendedDeliverablesSubmission({
      scenario,
      drafts,
    });
    onSubmitDeliverables(submission);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Formal T-Level Written Exam Deliverables"
      data-testid="extended-deliverables-modal"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#101826] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#142032] flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-mono uppercase tracking-wider">
              <FileSignature className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Formal Written Exam Report · 90 Points (3 × 30 pts)</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-100">
              {scenario.companyName} — Board Remediation &amp; Resilience Report
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Complete all 3 formal T-Level written deliverables before launching the Red Team Attack Replay. Everything you write is exported into your final Tutor Dossier.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {scenario.casePack && scenario.casePack.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenCaseFile();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B111A] border border-slate-700 hover:border-sky-400 text-xs font-medium text-sky-300 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Case File</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B111A] border border-slate-700 hover:border-emerald-400 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{savedPing ? 'Draft Saved ✓' : 'Save Draft'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              aria-label="Return to Task 1c"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div
          className="px-6 py-3 border-b border-slate-800 bg-[#0D1522] grid grid-cols-1 md:grid-cols-3 gap-2.5"
          role="tablist"
          aria-label="Written report sections"
        >
          {sectionStatuses.map(({ spec, words, band, ready }, idx) => {
            const isSelected = spec.id === activeSpec.id;
            return (
              <button
                key={spec.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  soundFx.playClick();
                  setActiveId(spec.id);
                  setShowModelInStudy(false);
                  setValidationError('');
                }}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#18273B] border-amber-400 ring-1 ring-amber-400/50'
                    : ready
                    ? 'bg-[#11211E] border-emerald-800/70 hover:border-emerald-600'
                    : 'bg-[#121B28] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className={isSelected ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                    Part {idx + 1} of 3
                  </span>
                  <span
                    className={
                      ready
                        ? band === 3
                          ? 'text-emerald-300 font-semibold'
                          : 'text-sky-300 font-semibold'
                        : 'text-slate-400'
                    }
                  >
                    {ready ? `Band ${band} · ${words}w` : `${words}w / ${MIN_WORDS_TO_SUBMIT}w min`}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-100 line-clamp-1">
                  {spec.title.replace(/^Section \d+ · /, '')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Editor Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="rounded-xl bg-[#0D1522] border border-slate-800 p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                {activeSpec.title}
              </h3>
              <span className="font-mono text-[11px] text-amber-300">
                {activeSpec.subtitle} · Target {activeSpec.targetWords}+ words
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{activeSpec.prompt}</p>
          </div>

          <div className="space-y-2.5">
            <label
              htmlFor={`deliverable-${activeSpec.id}`}
              className="sr-only"
            >
              {activeSpec.title}
            </label>
            <textarea
              id={`deliverable-${activeSpec.id}`}
              rows={7}
              value={activeText}
              onChange={(e) => {
                onChangeDraft(activeSpec.id, e.target.value);
                setValidationError('');
              }}
              placeholder={activeSpec.placeholder}
              className="w-full rounded-xl bg-[#0B111A] border border-slate-700 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
            />

            <ExaminerXRayBar evaluation={activeEval} wordCount={activeWordCount} />
            {mode === 'study' && (
              <WrittenAiCoachPanel
                taskPrompt={`${activeSpec.title} (${scenario.companyName}): ${activeSpec.prompt}`}
                rubricChecklist={activeEval.criteria.map((c) => `${c.label}: ${c.hint}`)}
                candidateResponse={activeText}
              />
            )}
          </div>

          {mode === 'study' && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setShowModelInStudy((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {showModelInStudy
                    ? 'Hide Study Mode Band 3 Exemplar'
                    : 'View Study Mode Band 3 Exemplar (hidden in Timed Mock)'}
                </span>
              </button>
              {showModelInStudy && (
                <div className="mt-2 p-3.5 rounded-lg bg-[#0C1D19] border border-emerald-800/60 space-y-1">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                    Band 3 Distinction Exemplar — Use as structure guidance (write in your own words)
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activeSpec.modelAnswer}
                  </p>
                </div>
              )}
            </div>
          )}

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-[#0D1522] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <CheckCircle2
                className={`w-4 h-4 ${
                  completedSections === 3 ? 'text-emerald-400' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>{completedSections} / 3 sections ready</span>
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono text-slate-400">{totalWords} total words</span>
          </div>

          <button
            type="button"
            onClick={handleFinalSubmit}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <span>Submit Written Report &amp; Launch Red Team Replay</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
