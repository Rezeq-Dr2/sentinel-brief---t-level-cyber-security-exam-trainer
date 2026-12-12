import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  FileSignature,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  buildTask2FinalReport,
  buildTask2PlainTextDossier,
  clearTask2Draft,
  createBlankPolicyClause,
  createInitialTask2Decisions,
  DefectSeverity,
  evaluateTask2,
  evaluateTask2PolicyRowChecklist,
  loadTask2Draft,
  PolicyDomain,
  saveTask2Draft,
  TASK2_POLICY_DOMAINS,
  TASK2_SPEC,
  Task2ActivityTab,
  Task2ArtifactDecision,
  Task2PolicyClause,
} from '../game/task2Engine';
import { FinalExamReport, GameMode } from '../game/types';
import { formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { buildPrintableTask2PackHtml } from '../game/task23Exports';

interface Task2MockViewProps {
  mode: GameMode;
  studentId?: string;
  timerLimitSeconds?: number;
  onExitToTitle: () => void;
  onSaveCloudDraft?: (elapsedSeconds: number, payload: Record<string, unknown>) => void;
  onClearCloudDraft?: () => void;
  onCompleteAttempt: (report: FinalExamReport, dossierText: string) => void;
  cloudSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  isStudentSignedIn: boolean;
}

export function Task2MockView({
  mode,
  studentId,
  timerLimitSeconds,
  onExitToTitle,
  onSaveCloudDraft,
  onClearCloudDraft,
  onCompleteAttempt,
  cloudSaveStatus,
  isStudentSignedIn,
}: Task2MockViewProps) {
  const initialDraft = useMemo(() => loadTask2Draft(), []);
  const [activeTab, setActiveTab] = useState<Task2ActivityTab>('brief');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(initialDraft?.elapsedSeconds ?? 0);
  const [decisions, setDecisions] = useState<Record<string, Task2ArtifactDecision>>(
    () => initialDraft?.decisions ?? createInitialTask2Decisions()
  );
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>(TASK2_SPEC.artifacts[0].id);
  const [selectedFixes, setSelectedFixes] = useState<Record<string, string>>(
    () => initialDraft?.selectedFixes ?? {}
  );
  const [verificationRun, setVerificationRun] = useState<boolean>(
    initialDraft?.verificationRun ?? false
  );
  const [clauses, setClauses] = useState<Task2PolicyClause[]>(
    () =>
      initialDraft?.clauses && initialDraft.clauses.length > 0
        ? initialDraft.clauses
        : [createBlankPolicyClause(1)]
  );
  const [toast, setToast] = useState<string | null>(null);
  const [showContextBanner, setShowContextBanner] = useState<boolean>(true);
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [autoSubmittedByTimer, setAutoSubmittedByTimer] = useState<boolean>(false);
  const submitLatestRef = useRef<() => void>(() => {});
  const autoSubmitFiredRef = useRef<boolean>(false);

  const effectiveTimerLimit = timerLimitSeconds ?? 3600;
  const displayedClockSeconds =
    mode === 'mock' ? Math.max(0, effectiveTimerLimit - elapsedSeconds) : elapsedSeconds;
  const isLowTime = mode === 'mock' && displayedClockSeconds <= 300;

  const evaluation = useMemo(
    () => evaluateTask2({ decisions, selectedFixes, clauses }),
    [decisions, selectedFixes, clauses]
  );

  const validDefectIds = useMemo(
    () => new Set(TASK2_SPEC.artifacts.filter((a) => a.isVulnerable).map((a) => a.id)),
    []
  );

  useEffect(() => {
    if (showSummary) return;
    const t = window.setInterval(() => {
      setElapsedSeconds((s) => {
        const next = s + 1;
        if (mode === 'mock' && next >= effectiveTimerLimit && !autoSubmitFiredRef.current) {
          autoSubmitFiredRef.current = true;
          window.clearInterval(t);
          window.setTimeout(() => {
            setAutoSubmittedByTimer(true);
            submitLatestRef.current();
          }, 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [showSummary, mode, effectiveTimerLimit]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const handleSaveDraft = () => {
    const draftPayload = {
      scenarioId: 'csdc-bristol-task2' as const,
      mode,
      elapsedSeconds,
      decisions,
      selectedFixes,
      verificationRun,
      clauses,
      updatedAtIso: new Date().toISOString(),
    };
    saveTask2Draft(draftPayload);
    onSaveCloudDraft?.(elapsedSeconds, draftPayload as unknown as Record<string, unknown>);
    soundFx.playClick();
    showToast(
      isStudentSignedIn
        ? 'Task 2 draft saved locally & synced to cloud.'
        : 'Task 2 draft saved locally.'
    );
  };

  const handleReset = () => {
    clearTask2Draft();
    onClearCloudDraft?.();
    autoSubmitFiredRef.current = false;
    setAutoSubmittedByTimer(false);
    setDecisions(createInitialTask2Decisions());
    setSelectedFixes({});
    setVerificationRun(false);
    setClauses([createBlankPolicyClause(1)]);
    setElapsedSeconds(0);
    setShowSummary(false);
    soundFx.playClick();
    showToast('Task 2 reset to clean starting state.');
  };

  const handleSubmit = () => {
    const report = buildTask2FinalReport(evaluation, mode, elapsedSeconds);
    const dossierText = buildTask2PlainTextDossier({
      decisions,
      selectedFixes,
      clauses,
      evaluation,
    });
    onCompleteAttempt(report, dossierText);
    soundFx.playGradeFanfare(evaluation.grade === 'Distinction' || evaluation.grade === 'Merit');
    setShowSummary(true);
  };
  submitLatestRef.current = handleSubmit;

  const handleDownloadDossier = () => {
    const text = buildTask2PlainTextDossier({
      decisions,
      selectedFixes,
      clauses,
      evaluation,
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Task2_CSDC_Bristol_Dossier_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    soundFx.playClick();
  };

  const handleDownloadPrintablePack = () => {
    const html = buildPrintableTask2PackHtml({
      studentId,
      decisions,
      selectedFixes,
      clauses,
      evaluation,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Task2_CSDC_Bristol_Submission_Pack_${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    soundFx.playClick();
  };

  const updateDecision = (artifactId: string, patch: Partial<Task2ArtifactDecision>) => {
    setDecisions((prev) => ({
      ...prev,
      [artifactId]: {
        ...(prev[artifactId] ?? {
          artifactId,
          verdict: '',
          citedLineIndex: null,
          severity: 'High',
          rationale: '',
        }),
        ...patch,
      },
    }));
  };

  const updateClause = (id: string, patch: Partial<Task2PolicyClause>) => {
    setClauses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const activeArtifact =
    TASK2_SPEC.artifacts.find((a) => a.id === selectedArtifactId) ?? TASK2_SPEC.artifacts[0];
  const activeDecision = decisions[activeArtifact.id];
  const activeArtifactEval = evaluation.activityA.perArtifact.find(
    (p) => p.artifactId === activeArtifact.id
  );

  return (
    <div
      className="min-h-screen w-full bg-[#0B111A] text-slate-100 flex flex-col"
      data-testid="task2-mock-view"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0D1521]/95 backdrop-blur px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onExitToTitle();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#121B28] hover:border-slate-500 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Title</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-slate-100 truncate">
                {TASK2_SPEC.shortTitle}
              </span>
              <span className="font-mono text-xs text-emerald-300 font-semibold whitespace-nowrap">
                45 Marks
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {mode === 'study' ? 'Study Mode · Live Coaching' : 'Timed Exam Mode'} · Modular
              Practice Mechanics
            </div>
          </div>
        </div>

        {/* Activity Tabs */}
        <nav
          aria-label="Task 2 Activities"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#090F17] border border-slate-800"
        >
          {(
            [
              { id: 'brief', label: 'Brief' },
              { id: 'activityA', label: 'Activity A', score: `${evaluation.activityA.marks}/15` },
              { id: 'activityB', label: 'Activity B', score: `${evaluation.activityB.marks}/15` },
              { id: 'activityC', label: 'Activity C', score: `${evaluation.activityC.marks}/9` },
            ] as { id: Task2ActivityTab; label: string; score?: string }[]
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`task2-tab-${t.id}`}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab(t.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <span>{t.label}</span>
                {mode === 'study' && t.score && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {t.score}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {mode === 'study' && (
            <span className="px-2.5 py-1.5 rounded-lg bg-[#121B28] border border-slate-800 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
              Est. <strong className="text-emerald-300">{evaluation.totalMarks}</strong>/45
            </span>
          )}
          <span
            data-testid="task2-clock"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs tabular-nums whitespace-nowrap ${
              isLowTime
                ? 'bg-amber-950/50 border-amber-400 text-amber-200 font-semibold'
                : 'bg-[#121B28] border-slate-800 text-slate-300'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'text-amber-300' : 'text-emerald-400'}`} />
            <span>{formatTimeRemaining(displayedClockSeconds)}</span>
          </span>
          {activeTab !== 'brief' && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setShowContextBanner((v) => !v);
              }}
              data-testid="task2-toggle-context-btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                showContextBanner
                  ? 'border-emerald-500/55 bg-emerald-950/35 text-emerald-200'
                  : 'border-slate-700 bg-[#121B28] text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>{showContextBanner ? 'Hide Context' : 'Exam Context'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#121B28] hover:border-emerald-400 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            data-testid="task2-submit-btn"
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Submit &amp; Grade</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#132234] border border-emerald-500/60 text-xs text-emerald-200 shadow-xl">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-6 py-5 space-y-5">
        {activeTab !== 'brief' && showContextBanner && (
          <section
            data-testid="task2-pinned-context"
            className="p-4 rounded-xl bg-[#0F1926] border border-emerald-500/35 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  Exam Brief Context · {TASK2_SPEC.shortTitle} (
                  {activeTab === 'activityA'
                    ? 'Activity A: 15 Marks · Triage 4 Defects & 2 Decoys'
                    : activeTab === 'activityB'
                      ? 'Activity B: 15 Marks · Apply Technical Fixes & Run Verification Rescan'
                      : 'Activity C: 9 Marks + 6 QoC · Enforceable InfoSec Policy Clauses'}
                  )
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowContextBanner(false)}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                Collapse
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {TASK2_SPEC.briefParagraphs[0]}
            </p>
            {TASK2_SPEC.briefParagraphs[1] && (
              <p className="text-xs text-slate-400 leading-relaxed">
                {TASK2_SPEC.briefParagraphs[1]}
              </p>
            )}
          </section>
        )}

        {/* TAB 1: BRIEF */}
        {activeTab === 'brief' && (
          <div className="space-y-5">
            <div className="p-6 rounded-xl bg-[#111A27] border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <h1 className="font-display text-2xl font-bold text-slate-50">
                    {TASK2_SPEC.title}
                  </h1>
                  <p className="text-xs text-emerald-300 font-medium">{TASK2_SPEC.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0D1521] hover:border-slate-500 text-xs text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Attempt</span>
                </button>
              </div>

              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed max-w-4xl">
                {TASK2_SPEC.briefParagraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
                <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                  <div className="font-mono text-xs text-amber-300 font-semibold">
                    Activity A · 15 Marks
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-1">
                    Vulnerability &amp; Defect Triage
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Audit 6 live artifacts (4 defects + 2 compliant decoys), cite smoking-gun lines,
                    and set severity.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                  <div className="font-mono text-xs text-sky-300 font-semibold">
                    Activity B · 15 Marks
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-1">
                    Technical Remediation Lab
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Deploy safe configuration patches for TLS, AD IAM, Kiosk GPO &amp; SQL Backups
                    and run Verification Scans.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                  <div className="font-mono text-xs text-emerald-300 font-semibold">
                    Activity C · 9 Marks
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-1">
                    Information Security Policy
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Draft enforceable policy clauses with linked defect IDs, enforcement steps, and
                    review cycles.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                  <div className="font-mono text-xs text-purple-300 font-semibold">
                    QoC · 6 Marks
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-1">
                    Quality of Communication
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Accurate cyber terminology, client-ready clarity, and end-to-end defect
                    traceability.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playPhaseAdvance();
                    setActiveTab('activityA');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  <span>Begin Activity A · Defect Triage</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ACTIVITY A — VULNERABILITY & DEFECT TRIAGE */}
        {activeTab === 'activityA' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <FileSearch className="w-4 h-4 text-amber-400" />
                  <span>Activity A · Vulnerability &amp; Defect Triage (15 Marks)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Inspect each system artifact below. Click the exact smoking-gun line on vulnerable
                  systems, mark Compliant on hardened decoys, and justify your verdict.
                </p>
              </div>
              {mode === 'study' && (
                <div className="font-mono text-xs text-slate-300 tabular-nums">
                  Verdicts:{' '}
                  <strong className="text-emerald-300">
                    {evaluation.activityA.exactVerdicts}/{evaluation.activityA.totalArtifacts}
                  </strong>{' '}
                  · Evidence Cited:{' '}
                  <strong className="text-amber-300">
                    {evaluation.activityA.evidenceCitedCount}/{evaluation.activityA.defectCount}
                  </strong>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Artifact Selector List */}
              <div className="lg:col-span-4 space-y-2">
                {TASK2_SPEC.artifacts.map((art) => {
                  const dec = decisions[art.id];
                  const active = art.id === activeArtifact.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      data-testid={`task2-artifact-${art.id}`}
                      onClick={() => {
                        soundFx.playScanSelect();
                        setSelectedArtifactId(art.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#162336] border-emerald-400'
                          : 'bg-[#101824] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-sky-300">{art.code}</span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            dec?.verdict === 'defect'
                              ? 'text-rose-300'
                              : dec?.verdict === 'compliant'
                              ? 'text-emerald-300'
                              : 'text-slate-500'
                          }`}
                        >
                          {dec?.verdict === 'defect'
                            ? `Defect · ${dec.severity}`
                            : dec?.verdict === 'compliant'
                            ? 'Compliant'
                            : 'Untriaged'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-100 mt-1">
                        {art.systemName}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{art.role}</div>
                    </button>
                  );
                })}
              </div>

              {/* Active Artifact Inspector & Decision Form */}
              <div className="lg:col-span-8 p-5 rounded-xl bg-[#111A27] border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <div className="font-mono text-xs text-sky-300">
                      {activeArtifact.code} · {activeArtifact.role}
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-100">
                      {activeArtifact.systemName}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    Click any line to cite smoking-gun evidence
                  </span>
                </div>

                {/* Clickable Code / Log Artifact */}
                <div className="rounded-lg bg-[#090F17] border border-slate-800 overflow-hidden font-mono text-xs">
                  {activeArtifact.lines.map((line, idx) => {
                    const isCited = activeDecision?.citedLineIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`task2-line-${activeArtifact.id}-${idx}`}
                        onClick={() => {
                          soundFx.playClick();
                          updateDecision(activeArtifact.id, {
                            citedLineIndex: isCited ? null : idx,
                          });
                        }}
                        className={`w-full text-left px-3 py-1.5 flex items-start gap-3 transition-colors cursor-pointer border-b border-slate-900/70 last:border-b-0 ${
                          isCited
                            ? 'bg-amber-500/20 text-amber-100'
                            : 'hover:bg-slate-800/60 text-slate-200'
                        }`}
                      >
                        <span className="w-5 shrink-0 text-right text-slate-500 select-none tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="flex-1 whitespace-pre-wrap break-all">{line}</span>
                        {isCited && (
                          <span className="shrink-0 text-[10px] font-semibold text-amber-300">
                            CITED
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Verdict & Severity Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-300">
                      1. Audit Verdict
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid={`task2-verdict-defect-${activeArtifact.id}`}
                        onClick={() => {
                          soundFx.playClick();
                          updateDecision(activeArtifact.id, { verdict: 'defect' });
                        }}
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          activeDecision?.verdict === 'defect'
                            ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                            : 'bg-[#0D1521] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Security Defect
                      </button>
                      <button
                        type="button"
                        data-testid={`task2-verdict-compliant-${activeArtifact.id}`}
                        onClick={() => {
                          soundFx.playClick();
                          updateDecision(activeArtifact.id, {
                            verdict: 'compliant',
                            citedLineIndex: null,
                          });
                        }}
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          activeDecision?.verdict === 'compliant'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-[#0D1521] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Compliant / Secure
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="task2-severity-select"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      2. Severity Rating (if Defect)
                    </label>
                    <select
                      id="task2-severity-select"
                      disabled={activeDecision?.verdict === 'compliant'}
                      value={activeDecision?.severity ?? 'High'}
                      onChange={(e) =>
                        updateDecision(activeArtifact.id, {
                          severity: e.target.value as DefectSeverity,
                        })
                      }
                      className="w-full rounded-lg bg-[#0D1521] border border-slate-700 px-3 py-2 text-xs text-slate-100 disabled:opacity-45"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>

                {/* Rationale */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="task2-rationale"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    3. Technical Triage Rationale &amp; Impact
                  </label>
                  <textarea
                    id="task2-rationale"
                    rows={3}
                    value={activeDecision?.rationale ?? ''}
                    onChange={(e) =>
                      updateDecision(activeArtifact.id, { rationale: e.target.value })
                    }
                    placeholder="Explain why this artifact is vulnerable (or compliant), referencing CIA impact and UK GDPR / PCI-DSS / NCSC standards..."
                    className="w-full rounded-lg bg-[#0D1521] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                {/* Study Mode Live Coaching Feedback */}
                {mode === 'study' && activeArtifactEval && activeDecision?.verdict && (
                  <div
                    className={`p-3 rounded-lg border text-xs ${
                      activeArtifactEval.correctVerdict &&
                      (!activeArtifact.isVulnerable || activeArtifactEval.citedValidLine)
                        ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                        : 'bg-amber-950/25 border-amber-700/50 text-amber-200'
                    }`}
                  >
                    <strong>Study Coach:</strong> {activeArtifactEval.feedback}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  setActiveTab('activityB');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity B · Technical Remediation Lab</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: ACTIVITY B — TECHNICAL REMEDIATION & VERIFICATION */}
        {activeTab === 'activityB' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-sky-400" />
                  <span>Activity B · Technical Remediation &amp; Verification Lab (15 Marks)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select the safe, standards-aligned fix for each CSDC defect and run the live
                  Verification Scan to confirm zero regressions.
                </p>
              </div>
              <button
                type="button"
                data-testid="task2-run-scan-btn"
                onClick={() => {
                  setVerificationRun(true);
                  soundFx.playScanSelect();
                  showToast(
                    `Verification Scan complete: ${evaluation.activityB.verifiedCount}/${evaluation.activityB.totalTasks} checks passing.`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run Verification Scan</span>
              </button>
            </div>

            <div className="space-y-4">
              {TASK2_SPEC.remediationTasks.map((task) => {
                const chosenId = selectedFixes[task.id] ?? '';
                const taskEval = evaluation.activityB.perTask.find((p) => p.taskId === task.id);
                return (
                  <div
                    key={task.id}
                    className="p-5 rounded-xl bg-[#111A27] border border-slate-800 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-sky-300 font-semibold">
                          {task.systemName}
                        </span>
                        <h3 className="font-display text-sm font-bold text-slate-100 mt-0.5">
                          {task.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{task.brief}</p>
                      </div>
                      {verificationRun && taskEval && (
                        <span
                          className={`font-mono text-xs font-semibold whitespace-nowrap ${
                            taskEval.passed ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {taskEval.passed ? '✓ VERIFIED' : '✕ FAILED CHECK'}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                      {task.options.map((opt) => {
                        const selected = chosenId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`task2-fix-${opt.id}`}
                            onClick={() => {
                              soundFx.playClick();
                              setSelectedFixes((prev) => ({ ...prev, [task.id]: opt.id }));
                            }}
                            className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                              selected
                                ? 'bg-[#162538] border-sky-400'
                                : 'bg-[#0C131E] border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-100">{opt.label}</div>
                            <pre className="p-2 rounded bg-[#080D15] border border-slate-800/80 text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
                              {opt.commandPreview}
                            </pre>
                          </button>
                        );
                      })}
                    </div>

                    {(verificationRun || mode === 'study') && chosenId && taskEval && (
                      <div
                        className={`p-3 rounded-lg border text-xs ${
                          taskEval.passed
                            ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                            : 'bg-rose-950/25 border-rose-700/50 text-rose-200'
                        }`}
                      >
                        <strong>{task.verificationCheckLabel}:</strong> {taskEval.feedback}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  setActiveTab('activityC');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity C · Security Policy Builder</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: ACTIVITY C — INFORMATION SECURITY POLICY */}
        {activeTab === 'activityC' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <FileSignature className="w-4 h-4 text-emerald-400" />
                  <span>Activity C · Information Security Policy Clauses (9 Marks + 6 QoC)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Draft enforceable CSDC policy clauses linked to your Activity A defects (D1–D4)
                  with clear enforcement mechanisms and review schedules.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {mode === 'study' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setClauses(TASK2_SPEC.exampleClauses);
                      showToast('Loaded 2 Band-3 example policy clauses.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/25 hover:border-amber-400 text-amber-200 text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Load 2 Band-3 Examples</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setClauses((prev) => [...prev, createBlankPolicyClause(prev.length + 1)]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Policy Clause</span>
                </button>
              </div>
            </div>

            {mode === 'study' && (
              <div className="p-3.5 rounded-xl bg-[#0F1826] border border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-slate-300">
                  <span className="text-emerald-300 font-semibold">
                    Activity C: {evaluation.activityC.marks}/9 (Band {evaluation.activityC.band})
                  </span>
                  <span>
                    Domains: <strong>{evaluation.activityC.domainsCovered.length}/5</strong>
                  </span>
                  <span>
                    Linked to Defects: <strong>{evaluation.activityC.linkedCount}</strong>
                  </span>
                  <span className="text-purple-300">
                    QoC: <strong>{evaluation.qoc.marks}/6</strong>
                  </span>
                </div>
                <p className="text-slate-400">
                  <strong className="text-purple-300">QoC Coach:</strong> {evaluation.qoc.feedback}
                </p>
              </div>
            )}

            <div className="space-y-4">
              {clauses.map((clause, idx) => {
                const coach = evaluateTask2PolicyRowChecklist(clause, validDefectIds);
                return (
                  <div
                    key={clause.id}
                    className="p-4 rounded-xl bg-[#111A27] border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-emerald-300">
                          Clause P{idx + 1}
                        </span>
                        <select
                          aria-label={`Policy P${idx + 1} domain`}
                          value={clause.domain}
                          onChange={(e) =>
                            updateClause(clause.id, { domain: e.target.value as PolicyDomain })
                          }
                          className="rounded-md bg-[#0C131E] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
                        >
                          {TASK2_POLICY_DOMAINS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Policy P${idx + 1} linked defect`}
                          value={clause.linkedArtifactId}
                          onChange={(e) =>
                            updateClause(clause.id, { linkedArtifactId: e.target.value })
                          }
                          className="rounded-md bg-[#0C131E] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
                        >
                          <option value="">Link to Activity A Defect...</option>
                          {TASK2_SPEC.artifacts
                            .filter((a) => a.isVulnerable)
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.code} · {a.systemName}
                              </option>
                            ))}
                        </select>
                      </div>
                      {clauses.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setClauses((prev) => prev.filter((c) => c.id !== clause.id))
                          }
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          1. Policy Clause Title
                        </span>
                        <input
                          type="text"
                          value={clause.title}
                          onChange={(e) => updateClause(clause.id, { title: e.target.value })}
                          placeholder="e.g. Mandatory MFA & Leaver Account Revocation"
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          4. Audit &amp; Review Cycle
                        </span>
                        <input
                          type="text"
                          value={clause.reviewCycle}
                          onChange={(e) => updateClause(clause.id, { reviewCycle: e.target.value })}
                          placeholder="e.g. Quarterly access review & annual board sign-off"
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          2. Mandatory Policy Rule
                        </span>
                        <textarea
                          rows={3}
                          value={clause.policyRule}
                          onChange={(e) => updateClause(clause.id, { policyRule: e.target.value })}
                          placeholder="State the clear, mandatory rule referencing standards (TLS 1.3, MFA, AES-256, UK GDPR, PCI-DSS)..."
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          3. Technical / Procedural Enforcement
                        </span>
                        <textarea
                          rows={3}
                          value={clause.enforcement}
                          onChange={(e) => updateClause(clause.id, { enforcement: e.target.value })}
                          placeholder="Explain how IT Security or managers enforce and verify compliance..."
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        />
                      </label>
                    </div>

                    {mode === 'study' && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono">
                          {coach.checks.map((ck) => (
                            <span
                              key={ck.id}
                              className={`px-2 py-0.5 rounded border ${
                                ck.met
                                  ? 'bg-emerald-950/35 border-emerald-700/50 text-emerald-300'
                                  : 'bg-[#0C131E] border-slate-800 text-slate-400'
                              }`}
                            >
                              {ck.met ? '✓' : '○'} {ck.label}
                            </span>
                          ))}
                        </div>
                        <span
                          className={
                            coach.readyForBand3 ? 'text-emerald-300 font-medium' : 'text-slate-400'
                          }
                        >
                          {coach.nextTip}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Submit Task 2 &amp; View Grade</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Final Graded Summary Modal */}
      {showSummary && (
        <div
          className="fixed inset-0 z-50 bg-[#04070E]/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="task2-summary-modal"
        >
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#111A27] border border-emerald-500/60 rounded-xl p-6 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="font-mono text-xs text-emerald-300 uppercase">
                  Task 2 Assessment Complete
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-50 mt-0.5">
                  {evaluation.grade} · {evaluation.totalMarks} / 45 ({evaluation.percent}%)
                </h2>
              </div>
              {isStudentSignedIn && (
                <span className="font-mono text-xs text-sky-300">
                  {cloudSaveStatus === 'saved'
                    ? '✓ Synced to Tutor Console'
                    : cloudSaveStatus === 'saving'
                    ? 'Syncing to Cloud...'
                    : cloudSaveStatus === 'error'
                    ? 'Cloud sync failed (saved locally)'
                    : ''}
                </span>
              )}
            </div>

            {autoSubmittedByTimer && (
              <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/50 text-xs text-amber-200 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Exam countdown reached 00:00 — your Task 2 attempt was automatically graded.</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800">
                <div className="text-slate-400">Activity A</div>
                <div className="text-base font-bold text-amber-300 mt-0.5">
                  {evaluation.activityA.marks}/15
                </div>
                <div className="text-slate-400">Band {evaluation.activityA.band}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800">
                <div className="text-slate-400">Activity B</div>
                <div className="text-base font-bold text-sky-300 mt-0.5">
                  {evaluation.activityB.marks}/15
                </div>
                <div className="text-slate-400">Band {evaluation.activityB.band}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800">
                <div className="text-slate-400">Activity C</div>
                <div className="text-base font-bold text-emerald-300 mt-0.5">
                  {evaluation.activityC.marks}/9
                </div>
                <div className="text-slate-400">Band {evaluation.activityC.band}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800">
                <div className="text-slate-400">QoC</div>
                <div className="text-base font-bold text-purple-300 mt-0.5">
                  {evaluation.qoc.marks}/6
                </div>
                <div className="text-slate-400">{evaluation.qoc.matchedTerms.length} terms</div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              {[
                ...evaluation.activityA.strengths,
                ...evaluation.activityB.strengths,
                ...evaluation.activityC.strengths,
              ].map((s, i) => (
                <div key={i} className="flex items-start gap-2 text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{s}</span>
                </div>
              ))}
              {[
                ...evaluation.activityA.improvements,
                ...evaluation.activityB.improvements,
                ...evaluation.activityC.improvements,
              ].map((imp, i) => (
                <div key={i} className="flex items-start gap-2 text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{imp}</span>
                </div>
              ))}
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800 text-slate-300">
                <strong className="text-purple-300">Quality of Communication:</strong>{' '}
                {evaluation.qoc.feedback}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="task2-download-pdf-btn"
                  onClick={handleDownloadPrintablePack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/60 bg-emerald-950/35 hover:border-emerald-400 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF Pack</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDossier}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-500/60 bg-sky-950/35 hover:border-sky-400 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Dossier (.txt)</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSummary(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Continue Editing
                </button>
                <button
                  type="button"
                  onClick={onExitToTitle}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Return to Title</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
