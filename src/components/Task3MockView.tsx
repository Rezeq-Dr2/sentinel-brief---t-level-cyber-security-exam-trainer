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
  FileSignature,
  HardDrive,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  BACKUP_TIERS,
  BackupTier,
  buildTask3FinalReport,
  buildTask3PlainTextDossier,
  clearTask3Draft,
  createInitialTask3DrPlans,
  createInitialTask3EvaluationSections,
  createInitialTask3IncidentResponses,
  evaluateTask3,
  evaluateTask3EvalSectionChecklist,
  IcoDecision,
  INCIDENT_PHASES,
  IncidentPhase,
  loadTask3Draft,
  RPO_OPTIONS,
  RpoOption,
  RTO_OPTIONS,
  RtoOption,
  saveTask3Draft,
  TASK3_SPEC,
  Task3ActivityTab,
  Task3DrAssetPlan,
  Task3EvaluationSections,
  Task3IncidentResponse,
} from '../game/task3Engine';
import { FinalExamReport, GameMode } from '../game/types';
import { formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { buildPrintableTask3PackHtml } from '../game/task23Exports';

interface Task3MockViewProps {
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

export function Task3MockView({
  mode,
  studentId,
  timerLimitSeconds,
  onExitToTitle,
  onSaveCloudDraft,
  onClearCloudDraft,
  onCompleteAttempt,
  cloudSaveStatus,
  isStudentSignedIn,
}: Task3MockViewProps) {
  const initialDraft = useMemo(() => loadTask3Draft(), []);
  const [activeTab, setActiveTab] = useState<Task3ActivityTab>('brief');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(initialDraft?.elapsedSeconds ?? 0);
  const [incidentResponses, setIncidentResponses] = useState<Record<string, Task3IncidentResponse>>(
    () => initialDraft?.incidentResponses ?? createInitialTask3IncidentResponses()
  );
  const [icoDecision, setIcoDecision] = useState<IcoDecision>(initialDraft?.icoDecision ?? '');
  const [icoJustification, setIcoJustification] = useState<string>(
    initialDraft?.icoJustification ?? ''
  );
  const [drPlans, setDrPlans] = useState<Record<string, Task3DrAssetPlan>>(
    () => initialDraft?.drPlans ?? createInitialTask3DrPlans()
  );
  const [evaluationSections, setEvaluationSections] = useState<Task3EvaluationSections>(
    () => initialDraft?.evaluationSections ?? createInitialTask3EvaluationSections()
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
    () =>
      evaluateTask3({
        incidentResponses,
        icoDecision,
        icoJustification,
        drPlans,
        evaluationSections,
      }),
    [incidentResponses, icoDecision, icoJustification, drPlans, evaluationSections]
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
      scenarioId: 'csdc-bristol-task3' as const,
      mode,
      elapsedSeconds,
      incidentResponses,
      icoDecision,
      icoJustification,
      drPlans,
      evaluationSections,
      updatedAtIso: new Date().toISOString(),
    };
    saveTask3Draft(draftPayload);
    onSaveCloudDraft?.(elapsedSeconds, draftPayload as unknown as Record<string, unknown>);
    soundFx.playClick();
    showToast(
      isStudentSignedIn
        ? 'Task 3 draft saved locally & synced to cloud.'
        : 'Task 3 draft saved locally.'
    );
  };

  const handleReset = () => {
    clearTask3Draft();
    onClearCloudDraft?.();
    autoSubmitFiredRef.current = false;
    setAutoSubmittedByTimer(false);
    setIncidentResponses(createInitialTask3IncidentResponses());
    setIcoDecision('');
    setIcoJustification('');
    setDrPlans(createInitialTask3DrPlans());
    setEvaluationSections(createInitialTask3EvaluationSections());
    setElapsedSeconds(0);
    setShowSummary(false);
    soundFx.playClick();
    showToast('Task 3 reset to clean starting state.');
  };

  const handleSubmit = () => {
    const report = buildTask3FinalReport(evaluation, mode, elapsedSeconds);
    const dossierText = buildTask3PlainTextDossier({
      incidentResponses,
      icoDecision,
      icoJustification,
      drPlans,
      evaluationSections,
      evaluation,
    });
    onCompleteAttempt(report, dossierText);
    soundFx.playGradeFanfare(evaluation.grade === 'Distinction' || evaluation.grade === 'Merit');
    setShowSummary(true);
  };
  submitLatestRef.current = handleSubmit;

  const handleDownloadDossier = () => {
    const text = buildTask3PlainTextDossier({
      incidentResponses,
      icoDecision,
      icoJustification,
      drPlans,
      evaluationSections,
      evaluation,
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Task3_CSDC_Bristol_Dossier_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    soundFx.playClick();
  };

  const handleDownloadPrintablePack = () => {
    const html = buildPrintableTask3PackHtml({
      studentId,
      incidentResponses,
      icoDecision,
      icoJustification,
      drPlans,
      evaluationSections,
      evaluation,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Task3_CSDC_Bristol_Submission_Pack_${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    soundFx.playClick();
  };

  const updateIncident = (stageId: string, patch: Partial<Task3IncidentResponse>) => {
    setIncidentResponses((prev) => ({
      ...prev,
      [stageId]: {
        ...(prev[stageId] ?? { stageId, selectedPhase: '', selectedActionId: '', rationale: '' }),
        ...patch,
      },
    }));
  };

  const updateDr = (assetId: string, patch: Partial<Task3DrAssetPlan>) => {
    setDrPlans((prev) => ({
      ...prev,
      [assetId]: {
        ...(prev[assetId] ?? {
          assetId,
          rto: '24 hours',
          rpo: '24 hours',
          backupTier: 'Encrypted Daily Cloud + Local NAS',
          recoverySteps: '',
          verificationTest: '',
        }),
        ...patch,
      },
    }));
  };

  return (
    <div
      className="min-h-screen w-full bg-[#0B111A] text-slate-100 flex flex-col"
      data-testid="task3-mock-view"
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
                {TASK3_SPEC.shortTitle}
              </span>
              <span className="font-mono text-xs text-amber-300 font-semibold whitespace-nowrap">
                45 Marks
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {mode === 'study' ? 'Study Mode · Live Coaching' : 'Timed Exam Mode'} · Modular
              Practice Mechanics
            </div>
          </div>
        </div>

        <nav
          aria-label="Task 3 Activities"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#090F17] border border-slate-800"
        >
          {(
            [
              { id: 'brief', label: 'Brief' },
              { id: 'activityA', label: 'Activity A', score: `${evaluation.activityA.marks}/15` },
              { id: 'activityB', label: 'Activity B', score: `${evaluation.activityB.marks}/15` },
              { id: 'activityC', label: 'Activity C', score: `${evaluation.activityC.marks}/9` },
            ] as { id: Task3ActivityTab; label: string; score?: string }[]
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`task3-tab-${t.id}`}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab(t.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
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

        <div className="flex items-center gap-2">
          {mode === 'study' && (
            <span className="px-2.5 py-1.5 rounded-lg bg-[#121B28] border border-slate-800 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
              Est. <strong className="text-amber-300">{evaluation.totalMarks}</strong>/45
            </span>
          )}
          <span
            data-testid="task3-clock"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs tabular-nums whitespace-nowrap ${
              isLowTime
                ? 'bg-amber-950/50 border-amber-400 text-amber-200 font-semibold'
                : 'bg-[#121B28] border-slate-800 text-slate-300'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'text-amber-300' : 'text-amber-400'}`} />
            <span>{formatTimeRemaining(displayedClockSeconds)}</span>
          </span>
          {activeTab !== 'brief' && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setShowContextBanner((v) => !v);
              }}
              data-testid="task3-toggle-context-btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                showContextBanner
                  ? 'border-amber-500/55 bg-amber-950/35 text-amber-200'
                  : 'border-slate-700 bg-[#121B28] text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>{showContextBanner ? 'Hide Context' : 'Exam Context'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#121B28] hover:border-amber-400 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            data-testid="task3-submit-btn"
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Submit &amp; Grade</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#132234] border border-amber-500/60 text-xs text-amber-200 shadow-xl">
          {toast}
        </div>
      )}

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-6 py-5 space-y-5">
        {activeTab !== 'brief' && showContextBanner && (
          <section
            data-testid="task3-pinned-context"
            className="p-4 rounded-xl bg-[#141925] border border-amber-500/35 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  Exam Brief Context · {TASK3_SPEC.shortTitle} (
                  {activeTab === 'activityA'
                    ? 'Activity A: 15 Marks · 4-Stage Ransomware Triage & UK GDPR 72h ICO Decision'
                    : activeTab === 'activityB'
                      ? 'Activity B: 15 Marks · RTO/RPO Calibration & 3-2-1 Recovery Runbooks'
                      : 'Activity C: 9 Marks + 6 QoC · 4-Part Solution Evaluation Report'}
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
              {TASK3_SPEC.briefParagraphs[0]}
            </p>
            {TASK3_SPEC.briefParagraphs[1] && (
              <p className="text-xs text-slate-400 leading-relaxed">
                {TASK3_SPEC.briefParagraphs[1]}
              </p>
            )}
          </section>
        )}

        {/* TAB 1: BRIEF */}
        {activeTab === 'brief' && (
          <div className="p-6 rounded-xl bg-[#111A27] border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <h1 className="font-display text-2xl font-bold text-slate-50">
                  {TASK3_SPEC.title}
                </h1>
                <p className="text-xs text-amber-300 font-medium">{TASK3_SPEC.subtitle}</p>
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
              {TASK3_SPEC.briefParagraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
              <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                <div className="font-mono text-xs text-rose-300 font-semibold">
                  Activity A · 15 Marks
                </div>
                <div className="text-sm font-semibold text-slate-100 mt-1">
                  Incident Triage &amp; ICO Decision
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Contain a 4-stage ransomware incident without losing forensic evidence and make
                  the UK GDPR 72-hour ICO call.
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                <div className="font-mono text-xs text-sky-300 font-semibold">
                  Activity B · 15 Marks
                </div>
                <div className="text-sm font-semibold text-slate-100 mt-1">
                  DR &amp; Continuity Plan
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Calibrate RTO, RPO, and 3-2-1 backup tiers for 4 CSDC systems and draft phased
                  recovery runbooks.
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0D1521] border border-slate-800">
                <div className="font-mono text-xs text-emerald-300 font-semibold">
                  Activity C · 9 Marks
                </div>
                <div className="text-sm font-semibold text-slate-100 mt-1">
                  Solution Evaluation
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Evaluate fitness to brief, test evidence &amp; residual risk, operational
                  limitations, and future roadmap.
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
                  Executive clarity for CSDC trustees using accurate NCSC, DR, and UK GDPR
                  terminology.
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Begin Activity A · Live Incident Response</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: ACTIVITY A — INCIDENT RESPONSE */}
        {activeTab === 'activityA' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  <span>Activity A · Live Incident Triage &amp; Containment (15 Marks)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Work chronologically through the 4 SIEM/EDR stages, pick the right NCSC phase and
                  response action, then complete the UK GDPR ICO reporting decision.
                </p>
              </div>
              {mode === 'study' && (
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  Optimal Actions:{' '}
                  <strong className="text-emerald-300">
                    {evaluation.activityA.correctActions}/{evaluation.activityA.totalStages}
                  </strong>{' '}
                  · ICO:{' '}
                  <strong
                    className={
                      evaluation.activityA.icoCorrect ? 'text-emerald-300' : 'text-amber-300'
                    }
                  >
                    {evaluation.activityA.icoCorrect ? 'Compliant' : 'Pending'}
                  </strong>
                </span>
              )}
            </div>

            {TASK3_SPEC.incidentStages.map((stage) => {
              const resp = incidentResponses[stage.id];
              const stageEval = evaluation.activityA.perStage.find((p) => p.stageId === stage.id);
              return (
                <div
                  key={stage.id}
                  className="p-5 rounded-xl bg-[#111A27] border border-slate-800 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[11px] text-rose-300">
                        {stage.timestamp} · {stage.source}
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-100 mt-0.5">
                        {stage.alertTitle}
                      </h3>
                    </div>
                    <select
                      aria-label={`${stage.alertTitle} NCSC Phase`}
                      value={resp?.selectedPhase ?? ''}
                      onChange={(e) =>
                        updateIncident(stage.id, {
                          selectedPhase: e.target.value as IncidentPhase | '',
                        })
                      }
                      className="rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">Select NCSC Incident Phase...</option>
                      {INCIDENT_PHASES.map((ph) => (
                        <option key={ph} value={ph}>
                          {ph}
                        </option>
                      ))}
                    </select>
                  </div>

                  <pre className="p-3 rounded-lg bg-[#090F17] border border-slate-800 font-mono text-xs text-amber-200 whitespace-pre-wrap">
                    {stage.logExcerpt}
                  </pre>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                    {stage.actions.map((act) => {
                      const selected = resp?.selectedActionId === act.id;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          data-testid={`task3-action-${act.id}`}
                          onClick={() => {
                            soundFx.playClick();
                            updateIncident(stage.id, { selectedActionId: act.id });
                          }}
                          className={`text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#162538] border-amber-400 text-slate-50 font-semibold'
                              : 'bg-[#0C131E] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {act.label}
                        </button>
                      );
                    })}
                  </div>

                  <textarea
                    rows={2}
                    value={resp?.rationale ?? ''}
                    onChange={(e) => updateIncident(stage.id, { rationale: e.target.value })}
                    placeholder="Briefly justify why this action protects CSDC while preserving forensic chain of custody..."
                    className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                  />

                  {mode === 'study' && resp?.selectedActionId && stageEval && (
                    <div
                      className={`p-3 rounded-lg border text-xs ${
                        stageEval.actionCorrect && stageEval.phaseCorrect
                          ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                          : 'bg-amber-950/25 border-amber-700/50 text-amber-200'
                      }`}
                    >
                      <strong>Study Coach:</strong> {stageEval.feedback}
                      {!stageEval.phaseCorrect && (
                        <span> (Check NCSC Phase — hint: {stage.studyHint})</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* ICO 72-Hour UK GDPR Decision Card */}
            <div className="p-5 rounded-xl bg-[#131C2B] border border-amber-500/45 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-amber-300">
                  UK GDPR Art. 33 · ICO Breach Notification Decision (380 Donor Gift Aid Records Exposed)
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'notify_72h' as const,
                    label: 'Notify the ICO within 72 hours & assess direct donor notification',
                  },
                  {
                    id: 'log_internal_only' as const,
                    label: 'Record internally only — never report unless > 1,000 people affected',
                  },
                  {
                    id: 'wait_for_ransom' as const,
                    label: 'Wait 14 days to see if attackers publish the data online first',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`task3-ico-${opt.id}`}
                    onClick={() => {
                      soundFx.playClick();
                      setIcoDecision(opt.id);
                    }}
                    className={`text-left p-3 rounded-lg border text-xs cursor-pointer ${
                      icoDecision === opt.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-100 font-semibold'
                        : 'bg-[#0C131E] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={icoJustification}
                onChange={(e) => setIcoJustification(e.target.value)}
                placeholder="Explain your UK GDPR Art. 33/34 reasoning (threshold, 72-hour clock, what must be included in the ICO report)..."
                className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  setActiveTab('activityB');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity B · Disaster Recovery Plan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: ACTIVITY B — DISASTER RECOVERY & CONTINUITY */}
        {activeTab === 'activityB' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-sky-400" />
                  <span>Activity B · Disaster Recovery &amp; Business Continuity Plan (15 Marks)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Calibrate proportionate RTO, RPO, and 3-2-1 backup strategies for each CSDC system
                  and write clear recovery steps and validation tests.
                </p>
              </div>
              {mode === 'study' && (
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  Calibrated Tiers:{' '}
                  <strong className="text-emerald-300">
                    {evaluation.activityB.calibratedAssets}/{evaluation.activityB.totalAssets}
                  </strong>
                </span>
              )}
            </div>

            <div className="space-y-4">
              {TASK3_SPEC.drAssets.map((asset) => {
                const plan = drPlans[asset.id];
                const assetEval = evaluation.activityB.perAsset.find((p) => p.assetId === asset.id);
                return (
                  <div
                    key={asset.id}
                    className="p-5 rounded-xl bg-[#111A27] border border-slate-800 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] text-sky-300 font-semibold">
                          {asset.criticality}
                        </span>
                        <h3 className="font-display text-sm font-bold text-slate-100 mt-0.5">
                          {asset.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{asset.businessImpact}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Recovery Time Objective (RTO)
                        </span>
                        <select
                          value={plan?.rto ?? ''}
                          onChange={(e) =>
                            updateDr(asset.id, { rto: e.target.value as RtoOption | '' })
                          }
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        >
                          <option value="">Select RTO...</option>
                          {RTO_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Recovery Point Objective (RPO)
                        </span>
                        <select
                          value={plan?.rpo ?? ''}
                          onChange={(e) =>
                            updateDr(asset.id, { rpo: e.target.value as RpoOption | '' })
                          }
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        >
                          <option value="">Select RPO...</option>
                          {RPO_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Backup &amp; Failover Tier
                        </span>
                        <select
                          value={plan?.backupTier ?? ''}
                          onChange={(e) =>
                            updateDr(asset.id, { backupTier: e.target.value as BackupTier | '' })
                          }
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                        >
                          <option value="">Select Backup Tier...</option>
                          {BACKUP_TIERS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Recovery Runbook Procedure
                        </span>
                        <textarea
                          rows={2}
                          value={plan?.recoverySteps ?? ''}
                          onChange={(e) => updateDr(asset.id, { recoverySteps: e.target.value })}
                          placeholder="Detail rebuild order, clean backup restore steps, and failover procedure..."
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Post-Restore Verification Test
                        </span>
                        <textarea
                          rows={2}
                          value={plan?.verificationTest ?? ''}
                          onChange={(e) =>
                            updateDr(asset.id, { verificationTest: e.target.value })
                          }
                          placeholder="How will engineers prove the restored system is clean and working?"
                          className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                        />
                      </label>
                    </div>

                    {mode === 'study' && assetEval && (
                      <div
                        className={`p-2.5 rounded-lg border text-xs ${
                          assetEval.rtoOk &&
                          assetEval.rpoOk &&
                          assetEval.backupOk &&
                          assetEval.runbookSolid
                            ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                            : 'bg-[#0C131E] border-slate-800 text-slate-300'
                        }`}
                      >
                        <strong>DR Coach:</strong> {assetEval.feedback}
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity C · Solution Evaluation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: ACTIVITY C — SOLUTION EVALUATION */}
        {activeTab === 'activityC' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111A27] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                  <FileSignature className="w-4 h-4 text-emerald-400" />
                  <span>Activity C · Formal Solution Evaluation (9 Marks + 6 QoC)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Evaluate CSDC’s overall security architecture against client needs, test results,
                  operational trade-offs, and a 6–12 month hardening roadmap.
                </p>
              </div>
              {mode === 'study' && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setEvaluationSections(TASK3_SPEC.exampleEvaluation);
                    showToast('Loaded Band-3 example evaluation draft.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/25 hover:border-amber-400 text-amber-200 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Band-3 Example Draft</span>
                </button>
              )}
            </div>

            {mode === 'study' && (
              <div className="p-3.5 rounded-xl bg-[#0F1826] border border-slate-800 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-slate-300">
                  <span className="text-emerald-300 font-semibold">
                    Activity C: {evaluation.activityC.marks}/9 (Band {evaluation.activityC.band})
                  </span>
                  <span>
                    Band-3 Sections: <strong>{evaluation.activityC.readySections}/4</strong>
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
              {TASK3_SPEC.evaluationPrompts.map((prompt) => {
                const value = evaluationSections[prompt.key];
                const coach = evaluateTask3EvalSectionChecklist(value);
                return (
                  <div
                    key={prompt.key}
                    className="p-4 rounded-xl bg-[#111A27] border border-slate-800 space-y-2.5"
                  >
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-100">
                        {prompt.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{prompt.hint}</p>
                    </div>
                    <textarea
                      rows={4}
                      value={value}
                      onChange={(e) =>
                        setEvaluationSections((prev) => ({
                          ...prev,
                          [prompt.key]: e.target.value,
                        }))
                      }
                      placeholder="Write a clear, evidence-backed evaluation paragraph..."
                      className="w-full rounded-lg bg-[#0C131E] border border-slate-700 px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    {mode === 'study' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Submit Task 3 &amp; View Grade</span>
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
          data-testid="task3-summary-modal"
        >
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#111A27] border border-amber-500/60 rounded-xl p-6 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="font-mono text-xs text-amber-300 uppercase">
                  Task 3 Assessment Complete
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
                <span>Exam countdown reached 00:00 — your Task 3 attempt was automatically graded.</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0C131E] border border-slate-800">
                <div className="text-slate-400">Activity A</div>
                <div className="text-base font-bold text-rose-300 mt-0.5">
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
                  data-testid="task3-download-pdf-btn"
                  onClick={handleDownloadPrintablePack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/60 bg-amber-950/35 hover:border-amber-400 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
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
