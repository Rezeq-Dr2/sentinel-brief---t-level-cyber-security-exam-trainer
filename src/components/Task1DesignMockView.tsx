import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Columns2,
  Copy,
  CornerDownLeft,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Network,
  Play,
  Plus,
  RotateCcw,
  Router,
  Save,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  evaluateObjectiveGuidedSteps,
  executeCliCommand,
  getCliModeHelperLabel,
  getCliPrompt,
  LabDeviceState,
} from '../game/packetLabEngine';
import {
  buildTask1DesignFinalReport,
  clearTask1DesignDraft,
  createInitialSiteDevices,
  createInitialSiteWaps,
  CSDC_PACKET_BLUEPRINT,
  CSDC_TASK1_BRIEF,
  evaluateRequirementRowChecklist,
  evaluateRiskRowChecklist,
  evaluateTask1Design,
  INTERNAL_STAFF_SSID,
  isWapHardened,
  loadTask1DesignDraft,
  RequirementCategory,
  RiskAssessmentRow,
  RiskDomainTag,
  RiskLikelihoodLevel,
  saveTask1DesignDraft,
  SecurityRequirementRow,
  SiteWapState,
  STUDY_STARTER_REQUIREMENTS,
  STUDY_STARTER_RISKS,
  Task1DesignTab,
} from '../game/task1DesignEngine';
import {
  buildPrintableRequirementsHtml,
  buildPrintableRiskAssessmentHtml,
  buildTask1PlainTextDossier,
  buildTask1SubmissionFileNames,
} from '../game/task1DesignExport';
import { formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { FinalExamReport, GameMode } from '../game/types';
import { CiscoIosPrimerModal } from './CiscoIosPrimerModal';
import { SiteBlueprintFloorPlan } from './SiteBlueprintFloorPlan';

interface Task1DesignMockViewProps {
  mode: GameMode;
  studentId?: string;
  initialTab?: Task1DesignTab;
  timerLimitSeconds?: number;
  cloudSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  onSaveCloudDraft?: (elapsedSeconds: number, payload: Record<string, unknown>) => void;
  onClearCloudDraft?: () => void;
  onCompleteAttempt: (report: FinalExamReport, dossierText: string) => void;
  onExitToTitle: () => void;
}

const DOMAIN_OPTIONS: { value: RiskDomainTag; label: string }[] = [
  { value: 'physical', label: 'Physical (Doors / Glass / Comms Alcove)' },
  { value: 'wireless', label: 'Wireless (WAP-A to WAP-D / Visitor Wi-Fi)' },
  { value: 'network', label: 'Network Segmentation / Routing / Console' },
  { value: 'data', label: 'Payment & Personal Data (Box Office / Tablets)' },
  { value: 'kiosk', label: 'Public STEM Kiosks (Kiosk A1–D3)' },
];

const CSDC_CLI_AUTOCOMPLETE = [
  'enable',
  'configure terminal',
  'show running-config',
  'show vlan brief',
  'show ip interface brief',
  'show access-lists',
  'vlan 10',
  'vlan 20',
  'vlan 30',
  'vlan 40',
  'name BoxOffice',
  'name Outreach',
  'name DiscoveryKiosks',
  'name Visitor-WiFi',
  'interface fa0/1',
  'interface fa0/2',
  'interface fa0/3',
  'interface fa0/4',
  'interface gi0/1',
  'switchport mode access',
  'switchport access vlan ',
  'ip access-list extended VISITOR-ISOLATE',
  'deny ip 10.40.40.0 0.0.0.255 10.40.10.0 0.0.0.255',
  'deny ip 10.40.40.0 0.0.0.255 10.40.20.0 0.0.0.255',
  'permit ip any any',
  'ip access-group VISITOR-ISOLATE in',
  'enable secret ',
  'line console 0',
  'password ',
  'login',
  'write memory',
];

function createEmptyRiskRow(index: number): RiskAssessmentRow {
  return {
    id: `risk-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    domainTag: 'physical',
    threat: '',
    likelihood: 'Medium',
    likelihoodReason: '',
    vulnerability: '',
    assets: '',
    impact: '',
    additionalInfo: '',
  };
}

function createEmptyRequirementRow(
  index: number,
  defaultRiskId = ''
): SecurityRequirementRow {
  return {
    id: `req-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    category: 'Technical',
    linkedRiskId: defaultRiskId,
    measureName: '',
    howUsed: '',
    locationOrDevice: '',
    securityImpact: '',
  };
}

function triggerHtmlDownload(filename: string, htmlContent: string) {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Task1DesignMockView({
  mode,
  studentId,
  initialTab,
  timerLimitSeconds,
  cloudSaveStatus,
  onSaveCloudDraft,
  onClearCloudDraft,
  onCompleteAttempt,
  onExitToTitle,
}: Task1DesignMockViewProps) {
  const existingDraft = useMemo(() => loadTask1DesignDraft(), []);

  const [activeTab, setActiveTab] = useState<Task1DesignTab>(
    initialTab ?? existingDraft?.activeTab ?? 'brief'
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    existingDraft?.elapsedSeconds ?? 0
  );
  const [candidateReg, setCandidateReg] = useState<string>(
    existingDraft?.candidateReg || studentId || 'CAND001'
  );
  const [candidateSurname, setCandidateSurname] = useState<string>(
    existingDraft?.candidateSurname || 'Candidate'
  );
  const [candidateInitial, setCandidateInitial] = useState<string>(
    existingDraft?.candidateInitial || 'A'
  );

  const [risks, setRisks] = useState<RiskAssessmentRow[]>(() =>
    existingDraft && existingDraft.risks.length > 0
      ? existingDraft.risks
      : [createEmptyRiskRow(1)]
  );
  const [requirements, setRequirements] = useState<SecurityRequirementRow[]>(() =>
    existingDraft && existingDraft.requirements.length > 0
      ? existingDraft.requirements
      : [createEmptyRequirementRow(1)]
  );
  const [waps, setWaps] = useState<SiteWapState[]>(() =>
    existingDraft && existingDraft.waps.length > 0
      ? existingDraft.waps
      : createInitialSiteWaps()
  );
  const [devices, setDevices] = useState<Record<string, LabDeviceState>>(() => {
    const base = createInitialSiteDevices();
    if (existingDraft?.cliCommandsByDevice) {
      for (const [devId, cmds] of Object.entries(existingDraft.cliCommandsByDevice)) {
        if (base[devId] && Array.isArray(cmds)) {
          base[devId] = cmds.reduce((acc, cmd) => executeCliCommand(acc, cmd), base[devId]);
        }
      }
    }
    return base;
  });

  // Activity C interactive state
  const [rightPanelTarget, setRightPanelTarget] = useState<'csdc-sw' | 'csdc-rtr' | 'waps'>(
    'csdc-sw'
  );
  const [activityCLeftTab, setActivityCLeftTab] = useState<'objectives' | 'probes'>('objectives');
  const [cliInput, setCliInput] = useState<string>('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(null);
  const [highlightedProbeId, setHighlightedProbeId] = useState<string | null>(null);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<number | null>(null);

  // Modals, Split Blueprint & UI notices
  const [blueprintSplitOpen, setBlueprintSplitOpen] = useState<boolean>(false);
  const [blueprintWide, setBlueprintWide] = useState<boolean>(false);
  const [primerOpen, setPrimerOpen] = useState<boolean>(false);
  const [debriefOpen, setDebriefOpen] = useState<boolean>(false);
  const [draftSavedToast, setDraftSavedToast] = useState<boolean>(false);
  const [cliCopied, setCliCopied] = useState<boolean>(false);
  const [beginnerBannerDismissed, setBeginnerBannerDismissed] = useState<boolean>(false);

  const terminalScrollRef = useRef<HTMLDivElement | null>(null);
  const cliInputRef = useRef<HTMLInputElement | null>(null);
  const submitLatestRef = useRef<() => void>(() => {});
  const autoSubmitFiredRef = useRef<boolean>(false);

  const effectiveTimerLimit = timerLimitSeconds ?? 18000;
  const displayedClockSeconds =
    mode === 'mock' ? Math.max(0, effectiveTimerLimit - elapsedSeconds) : elapsedSeconds;
  const isLowTime = mode === 'mock' && displayedClockSeconds <= 300;

  // Session timer (counts down with auto-submit in Timed Mock mode)
  useEffect(() => {
    if (debriefOpen) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (mode === 'mock' && next >= effectiveTimerLimit && !autoSubmitFiredRef.current) {
          autoSubmitFiredRef.current = true;
          window.clearInterval(id);
          window.setTimeout(() => submitLatestRef.current(), 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [debriefOpen, mode, effectiveTimerLimit]);

  const activeDevice: LabDeviceState =
    rightPanelTarget === 'csdc-rtr' ? devices['csdc-rtr'] : devices['csdc-sw'];

  // Auto-scroll CLI terminal deterministically to reveal latest feedback line
  useEffect(() => {
    if (activeTab === 'activityC' && rightPanelTarget !== 'waps' && terminalScrollRef.current) {
      terminalScrollRef.current.scrollTop = terminalScrollRef.current.scrollHeight;
    }
  }, [activeDevice.terminalLines.length, rightPanelTarget, activeTab]);

  const evaluation = useMemo(
    () =>
      evaluateTask1Design({
        risks,
        requirements,
        devices,
        waps,
      }),
    [risks, requirements, devices, waps]
  );

  const fileNames = useMemo(
    () =>
      buildTask1SubmissionFileNames({
        regNumber: candidateReg,
        surname: candidateSurname,
        firstInitial: candidateInitial,
      }),
    [candidateReg, candidateSurname, candidateInitial]
  );

  const topoNodeCoords: Record<string, { x: number; y: number }> = {
    'csdc-ep-boxoffice': { x: 78, y: 38 },
    'csdc-ep-outreach': { x: 78, y: 110 },
    'csdc-ep-kiosks': { x: 78, y: 182 },
    'csdc-sw': { x: 245, y: 110 },
    'csdc-rtr': { x: 398, y: 58 },
    'csdc-ep-wan': { x: 508, y: 58 },
    'csdc-ep-wap': { x: 408, y: 170 },
  };

  const highlightedProbe = useMemo(
    () => evaluation.activityC.probes.find((p) => p.probeId === highlightedProbeId) ?? null,
    [evaluation.activityC.probes, highlightedProbeId]
  );

  const validRiskIds = useMemo(() => new Set(risks.map((r) => r.id)), [risks]);

  const totalCliCommandsRun = useMemo(
    () => Object.values(devices).reduce((sum, dev) => sum + dev.commandHistory.length, 0),
    [devices]
  );

  const handleCopyCliTranscript = async () => {
    soundFx.playClick();
    const lines = evaluation.activityC.commandTranscript;
    const text =
      lines.length > 0
        ? lines.join('\n')
        : 'No Cisco IOS commands entered yet.';
    try {
      await navigator.clipboard.writeText(text);
      setCliCopied(true);
      window.setTimeout(() => setCliCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveDraft = (showToast = true) => {
    const cliCommandsByDevice: Record<string, string[]> = {};
    for (const [devId, devState] of Object.entries(devices)) {
      if (devState.commandHistory.length > 0) {
        cliCommandsByDevice[devId] = devState.commandHistory;
      }
    }
    const draftPayload = {
      scenarioId: 'csdc-bristol-task1' as const,
      mode,
      activeTab,
      elapsedSeconds,
      candidateReg,
      candidateSurname,
      candidateInitial,
      risks,
      requirements,
      waps,
      cliCommandsByDevice,
      updatedAtIso: new Date().toISOString(),
    };
    saveTask1DesignDraft(draftPayload);
    onSaveCloudDraft?.(elapsedSeconds, draftPayload as unknown as Record<string, unknown>);
    if (showToast) {
      soundFx.playClick();
      setDraftSavedToast(true);
      window.setTimeout(() => setDraftSavedToast(false), 2200);
    }
  };

  // Activity A mutators
  const updateRisk = (id: string, patch: Partial<RiskAssessmentRow>) => {
    setRisks((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRisk = () => {
    soundFx.playClick();
    setRisks((prev) => [...prev, createEmptyRiskRow(prev.length + 1)]);
  };

  const removeRisk = (id: string) => {
    soundFx.playClick();
    setRisks((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : [createEmptyRiskRow(1)]));
  };

  const loadStudyStarterRisks = () => {
    soundFx.playSuccess();
    const starters: RiskAssessmentRow[] = STUDY_STARTER_RISKS.map((item, idx) => ({
      ...item,
      id: `starter-risk-${idx + 1}`,
    }));
    setRisks((prev) => {
      const hasOnlyBlank =
        prev.length === 1 && !prev[0].threat.trim() && !prev[0].vulnerability.trim();
      if (hasOnlyBlank) return starters;
      const existingIds = new Set(prev.map((r) => r.id));
      return [...prev, ...starters.filter((s) => !existingIds.has(s.id))];
    });
  };

  // Activity B mutators
  const updateRequirement = (id: string, patch: Partial<SecurityRequirementRow>) => {
    setRequirements((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRequirement = () => {
    soundFx.playClick();
    setRequirements((prev) => [...prev, createEmptyRequirementRow(prev.length + 1, risks[0]?.id ?? '')]);
  };

  const removeRequirement = (id: string) => {
    soundFx.playClick();
    setRequirements((prev) =>
      prev.length > 1 ? prev.filter((r) => r.id !== id) : [createEmptyRequirementRow(1)]
    );
  };

  const loadStudyStarterRequirements = () => {
    soundFx.playSuccess();
    const starters: SecurityRequirementRow[] = STUDY_STARTER_REQUIREMENTS.map((item, idx) => ({
      ...item,
      id: `starter-req-${idx + 1}`,
      linkedRiskId: risks[idx]?.id ?? risks[0]?.id ?? '',
    }));
    setRequirements((prev) => {
      const hasOnlyBlank =
        prev.length === 1 && !prev[0].measureName.trim() && !prev[0].howUsed.trim();
      if (hasOnlyBlank) return starters;
      const existingIds = new Set(prev.map((r) => r.id));
      return [...prev, ...starters.filter((s) => !existingIds.has(s.id))];
    });
  };

  // Activity C CLI handlers
  const runCliCommand = (rawCommand: string) => {
    const devId = rightPanelTarget === 'csdc-rtr' ? 'csdc-rtr' : 'csdc-sw';
    const nextState = executeCliCommand(devices[devId], rawCommand);
    const lastLine = nextState.terminalLines[nextState.terminalLines.length - 1];
    if (lastLine?.kind === 'error') {
      soundFx.playError();
    } else if (lastLine?.kind === 'success') {
      soundFx.playClick();
    }
    setDevices((prev) => ({ ...prev, [devId]: nextState }));
    setCliInput('');
    setHistoryIndex(-1);
  };

  const handleSubmitCli = (e: React.FormEvent) => {
    e.preventDefault();
    runCliCommand(cliInput);
    cliInputRef.current?.focus();
  };

  const handleCliKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const history = activeDevice.commandHistory;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setCliInput(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex < 0) return;
      if (historyIndex >= history.length - 1) {
        setHistoryIndex(-1);
        setCliInput('');
      } else {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setCliInput(history[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const trimmed = cliInput.trim().toLowerCase();
      if (!trimmed) return;
      const match = CSDC_CLI_AUTOCOMPLETE.find((cmd) => cmd.toLowerCase().startsWith(trimmed));
      if (match) setCliInput(match);
    }
  };

  const handlePasteGuidedCommand = (deviceId: string, command: string) => {
    soundFx.playClick();
    if (deviceId === 'csdc-sw' || deviceId === 'csdc-rtr') {
      setRightPanelTarget(deviceId);
    }
    setCliInput(command);
    setHistoryIndex(-1);
    window.setTimeout(() => cliInputRef.current?.focus(), 0);
  };

  const handleResetDevice = (deviceId: 'csdc-sw' | 'csdc-rtr') => {
    soundFx.playClick();
    const fresh = createInitialSiteDevices()[deviceId];
    setDevices((prev) => ({ ...prev, [deviceId]: fresh }));
  };

  const handleUpdateWap = (wapId: string, patch: Partial<SiteWapState>) => {
    setWaps((prev) => prev.map((w) => (w.id === wapId ? { ...w, ...patch } : w)));
  };

  const handleRunPacketVerification = () => {
    soundFx.playPhaseAdvance();
    setActivityCLeftTab('probes');
    setLastVerifiedAt(Date.now());
    const firstFail = evaluation.activityC.probes.find((p) => !p.passed);
    setHighlightedProbeId(firstFail?.probeId ?? evaluation.activityC.probes[0]?.probeId ?? null);
  };

  const handleSubmitFullTask1 = () => {
    soundFx.playGradeFanfare(evaluation.grade === 'Distinction' || evaluation.grade === 'Merit');
    const report = buildTask1DesignFinalReport(evaluation, mode, elapsedSeconds);
    const dossierText = buildTask1PlainTextDossier({
      identity: {
        regNumber: candidateReg,
        surname: candidateSurname,
        firstInitial: candidateInitial,
      },
      risks,
      requirements,
      waps,
      evaluation,
    });
    handleSaveDraft(false);
    onCompleteAttempt(report, dossierText);
    setDebriefOpen(true);
  };
  submitLatestRef.current = handleSubmitFullTask1;

  const handleResetAllTask1 = () => {
    soundFx.playClick();
    clearTask1DesignDraft();
    onClearCloudDraft?.();
    autoSubmitFiredRef.current = false;
    setRisks([createEmptyRiskRow(1)]);
    setRequirements([createEmptyRequirementRow(1)]);
    setWaps(createInitialSiteWaps());
    setDevices(createInitialSiteDevices());
    setElapsedSeconds(0);
    setActiveTab('brief');
    setDebriefOpen(false);
  };

  const tabs: { id: Task1DesignTab; label: string; marksLabel: string }[] = [
    { id: 'brief', label: 'Brief & Blueprint', marksLabel: 'Site Spec' },
    { id: 'activityA', label: 'Activity A', marksLabel: `${evaluation.activityA.marks}/18` },
    { id: 'activityB', label: 'Activity B', marksLabel: `${evaluation.activityB.marks}/18` },
    { id: 'activityC', label: 'Activity C', marksLabel: `${evaluation.activityC.marks}/9` },
  ];

  const promptModeLabel = getCliModeHelperLabel(activeDevice);
  const showBlueprintSplit = blueprintSplitOpen && activeTab !== 'brief';

  return (
    <div
      className="min-h-screen w-full flex flex-col bg-[#0B111A] text-slate-100"
      data-testid="task1-design-view"
    >
      {/* Top Task 1 Navigation HUD */}
      <header className="sticky top-0 z-30 w-full border-b border-slate-800 bg-[#0F1724]/95 backdrop-blur">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleSaveDraft(false);
                soundFx.playClick();
                onExitToTitle();
              }}
              data-testid="task1-exit-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141F30] hover:border-slate-500 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Title</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold text-slate-100 leading-none whitespace-nowrap">
                  Task 1 Mock · CSDC Bristol
                </span>
                <span className="font-mono text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                  51 Marks
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                {mode === 'study'
                  ? 'Study Mode · Live Coaching'
                  : `Timed Mock · ${Math.round(effectiveTimerLimit / 60)}m Clock`}
              </div>
            </div>
          </div>

          {/* 4 Activity Stage Tabs */}
          <nav
            className="flex items-center gap-1 p-1 rounded-lg bg-[#0A1019] border border-slate-800 overflow-x-auto"
            aria-label="Task 1 Activities"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setActiveTab(tab.id);
                  }}
                  data-testid={`task1-tab-${tab.id}`}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <span>{tab.label}</span>
                  {mode === 'study' && tab.id !== 'brief' && (
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {tab.marksLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Status + Save + Submit */}
          <div className="flex items-center gap-2 shrink-0">
            {mode === 'study' && (
              <div
                className="px-2.5 py-1.5 rounded-lg bg-[#121C2B] border border-slate-700/80 font-mono text-xs tabular-nums"
                data-testid="task1-live-score"
              >
                <span className="text-slate-400">Est. </span>
                <span className="text-amber-300 font-bold">{evaluation.totalMarks}</span>
                <span className="text-slate-400">/51</span>
              </div>
            )}
            <div
              data-testid="task1-clock"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs tabular-nums ${
                isLowTime
                  ? 'bg-amber-950/50 border-amber-400 text-amber-200 font-semibold'
                  : 'bg-[#121C2B] border-slate-800 text-slate-300'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'text-amber-300' : 'text-sky-400'}`} />
              <span>{formatTimeRemaining(displayedClockSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleSaveDraft(true)}
              data-testid="task1-save-draft-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141F30] hover:border-emerald-400 text-slate-200 hover:text-emerald-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              <span>{draftSavedToast ? (studentId ? 'Synced!' : 'Saved!') : 'Save Draft'}</span>
            </button>
            <button
              type="button"
              onClick={handleSubmitFullTask1}
              data-testid="task1-submit-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Submit &amp; Grade</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={`flex-1 w-full ${
          showBlueprintSplit ? 'max-w-[1680px]' : 'max-w-[1440px]'
        } mx-auto px-4 md:px-6 py-5 space-y-5 transition-[max-width] duration-150`}
      >
        {/* ==================== TAB 1: BRIEF & SITE BLUEPRINT ==================== */}
        {activeTab === 'brief' && (
          <div className="space-y-5" data-testid="task1-brief-panel">
            {/* Brief Overview + Candidate File Naming */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#121B28] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="font-mono text-xs text-amber-400 font-semibold">
                      {CSDC_TASK1_BRIEF.mockCode}
                    </div>
                    <h1 className="mt-1 font-display text-xl md:text-2xl font-bold text-slate-50">
                      {CSDC_TASK1_BRIEF.taskTitle} · {CSDC_TASK1_BRIEF.title}
                    </h1>
                  </div>
                  <div className="font-mono text-xs text-slate-300 text-right">
                    <div>Total Marks: 51 (45 Task + 6 QoC)</div>
                    <div className="text-slate-400">Suggested Time: 15 Hours (3 × 5h)</div>
                  </div>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed">
                  {CSDC_TASK1_BRIEF.summary} The new harbourside centre features an{' '}
                  <strong className="text-white">Admissions &amp; Box Office</strong>, a{' '}
                  <strong className="text-white">Digital Media &amp; Outreach Office</strong>,{' '}
                  <strong className="text-white">four public Discovery Zones (A–D)</strong>, and a{' '}
                  <strong className="text-white">Comms &amp; Patch Rack Alcove</strong>.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {CSDC_TASK1_BRIEF.networkFacts.map((nf) => (
                    <div
                      key={nf.zone}
                      className="p-3.5 rounded-lg bg-[#0D1522] border border-slate-800 space-y-2"
                    >
                      <h2 className="font-display text-xs font-bold uppercase tracking-wider text-sky-300">
                        {nf.zone}
                      </h2>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                        {nf.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-1.5">
                            <span className="text-amber-400 mt-0.5">•</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>

              {/* Candidate Submission File Naming Card */}
              <aside className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#121B28] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-amber-300 font-display text-sm font-semibold">
                    <FileSpreadsheet className="w-4 h-4 shrink-0" />
                    <span>Submission Export Details</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Enter your candidate identifiers to format exported Task 1 deliverables ready
                    for Print-to-PDF and Packet Tracer hand-in.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[11px] font-mono text-slate-400">Cand. ID</span>
                      <input
                        type="text"
                        value={candidateReg}
                        onChange={(e) => setCandidateReg(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B111A] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] font-mono text-slate-400">Surname</span>
                      <input
                        type="text"
                        value={candidateSurname}
                        onChange={(e) => setCandidateSurname(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B111A] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] font-mono text-slate-400">Initial</span>
                      <input
                        type="text"
                        maxLength={2}
                        value={candidateInitial}
                        onChange={(e) => setCandidateInitial(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B111A] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0A1019] border border-slate-800 space-y-1 font-mono text-[10.5px] text-slate-300 break-all">
                    <div className="text-slate-500">Formatted Submission Filenames:</div>
                    <div className="text-sky-300">
                      1. {fileNames.riskAssessment.replace('.html', '.pdf')}
                    </div>
                    <div className="text-emerald-300">
                      2. {fileNames.securityRequirements.replace('.html', '.pdf')}
                    </div>
                    <div className="text-amber-300">3. {fileNames.networkSimulation}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playPhaseAdvance();
                      setActiveTab('activityA');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <span>Begin Activity A · Risk Assessment</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playPhaseAdvance();
                      setBlueprintSplitOpen(true);
                      setActiveTab('activityA');
                    }}
                    data-testid="begin-activityA-with-blueprint-btn"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-sky-500/50 bg-sky-950/30 hover:border-sky-400 text-sky-200 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>Open Activity A with Blueprint Side-by-Side</span>
                  </button>
                </div>
              </aside>
            </div>

            {/* Interactive CSDC Site Blueprint */}
            <SiteBlueprintFloorPlan mode={mode} />
          </div>
        )}

        {/* ==================== ACTIVITIES A, B & C (WITH OPTIONAL LIVE SPLIT BLUEPRINT) ==================== */}
        {activeTab !== 'brief' && (
          <div
            className={
              showBlueprintSplit
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
                : ''
            }
          >
            {/* Non-blocking Live Site Blueprint Split Pane (pinned beside answers on desktop, above on mobile) */}
            {showBlueprintSplit && (
              <aside
                className={`${
                  blueprintWide ? 'lg:col-span-6' : 'lg:col-span-5'
                } lg:order-2 lg:sticky lg:top-[68px] rounded-xl border border-sky-500/45 bg-[#0E1724] shadow-xl flex flex-col overflow-hidden`}
                aria-label="Pinned Site Blueprint Workspace"
                data-testid="task1-blueprint-split-pane"
              >
                <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#132032] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Columns2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="font-display text-xs sm:text-sm font-bold text-slate-100 truncate">
                      Live Blueprint · View While Writing
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setBlueprintWide((prev) => !prev);
                      }}
                      data-testid="blueprint-split-width-btn"
                      aria-label={
                        blueprintWide
                          ? 'Restore standard blueprint width'
                          : 'Widen blueprint panel'
                      }
                      className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 bg-[#0D1522] hover:border-sky-400 text-[11px] font-medium text-slate-200 hover:text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {blueprintWide ? (
                        <>
                          <Minimize2 className="w-3 h-3" />
                          <span>Standard</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3 h-3" />
                          <span>Wider</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setBlueprintSplitOpen(false);
                      }}
                      data-testid="blueprint-split-close-btn"
                      aria-label="Hide Site Blueprint panel"
                      className="w-7 h-7 rounded-md border border-slate-700 bg-[#0D1522] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="p-3 max-h-[55vh] lg:max-h-[calc(100vh-128px)] overflow-y-auto">
                  <SiteBlueprintFloorPlan mode={mode} layout="docked" />
                </div>
              </aside>
            )}

            <div
              className={
                showBlueprintSplit
                  ? `${blueprintWide ? 'lg:col-span-6' : 'lg:col-span-7'} lg:order-1 min-w-0`
                  : 'w-full'
              }
            >
        {/* ==================== TAB 2: ACTIVITY A — RISK ASSESSMENT ==================== */}
        {activeTab === 'activityA' && (
          <div className="space-y-4" data-testid="task1-activityA-panel">
            <div className="rounded-xl border border-slate-800 bg-[#121B28] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-100">
                    Activity A – Risk Assessment (18 Marks · Suggested 5 Hours)
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Identify a range of CSDC Bristol Harbourside risks grounded in the Brief &amp;
                  Site Blueprint. Cover Threat, Likelihood (+ reason), Vulnerability, Assets to
                  protect, and Possible impact.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setBlueprintSplitOpen((prev) => !prev);
                  }}
                  aria-pressed={blueprintSplitOpen}
                  data-testid="toggle-blueprint-split-btn"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    blueprintSplitOpen
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-sky-500/50 bg-sky-950/30 hover:border-sky-400 text-sky-200'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>{blueprintSplitOpen ? 'Hide Blueprint' : 'Blueprint Side-by-Side'}</span>
                </button>
                {mode === 'study' && (
                  <button
                    type="button"
                    onClick={loadStudyStarterRisks}
                    data-testid="load-starter-risks-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/30 hover:border-amber-400 text-amber-200 text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Load 2 Band-3 Examples</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={addRisk}
                  data-testid="add-risk-row-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Risk Row</span>
                </button>
              </div>
            </div>

            {/* Study Mode Live Activity A & QoC Rubric Strip */}
            {mode === 'study' && (
              <div className="rounded-xl border border-sky-800/45 bg-[#0F1B2C] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div className="font-mono font-bold text-sky-300">
                      Activity A Est: {evaluation.activityA.marks}/18 (Band {evaluation.activityA.band})
                    </div>
                    <div className="text-slate-300">
                      Coverage: <strong className="text-white">{evaluation.activityA.coverageMarks}/6</strong>
                    </div>
                    <div className="text-slate-300">
                      5-Col Structure:{' '}
                      <strong className="text-white">{evaluation.activityA.structureMarks}/6</strong>
                    </div>
                    <div className="text-slate-300">
                      Blueprint / Brief Depth:{' '}
                      <strong className="text-white">{evaluation.activityA.depthMarks}/6</strong>
                    </div>
                    <div className="font-mono text-violet-300" data-testid="activityA-qoc-live">
                      QoC: <strong>{evaluation.qoc.marks}/6</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    {(['physical', 'wireless', 'network', 'data', 'kiosk'] as RiskDomainTag[]).map(
                      (dom) => {
                        const covered = evaluation.activityA.domainsCovered.includes(dom);
                        return (
                          <span
                            key={dom}
                            className={`px-2 py-0.5 rounded border ${
                              covered
                                ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-300'
                                : 'bg-[#0B111A] border-slate-800 text-slate-500'
                            }`}
                          >
                            {covered ? '✓ ' : '○ '}
                            {dom}
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-violet-300">QoC Coach:</strong> {evaluation.qoc.feedback}
                </p>
              </div>
            )}

            {/* Risk Rows Editor */}
            <div className="space-y-4">
              {risks.map((row, idx) => (
                <div
                  key={row.id}
                  className="rounded-xl border border-slate-800 bg-[#121B28] p-4 space-y-3"
                  data-testid={`risk-row-${idx}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        Risk R{idx + 1}
                      </span>
                      <select
                        value={row.domainTag}
                        onChange={(e) =>
                          updateRisk(row.id, { domainTag: e.target.value as RiskDomainTag })
                        }
                        aria-label={`Risk R${idx + 1} domain`}
                        className="px-2.5 py-1 rounded-md bg-[#0B111A] border border-slate-700 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                      >
                        {DOMAIN_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRisk(row.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-slate-400 hover:text-rose-300 hover:bg-rose-950/30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div
                    className={
                      showBlueprintSplit
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
                        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'
                    }
                  >
                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        1. Threat that could cause harm
                      </span>
                      <textarea
                        rows={3}
                        value={row.threat}
                        onChange={(e) => updateRisk(row.id, { threat: e.target.value })}
                        placeholder="e.g. Unauthorised lateral movement from Visitor Wi-Fi / Evil Twin attack"
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">
                          2. Likelihood of threat occurring
                        </span>
                        <select
                          value={row.likelihood}
                          onChange={(e) =>
                            updateRisk(row.id, {
                              likelihood: e.target.value as RiskLikelihoodLevel,
                            })
                          }
                          aria-label={`Risk R${idx + 1} likelihood`}
                          className="px-2 py-0.5 rounded bg-[#0B111A] border border-slate-700 text-xs font-semibold text-amber-300 focus:border-amber-400 focus:outline-none"
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        value={row.likelihoodReason}
                        onChange={(e) => updateRisk(row.id, { likelihoodReason: e.target.value })}
                        placeholder="Justify why Low/Medium/High using CSDC visitor footfall or Site Blueprint layout..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        3. Vulnerabilities or weaknesses
                      </span>
                      <textarea
                        rows={3}
                        value={row.vulnerability}
                        onChange={(e) => updateRisk(row.id, { vulnerability: e.target.value })}
                        placeholder="e.g. Flat unsegmented LAN, WAP-A/B mounted on North Glass Promenade, open SSID..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        4. Assets that need to be protected
                      </span>
                      <textarea
                        rows={3}
                        value={row.assets}
                        onChange={(e) => updateRisk(row.id, { assets: e.target.value })}
                        placeholder="e.g. BoxOffice PC1–PC4, 4 Handheld Ticketing Tablets, card payment & Gift Aid data"
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        5. Possible impact or damage
                      </span>
                      <textarea
                        rows={3}
                        value={row.impact}
                        onChange={(e) => updateRisk(row.id, { impact: e.target.value })}
                        placeholder="e.g. UK GDPR / PCI-DSS penalties, financial theft, loss of visitor trust, downtime"
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-400">
                        Optional: Additional information (Blueprint refs)
                      </span>
                      <textarea
                        rows={3}
                        value={row.additionalInfo}
                        onChange={(e) => updateRisk(row.id, { additionalInfo: e.target.value })}
                        placeholder="e.g. Site Blueprint omits WAP-C & WAP-D in Discovery Zones C & D..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>

                  {/* Per-Row Live Examiner Coaching Strip (Study Mode) */}
                  {mode === 'study' && (() => {
                    const coach = evaluateRiskRowChecklist(row);
                    return (
                      <div
                        className={`pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]`}
                        data-testid={`risk-row-coach-${idx}`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-mono">
                          {coach.checks.map((c) => (
                            <span
                              key={c.id}
                              className={`px-2 py-0.5 rounded border ${
                                c.met
                                  ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                                  : 'bg-[#0B111A] border-slate-800 text-slate-400'
                              }`}
                            >
                              {c.met ? '✓ ' : '○ '}
                              {c.label}
                            </span>
                          ))}
                        </div>
                        <span
                          className={`text-xs ${
                            coach.readyForBand3 ? 'text-emerald-300 font-medium' : 'text-amber-200/90'
                          }`}
                        >
                          {coach.nextTip}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={addRisk}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 bg-[#121B28] hover:border-amber-400 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Add Another Risk Row</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  setActiveTab('activityB');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity B · Security Requirements</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: ACTIVITY B — SECURITY REQUIREMENTS ==================== */}
        {activeTab === 'activityB' && (
          <div className="space-y-4" data-testid="task1-activityB-panel">
            <div className="rounded-xl border border-slate-800 bg-[#121B28] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">
                  Activity B – Security Requirements (18 Marks · Suggested 5 Hours)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Specify Physical, Technical, and Administrative controls linked directly to your
                  Activity A risks. Detail Measure Name, How Used, Location/Device, and Network
                  Security Impact.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setBlueprintSplitOpen((prev) => !prev);
                  }}
                  aria-pressed={blueprintSplitOpen}
                  data-testid="toggle-blueprint-split-btn"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    blueprintSplitOpen
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-sky-500/50 bg-sky-950/30 hover:border-sky-400 text-sky-200'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>{blueprintSplitOpen ? 'Hide Blueprint' : 'Blueprint Side-by-Side'}</span>
                </button>
                {mode === 'study' && (
                  <button
                    type="button"
                    onClick={loadStudyStarterRequirements}
                    data-testid="load-starter-reqs-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/30 hover:border-amber-400 text-amber-200 text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Load 2 Band-3 Examples</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={addRequirement}
                  data-testid="add-req-row-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Requirement</span>
                </button>
              </div>
            </div>

            {/* Study Mode Live Activity B & QoC Rubric Strip */}
            {mode === 'study' && (
              <div className="rounded-xl border border-emerald-800/45 bg-[#0E1E24] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div className="font-mono font-bold text-emerald-300">
                      Activity B Est: {evaluation.activityB.marks}/18 (Band {evaluation.activityB.band})
                    </div>
                    <div className="text-slate-300">
                      Tri-Pillar:{' '}
                      <strong className="text-white">{evaluation.activityB.balanceMarks}/6</strong>
                    </div>
                    <div className="text-slate-300">
                      Risk Links:{' '}
                      <strong className="text-white">
                        {evaluation.activityB.traceabilityMarks}/6
                      </strong>
                    </div>
                    <div className="text-slate-300">
                      Precision:{' '}
                      <strong className="text-white">{evaluation.activityB.depthMarks}/6</strong>
                    </div>
                    <div className="font-mono text-violet-300" data-testid="activityB-qoc-live">
                      QoC: <strong>{evaluation.qoc.marks}/6</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    {(['Physical', 'Technical', 'Administrative'] as RequirementCategory[]).map(
                      (cat) => {
                        const count = evaluation.activityB.categoryCounts[cat];
                        return (
                          <span
                            key={cat}
                            className={`px-2 py-0.5 rounded border ${
                              count > 0
                                ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-300'
                                : 'bg-[#0B111A] border-slate-800 text-slate-500'
                            }`}
                          >
                            {cat}: {count}
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-violet-300">QoC Coach:</strong> {evaluation.qoc.feedback}
                </p>
              </div>
            )}

            {/* Requirements Rows */}
            <div className="space-y-4">
              {requirements.map((req, idx) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-800 bg-[#121B28] p-4 space-y-3"
                  data-testid={`req-row-${idx}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-emerald-300">
                        REQ{idx + 1}
                      </span>
                      <select
                        value={req.category}
                        onChange={(e) =>
                          updateRequirement(req.id, {
                            category: e.target.value as RequirementCategory,
                          })
                        }
                        aria-label={`Requirement REQ${idx + 1} category`}
                        className="px-2.5 py-1 rounded-md bg-[#0B111A] border border-slate-700 text-xs font-semibold text-sky-300 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="Physical">Physical Security</option>
                        <option value="Technical">Technical Security</option>
                        <option value="Administrative">Administrative Policy / Procedure</option>
                      </select>

                      <select
                        value={req.linkedRiskId}
                        onChange={(e) =>
                          updateRequirement(req.id, { linkedRiskId: e.target.value })
                        }
                        aria-label={`Requirement REQ${idx + 1} linked risk`}
                        className="px-2.5 py-1 rounded-md bg-[#0B111A] border border-slate-700 text-xs text-slate-200 max-w-[280px] focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">Link to Activity A Risk...</option>
                        {risks.map((r, rIdx) => (
                          <option key={r.id} value={r.id}>
                            R{rIdx + 1}: {r.threat.trim().slice(0, 42) || `Untitled Risk ${rIdx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRequirement(req.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-slate-400 hover:text-rose-300 hover:bg-rose-950/30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        1. Name of the specific security measure
                      </span>
                      <input
                        type="text"
                        value={req.measureName}
                        onChange={(e) =>
                          updateRequirement(req.id, { measureName: e.target.value })
                        }
                        placeholder="e.g. VLAN Segmentation & Router ACLs / Locked Comms Rack / Acceptable Use Policy"
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        3. Location or device that will use this measure
                      </span>
                      <input
                        type="text"
                        value={req.locationOrDevice}
                        onChange={(e) =>
                          updateRequirement(req.id, { locationOrDevice: e.target.value })
                        }
                        placeholder="e.g. CSDC-CORE-SW, CSDC-GW-RTR, WAP-A to WAP-D, Comms Alcove, BoxOffice PC1–PC4"
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        2. Description of how it can be used
                      </span>
                      <textarea
                        rows={3}
                        value={req.howUsed}
                        onChange={(e) => updateRequirement(req.id, { howUsed: e.target.value })}
                        placeholder="Explain specifically how staff or network engineers implement and operate this control..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-200">
                        4. Impact that the security measure has on the network&apos;s security
                      </span>
                      <textarea
                        rows={3}
                        value={req.securityImpact}
                        onChange={(e) =>
                          updateRequirement(req.id, { securityImpact: e.target.value })
                        }
                        placeholder="Explain how it reduces likelihood/impact and protects Confidentiality, Integrity, or Availability..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0B111A] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>

                  {/* Per-Row Live Examiner Coaching Strip (Study Mode) */}
                  {mode === 'study' && (() => {
                    const coach = evaluateRequirementRowChecklist(req, validRiskIds);
                    return (
                      <div
                        className="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        data-testid={`req-row-coach-${idx}`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-mono">
                          {coach.checks.map((c) => (
                            <span
                              key={c.id}
                              className={`px-2 py-0.5 rounded border ${
                                c.met
                                  ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                                  : 'bg-[#0B111A] border-slate-800 text-slate-400'
                              }`}
                            >
                              {c.met ? '✓ ' : '○ '}
                              {c.label}
                            </span>
                          ))}
                        </div>
                        <span
                          className={`text-xs ${
                            coach.readyForBand3 ? 'text-emerald-300 font-medium' : 'text-amber-200/90'
                          }`}
                        >
                          {coach.nextTip}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={addRequirement}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 bg-[#121B28] hover:border-amber-400 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Add Another Security Requirement</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playPhaseAdvance();
                  setActiveTab('activityC');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <span>Continue to Activity C · Cisco Packet Tracer Lab</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: ACTIVITY C — PACKET TRACER & WAP LAB ==================== */}
        {activeTab === 'activityC' && (
          <div className="space-y-4" data-testid="task1-activityC-panel">
            {/* Activity C Banner */}
            <div className="rounded-xl border border-slate-800 bg-[#121B28] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">
                  Activity C – Cisco Packet Tracer Simulation (9 Marks · Suggested 5 Hours)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure Department VLANs (10/20/30/40), Router VISITOR-ISOLATE ACL, Console
                  Passwords on Switch &amp; Router, and WPA2 + distinct Guest SSID on WAP-A to WAP-D.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setBlueprintSplitOpen((prev) => !prev);
                  }}
                  aria-pressed={blueprintSplitOpen}
                  data-testid="toggle-blueprint-split-btn"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    blueprintSplitOpen
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-sky-500/50 bg-sky-950/30 hover:border-sky-400 text-sky-200'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>{blueprintSplitOpen ? 'Hide Blueprint' : 'Blueprint Side-by-Side'}</span>
                </button>
                {mode === 'study' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setPrimerOpen(true);
                    }}
                    data-testid="task1-ios-primer-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-950/30 hover:border-sky-400 text-sky-200 text-xs font-semibold cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>IOS Quick Primer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRunPacketVerification}
                  data-testid="task1-run-probes-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Packet Verification</span>
                </button>
              </div>
            </div>

            {/* Study Mode First-Time Beginner Quick-Start Strip (auto-hides once commands are run) */}
            {mode === 'study' && totalCliCommandsRun === 0 && !beginnerBannerDismissed && (
              <div
                className="rounded-xl border border-sky-700/50 bg-[#0E1E32] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                data-testid="task1-beginner-cli-banner"
              >
                <div className="flex items-start gap-2.5 text-xs text-sky-100 leading-relaxed">
                  <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white">New to Cisco Packet Tracer CLI?</strong> Start
                    with the 60-second IOS Primer or open the Step-by-Step VLAN guide — every command
                    explains what it does and has 1-click <em>Paste to CLI</em>.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setPrimerOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 hover:bg-sky-500/30 text-sky-100 text-xs font-semibold cursor-pointer"
                  >
                    1. Open 60s IOS Primer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setActivityCLeftTab('objectives');
                      setExpandedGuideId('csdc-obj-vlans');
                      setRightPanelTarget('csdc-sw');
                    }}
                    data-testid="task1-start-guided-vlan-btn"
                    className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    2. Start Guided VLAN Walkthrough
                  </button>
                  <button
                    type="button"
                    onClick={() => setBeginnerBannerDismissed(true)}
                    aria-label="Dismiss beginner CLI tip"
                    className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Two-Column Packet Lab Workspace (stacks cleanly when Blueprint Split-View is pinned) */}
            <div
              className={
                showBlueprintSplit
                  ? 'grid grid-cols-1 gap-5 items-start'
                  : 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start'
              }
            >
              {/* LEFT COLUMN: CSDC Topology + Objectives / Probes */}
              <div className={`${showBlueprintSplit ? 'w-full' : 'xl:col-span-5'} space-y-4`}>
                {/* Interactive Topology SVG */}
                <div className="rounded-xl border border-slate-800 bg-[#0D1522] overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-slate-800 bg-[#121D2E] flex items-center justify-between text-xs">
                    <span className="font-display font-semibold text-slate-200 flex items-center gap-1.5">
                      <Network className="w-3.5 h-3.5 text-sky-400" />
                      <span>CSDC Bristol Network Topology</span>
                    </span>
                    <span className="font-mono text-[11px] text-amber-300">
                      {evaluation.activityC.marks}/9 Marks
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#09101A]">
                    <svg
                      viewBox="0 0 560 220"
                      className="w-full h-auto block select-none"
                      role="img"
                      aria-label="CSDC Bristol interactive network topology"
                    >
                      {/* Links */}
                      {CSDC_PACKET_BLUEPRINT.links.map((link) => {
                        const a = topoNodeCoords[link.from];
                        const b = topoNodeCoords[link.to];
                        if (!a || !b) return null;
                        const inProbePath =
                          highlightedProbe &&
                          highlightedProbe.pathNodeIds.includes(link.from) &&
                          highlightedProbe.pathNodeIds.includes(link.to);
                        const stroke = inProbePath
                          ? highlightedProbe.passed
                            ? '#34D399'
                            : '#F43F5E'
                          : '#334155';
                        return (
                          <g key={`${link.from}-${link.to}`}>
                            <line
                              x1={a.x}
                              y1={a.y}
                              x2={b.x}
                              y2={b.y}
                              stroke={stroke}
                              strokeWidth={inProbePath ? 2.5 : 1.5}
                              strokeDasharray={inProbePath ? '5 3' : undefined}
                            />
                          </g>
                        );
                      })}

                      {/* Endpoints (Visitor WAP is clickable to open WAP Wireless tab!) */}
                      {CSDC_PACKET_BLUEPRINT.endpoints.map((ep) => {
                        const pos = topoNodeCoords[ep.id];
                        if (!pos) return null;
                        const isWap = ep.id === 'csdc-ep-wap';
                        const isSelectedWap = isWap && rightPanelTarget === 'waps';
                        const boxW = ep.id === 'csdc-ep-wan' ? 88 : 114;
                        const boxH = 42;
                        return (
                          <g
                            key={ep.id}
                            onClick={
                              isWap
                                ? () => {
                                    soundFx.playClick();
                                    setRightPanelTarget('waps');
                                  }
                                : undefined
                            }
                            className={isWap ? 'cursor-pointer' : undefined}
                          >
                            <rect
                              x={pos.x - boxW / 2}
                              y={pos.y - boxH / 2}
                              width={boxW}
                              height={boxH}
                              rx="6"
                              fill={
                                isSelectedWap
                                  ? '#1E293B'
                                  : isWap
                                  ? '#2C1421'
                                  : '#111B2B'
                              }
                              stroke={
                                isSelectedWap
                                  ? '#F59E0B'
                                  : isWap
                                  ? '#FB7185'
                                  : '#475569'
                              }
                              strokeWidth={isSelectedWap ? '2' : '1.3'}
                            />
                            <text
                              x={pos.x}
                              y={pos.y - 3}
                              textAnchor="middle"
                              fill="#F1F5F9"
                              fontSize="10.5"
                              fontWeight="700"
                            >
                              {ep.label}
                            </text>
                            <text
                              x={pos.x}
                              y={pos.y + 11}
                              textAnchor="middle"
                              fill={isWap ? '#FDA4AF' : '#94A3B8'}
                              fontSize="9"
                              fontFamily="monospace"
                            >
                              {ep.sublabel}
                            </text>
                          </g>
                        );
                      })}

                      {/* Clickable Cisco IOS Devices */}
                      {CSDC_PACKET_BLUEPRINT.devices.map((dev) => {
                        const pos = topoNodeCoords[dev.id];
                        if (!pos) return null;
                        const selected = rightPanelTarget === dev.id;
                        const boxW = 124;
                        const boxH = 48;
                        return (
                          <g
                            key={dev.id}
                            onClick={() => {
                              soundFx.playClick();
                              setRightPanelTarget(dev.id as 'csdc-sw' | 'csdc-rtr');
                            }}
                            className="cursor-pointer"
                          >
                            <rect
                              x={pos.x - boxW / 2}
                              y={pos.y - boxH / 2}
                              width={boxW}
                              height={boxH}
                              rx="7"
                              fill={selected ? '#18304C' : '#102033'}
                              stroke={selected ? '#38BDF8' : '#0284C7'}
                              strokeWidth={selected ? '2.2' : '1.4'}
                            />
                            <text
                              x={pos.x}
                              y={pos.y - 3}
                              textAnchor="middle"
                              fill="#E0F2FE"
                              fontSize="10.5"
                              fontWeight="700"
                              fontFamily="monospace"
                            >
                              {dev.hostname}
                            </text>
                            <text
                              x={pos.x}
                              y={pos.y + 12}
                              textAnchor="middle"
                              fill="#7DD3FC"
                              fontSize="9"
                            >
                              {dev.kind === 'switch' ? 'Core Switch (CLI)' : 'Gateway Router (CLI)'}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Left Objectives / Probes Panel */}
                <div className="rounded-xl border border-slate-800 bg-[#121B28] overflow-hidden">
                  <div className="p-2 border-b border-slate-800 bg-[#0F1724] grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setActivityCLeftTab('objectives');
                      }}
                      className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        activityCLeftTab === 'objectives'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Objectives ({evaluation.activityC.objectivesMetCount}/
                      {evaluation.activityC.totalObjectives})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setActivityCLeftTab('probes');
                      }}
                      className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        activityCLeftTab === 'probes'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Packet Tests ({evaluation.activityC.probesPassedCount}/
                      {evaluation.activityC.totalProbes})
                    </button>
                  </div>

                  <div className="p-3 space-y-2.5 max-h-[470px] overflow-y-auto">
                    {activityCLeftTab === 'objectives' ? (
                      evaluation.activityC.objectives.map((obj) => {
                        const bpObj = CSDC_PACKET_BLUEPRINT.objectives.find(
                          (o) => o.id === obj.id
                        );
                        const isWapObj = obj.id === 'csdc-obj-waps';
                        const isExpanded = expandedGuideId === obj.id;
                        const guidedState =
                          bpObj && devices[bpObj.deviceId]
                            ? evaluateObjectiveGuidedSteps(bpObj, devices[bpObj.deviceId], obj.met)
                            : null;

                        return (
                          <div
                            key={obj.id}
                            className={`p-3 rounded-lg border space-y-2 ${
                              obj.met
                                ? 'bg-emerald-950/20 border-emerald-700/45'
                                : 'bg-[#0D1522] border-slate-800'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                {obj.met ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                )}
                                <div>
                                  <div className="text-xs font-semibold text-slate-100 leading-snug">
                                    {obj.title}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                                    {obj.deviceLabel} · {obj.earned}/{obj.marks}m
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {isWapObj && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFx.playClick();
                                      setRightPanelTarget('waps');
                                    }}
                                    className="px-2 py-1 rounded bg-sky-500/20 border border-sky-500/40 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                                  >
                                    Open WAPs
                                  </button>
                                )}
                                {mode === 'study' && bpObj && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFx.playClick();
                                      setExpandedGuideId(isExpanded ? null : obj.id);
                                      if (!isExpanded) {
                                        setRightPanelTarget(
                                          bpObj.deviceId as 'csdc-sw' | 'csdc-rtr'
                                        );
                                      }
                                    }}
                                    data-testid={`task1-guide-btn-${obj.id}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#162336] border border-sky-500/40 text-[11px] font-semibold text-sky-200 hover:border-sky-400 cursor-pointer"
                                  >
                                    <HelpCircle className="w-3 h-3" />
                                    <span>Step-by-Step</span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3 h-3" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            <p className="text-[11px] font-mono text-slate-300 leading-relaxed">
                              {obj.detail}
                            </p>

                            {/* Interactive Step-by-Step Guided Walkthrough (Study Mode) */}
                            {mode === 'study' && isExpanded && bpObj && guidedState && (
                              <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
                                <div className="text-[11px] font-semibold text-sky-300 flex items-center justify-between">
                                  <span>
                                    Guided CLI Walkthrough ({bpObj.deviceHostname})
                                  </span>
                                  <span className="font-mono text-slate-400">
                                    {guidedState.completedCount}/{guidedState.totalCount}
                                  </span>
                                </div>
                                {guidedState.modeFixHint && (
                                  <div className="p-2 rounded bg-amber-950/35 border border-amber-600/45 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                                    <span>{guidedState.modeFixHint.reason}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePasteGuidedCommand(
                                          bpObj.deviceId,
                                          guidedState.modeFixHint!.command
                                        )
                                      }
                                      className="shrink-0 px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold text-[10px] cursor-pointer"
                                    >
                                      Paste &ldquo;{guidedState.modeFixHint.command}&rdquo;
                                    </button>
                                  </div>
                                )}
                                <div className="space-y-1.5">
                                  {guidedState.steps.map((s) => (
                                    <div
                                      key={`${obj.id}-step-${s.index}`}
                                      className={`p-2 rounded border text-xs flex items-start justify-between gap-2 ${
                                        s.status === 'done'
                                          ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-200/80'
                                          : s.status === 'next'
                                          ? 'bg-sky-950/40 border-sky-500/60 text-slate-100'
                                          : 'bg-[#0A1019] border-slate-800/80 text-slate-400'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="font-mono text-[11px] font-semibold break-all">
                                          {s.status === 'done' ? '✓ ' : `${s.index + 1}. `}
                                          {s.command}
                                        </div>
                                        <div className="text-[11px] text-slate-400 mt-0.5">
                                          {s.explanation}
                                        </div>
                                      </div>
                                      {s.status !== 'done' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handlePasteGuidedCommand(bpObj.deviceId, s.command)
                                          }
                                          className="shrink-0 px-2 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[10px] cursor-pointer whitespace-nowrap"
                                        >
                                          Paste to CLI
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="space-y-2.5">
                        {lastVerifiedAt && (
                          <div className="text-[11px] font-mono text-sky-300 px-1">
                            Packet verification updated · Click any trace to highlight path on topology
                          </div>
                        )}
                        {evaluation.activityC.probes.map((probe) => {
                          const selected = highlightedProbeId === probe.probeId;
                          return (
                            <button
                              key={probe.probeId}
                              type="button"
                              onClick={() => {
                                soundFx.playScanSelect();
                                setHighlightedProbeId(probe.probeId);
                              }}
                              className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                                selected
                                  ? 'border-sky-400 bg-[#15243A]'
                                  : probe.passed
                                  ? 'border-emerald-700/45 bg-emerald-950/20'
                                  : 'border-rose-700/45 bg-rose-950/20'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-100">
                                  {probe.title}
                                </span>
                                <span
                                  className={`font-mono text-[11px] font-bold ${
                                    probe.passed ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {probe.passed ? 'PASS' : 'FAIL'} · {probe.actualOutcome}
                                </span>
                              </div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {probe.sourceLabel} → {probe.destinationLabel} (Expect:{' '}
                                {probe.expectedOutcome})
                              </div>
                              <div className="text-[11px] text-slate-300">{probe.traceDetail}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Cisco IOS Terminal OR WAP-A to WAP-D Wireless Config GUI */}
              <div
                className={`${
                  showBlueprintSplit ? 'w-full' : 'xl:col-span-7'
                } rounded-xl border border-slate-800 bg-[#0D1522] overflow-hidden flex flex-col`}
              >
                {/* Device / WAP Tab Switcher */}
                <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#121D2E] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRightPanelTarget('csdc-sw');
                      }}
                      data-testid="task1-dev-tab-sw"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        rightPanelTarget === 'csdc-sw'
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-[#0B111A] text-slate-300 hover:text-white border border-slate-700'
                      }`}
                    >
                      <Server className="w-3.5 h-3.5" />
                      <span>CSDC-CORE-SW</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRightPanelTarget('csdc-rtr');
                      }}
                      data-testid="task1-dev-tab-rtr"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        rightPanelTarget === 'csdc-rtr'
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-[#0B111A] text-slate-300 hover:text-white border border-slate-700'
                      }`}
                    >
                      <Router className="w-3.5 h-3.5" />
                      <span>CSDC-GW-RTR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setRightPanelTarget('waps');
                      }}
                      data-testid="task1-dev-tab-waps"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        rightPanelTarget === 'waps'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0B111A] text-slate-300 hover:text-white border border-slate-700'
                      }`}
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      <span>WAP-A to WAP-D Wireless Config</span>
                    </button>
                  </div>

                  {rightPanelTarget !== 'waps' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyCliTranscript()}
                        data-testid="task1-copy-cli-btn"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 text-[11px] text-slate-300 hover:text-emerald-200 hover:border-emerald-500/60 cursor-pointer"
                      >
                        {cliCopied ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{cliCopied ? 'Copied!' : 'Copy CLI'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetDevice(rightPanelTarget)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 text-[11px] text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Device</span>
                      </button>
                    </div>
                  )}
                </div>

                {rightPanelTarget !== 'waps' ? (
                  <>
                    {/* Live Cisco IOS Mode Helper Strip */}
                    <div className="px-3.5 py-2 border-b border-slate-800 bg-[#0A111C] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="font-mono text-emerald-300 font-semibold">
                          {activeDevice.hostname}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-300">
                        {promptModeLabel}
                      </span>
                    </div>

                    {/* Terminal Scrollback */}
                    <div
                      ref={terminalScrollRef}
                      className="flex-1 min-h-[390px] max-h-[470px] overflow-y-auto p-4 bg-[#070C13] font-mono text-xs leading-relaxed space-y-1.5"
                      onClick={() => cliInputRef.current?.focus()}
                      data-testid="task1-cli-terminal"
                    >
                      {activeDevice.terminalLines.map((line, i) => (
                        <pre
                          key={i}
                          className={`whitespace-pre-wrap break-words font-mono ${
                            line.kind === 'prompt'
                              ? 'text-sky-300 font-semibold'
                              : line.kind === 'error'
                              ? 'text-rose-400'
                              : line.kind === 'success'
                              ? 'text-emerald-300'
                              : line.kind === 'info'
                              ? 'text-amber-200/90'
                              : 'text-slate-300'
                          }`}
                        >
                          {line.text}
                        </pre>
                      ))}
                    </div>

                    {/* CLI Input Bar */}
                    <form
                      onSubmit={handleSubmitCli}
                      className="px-3.5 py-2.5 border-t border-slate-800 bg-[#0C1420] flex items-center gap-2"
                    >
                      <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                        {getCliPrompt(activeDevice)}
                      </span>
                      <input
                        ref={cliInputRef}
                        type="text"
                        value={cliInput}
                        onChange={(e) => setCliInput(e.target.value)}
                        onKeyDown={handleCliKeyDown}
                        placeholder="Type Cisco IOS command (Tab to autocomplete, ? for help)..."
                        autoComplete="off"
                        spellCheck={false}
                        data-testid="task1-cli-input"
                        className="flex-1 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        <span>Run</span>
                        <CornerDownLeft className="w-3 h-3" />
                      </button>
                    </form>
                  </>
                ) : (
                  /* WAP-A to WAP-D WIRELESS CONFIGURATION GUI */
                  <div className="p-4 space-y-4 bg-[#0B121D]" data-testid="task1-wap-panel">
                    <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-700/40 text-xs text-amber-100 leading-relaxed flex items-start gap-2.5">
                      <Wifi className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold">
                          Activity C Wireless Security Requirements:
                        </strong>{' '}
                        Configure <strong>WPA2-PSK</strong> with a strong 8+ character passphrase,
                        a <strong>distinct Guest SSID</strong> (must NOT be &ldquo;Default&rdquo; or
                        the internal staff SSID{' '}
                        <code className="font-mono text-amber-300">{INTERNAL_STAFF_SSID}</code>),
                        and assign every Discovery Zone WAP to <strong>VLAN 40 (Visitor-WiFi)</strong>.
                        Lower TX Power along the North Glass Promenade to minimise harbourside RF bleed.
                      </div>
                    </div>

                    <div className="space-y-3">
                      {waps.map((wap) => {
                        const status = isWapHardened(wap);
                        return (
                          <div
                            key={wap.id}
                            className={`p-4 rounded-xl border space-y-3 ${
                              status.ok
                                ? 'bg-emerald-950/15 border-emerald-700/45'
                                : 'bg-[#121B28] border-slate-800'
                            }`}
                            data-testid={`wap-card-${wap.id}`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-display text-sm font-semibold text-slate-100">
                                  {wap.label}
                                </div>
                                <div className="text-[11px] text-slate-400">{wap.zones}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                {mode === 'study' && !status.ok && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFx.playClick();
                                      handleUpdateWap(wap.id, {
                                        ssid: 'CSDC-Visitor-FreeWiFi',
                                        securityMode: 'WPA2-PSK',
                                        passphrase: 'HarbourSpace2026!',
                                        assignedVlan: 40,
                                        txPower: 'Low',
                                      });
                                    }}
                                    className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-500/45 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                                  >
                                    Apply Study Baseline
                                  </button>
                                )}
                                <span
                                  className={`font-mono text-xs font-semibold ${
                                    status.ok ? 'text-emerald-300' : 'text-amber-300'
                                  }`}
                                >
                                  {status.ok ? '✓ SECURED' : 'ACTION NEEDED'}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                              <label className="space-y-1 lg:col-span-2">
                                <span className="block text-[11px] font-mono text-slate-400">
                                  Guest SSID
                                </span>
                                <input
                                  type="text"
                                  value={wap.ssid}
                                  onChange={(e) =>
                                    handleUpdateWap(wap.id, { ssid: e.target.value })
                                  }
                                  placeholder="e.g. CSDC-Visitor-FreeWiFi"
                                  className="w-full px-2.5 py-1.5 rounded-md bg-[#0A1019] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                                />
                              </label>

                              <label className="space-y-1">
                                <span className="block text-[11px] font-mono text-slate-400">
                                  Security
                                </span>
                                <select
                                  value={wap.securityMode}
                                  onChange={(e) =>
                                    handleUpdateWap(wap.id, {
                                      securityMode: e.target.value as SiteWapState['securityMode'],
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-md bg-[#0A1019] border border-slate-700 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                                >
                                  <option value="Disabled">Disabled (Open)</option>
                                  <option value="WEP">WEP (Legacy Weak)</option>
                                  <option value="WPA2-PSK">WPA2-PSK (AES)</option>
                                </select>
                              </label>

                              <label className="space-y-1">
                                <span className="block text-[11px] font-mono text-slate-400">
                                  VLAN
                                </span>
                                <select
                                  value={wap.assignedVlan}
                                  onChange={(e) =>
                                    handleUpdateWap(wap.id, {
                                      assignedVlan: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-md bg-[#0A1019] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                                >
                                  <option value={1}>VLAN 1</option>
                                  <option value={10}>VLAN 10</option>
                                  <option value={20}>VLAN 20</option>
                                  <option value={30}>VLAN 30</option>
                                  <option value={40}>VLAN 40</option>
                                </select>
                              </label>

                              <label className="space-y-1">
                                <span className="block text-[11px] font-mono text-slate-400">
                                  TX Power
                                </span>
                                <select
                                  value={wap.txPower}
                                  onChange={(e) =>
                                    handleUpdateWap(wap.id, {
                                      txPower: e.target.value as SiteWapState['txPower'],
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-md bg-[#0A1019] border border-slate-700 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                                >
                                  <option value="High">High (RF Bleed)</option>
                                  <option value="Medium">Medium</option>
                                  <option value="Low">Low (Contained)</option>
                                </select>
                              </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <label className="flex items-center gap-2 flex-1 min-w-[220px]">
                                <span className="text-[11px] font-mono text-slate-400 shrink-0 flex items-center gap-1">
                                  <Lock className="w-3 h-3" />
                                  <span>WPA2 Passphrase:</span>
                                </span>
                                <input
                                  type="text"
                                  value={wap.passphrase}
                                  onChange={(e) =>
                                    handleUpdateWap(wap.id, { passphrase: e.target.value })
                                  }
                                  placeholder="Min 8 chars (e.g. HarbourSpace2026!)"
                                  className="flex-1 px-2.5 py-1 rounded-md bg-[#0A1019] border border-slate-700 text-xs font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
                                />
                              </label>
                              <span
                                className={`text-[11px] font-mono ${
                                  status.ok ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {status.reason}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
            </div>
          </div>
        )}
      </main>

      {/* Beginner-Friendly Cisco IOS Quick Primer Modal */}
      {primerOpen && (
        <CiscoIosPrimerModal
          open={primerOpen}
          mode={mode}
          onClose={() => setPrimerOpen(false)}
          onStartGuidedWalkthrough={() => {
            setPrimerOpen(false);
            setActivityCLeftTab('objectives');
            setExpandedGuideId('csdc-obj-vlans');
            setRightPanelTarget('csdc-sw');
          }}
        />
      )}

      {/* 51-Mark Task 1 Examiner Debrief & Submission Modal */}
      {debriefOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#05080F]/88 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task1-debrief-title"
          data-testid="task1-debrief-modal"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h2
                    id="task1-debrief-title"
                    className="font-display text-lg font-bold text-slate-100"
                  >
                    Task 1 Mock Debrief · {evaluation.totalMarks} / 51 Marks
                  </h2>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-amber-300">
                      {evaluation.grade} ({evaluation.percent}%)
                    </span>
                    <span>· Elapsed {formatTimeRemaining(elapsedSeconds)}</span>
                    {studentId && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {cloudSaveStatus === 'saving'
                            ? 'Syncing to Tutor Console...'
                            : cloudSaveStatus === 'saved'
                            ? 'Synced to Tutor Console'
                            : cloudSaveStatus === 'error'
                            ? 'Saved Locally (Cloud retry needed)'
                            : 'Ready'}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDebriefOpen(false)}
                aria-label="Close Debrief"
                className="w-9 h-9 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* 4 Mark Breakdown Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#0D1522] border border-slate-800">
                  <div className="text-[11px] font-mono text-slate-400">Activity A · Risk</div>
                  <div className="mt-1 font-display text-2xl font-bold text-sky-300 tabular-nums">
                    {evaluation.activityA.marks}
                    <span className="text-sm text-slate-500">/18</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Band {evaluation.activityA.band} · {evaluation.activityA.validRowCount} risks
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0D1522] border border-slate-800">
                  <div className="text-[11px] font-mono text-slate-400">Activity B · Reqs</div>
                  <div className="mt-1 font-display text-2xl font-bold text-emerald-300 tabular-nums">
                    {evaluation.activityB.marks}
                    <span className="text-sm text-slate-500">/18</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Band {evaluation.activityB.band} · {evaluation.activityB.validRowCount} controls
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0D1522] border border-slate-800">
                  <div className="text-[11px] font-mono text-slate-400">Activity C · Packet</div>
                  <div className="mt-1 font-display text-2xl font-bold text-amber-300 tabular-nums">
                    {evaluation.activityC.marks}
                    <span className="text-sm text-slate-500">/9</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {evaluation.activityC.objectivesMetCount}/{evaluation.activityC.totalObjectives}{' '}
                    checks · {evaluation.activityC.probesPassedCount}/4 probes
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0D1522] border border-slate-800">
                  <div className="text-[11px] font-mono text-slate-400">Quality of Comm.</div>
                  <div className="mt-1 font-display text-2xl font-bold text-violet-300 tabular-nums">
                    {evaluation.qoc.marks}
                    <span className="text-sm text-slate-500">/6</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Vocab {evaluation.qoc.vocabularyMarks}/2 · Aud {evaluation.qoc.audienceMarks}/2 ·
                    Clarity {evaluation.qoc.clarityMarks}/2
                  </div>
                </div>
              </div>

              {/* Examiner Feedback */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-950/15 border border-emerald-800/40 space-y-2">
                  <div className="text-xs font-display font-semibold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Strengths Verified</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                    {[
                      ...evaluation.activityA.strengths,
                      ...evaluation.activityB.strengths,
                      ...(evaluation.activityC.marks >= 7
                        ? [
                            `Packet Tracer network lab verified (${evaluation.activityC.marks}/9 marks).`,
                          ]
                        : []),
                    ].length === 0 ? (
                      <li className="text-slate-400">
                        Add detailed entries across Activities A, B, and C to unlock verified
                        strengths.
                      </li>
                    ) : (
                      [
                        ...evaluation.activityA.strengths,
                        ...evaluation.activityB.strengths,
                        ...(evaluation.activityC.marks >= 7
                          ? [
                              `Packet Tracer network lab verified (${evaluation.activityC.marks}/9 marks).`,
                            ]
                          : []),
                      ].map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))
                    )}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-amber-950/15 border border-amber-800/40 space-y-2">
                  <div className="text-xs font-display font-semibold text-amber-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Next Steps for Full 51/51 Distinction</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                    {[
                      ...evaluation.activityA.improvements,
                      ...evaluation.activityB.improvements,
                      ...(evaluation.activityC.marks < 9
                        ? [
                            `Finish Activity C checks (${evaluation.activityC.objectivesMetCount}/${evaluation.activityC.totalObjectives} met).`,
                          ]
                        : []),
                      ...(evaluation.qoc.marks < 6 ? [evaluation.qoc.feedback] : []),
                    ].length === 0 ? (
                      <li className="text-emerald-300">
                        Outstanding Distinction-level work across every Task 1 criterion!
                      </li>
                    ) : (
                      [
                        ...evaluation.activityA.improvements,
                        ...evaluation.activityB.improvements,
                        ...(evaluation.activityC.marks < 9
                          ? [
                              `Finish Activity C checks (${evaluation.activityC.objectivesMetCount}/${evaluation.activityC.totalObjectives} met).`,
                            ]
                          : []),
                        ...(evaluation.qoc.marks < 6 ? [evaluation.qoc.feedback] : []),
                      ].map((imp, i) => <li key={i}>• {imp}</li>)
                    )}
                  </ul>
                </div>
              </div>

              {/* Print-to-PDF Submission Template Exports */}
              <div className="p-4 rounded-xl bg-[#0D1522] border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-display font-semibold text-sky-300">
                  <Shield className="w-4 h-4" />
                  <span>Outcomes for Submission (Print-to-PDF Ready Templates)</span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      const html = buildPrintableRiskAssessmentHtml({
                        identity: {
                          regNumber: candidateReg,
                          surname: candidateSurname,
                          firstInitial: candidateInitial,
                        },
                        risks,
                        evaluation,
                      });
                      triggerHtmlDownload(fileNames.riskAssessment, html);
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500/15 border border-sky-500/50 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {fileNames.riskAssessment}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      const html = buildPrintableRequirementsHtml({
                        identity: {
                          regNumber: candidateReg,
                          surname: candidateSurname,
                          firstInitial: candidateInitial,
                        },
                        risks,
                        requirements,
                        evaluation,
                      });
                      triggerHtmlDownload(fileNames.securityRequirements, html);
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/50 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {fileNames.securityRequirements}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDebriefOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Continue Improving Draft
                </button>
                <button
                  type="button"
                  onClick={handleResetAllTask1}
                  className="px-3.5 py-2 rounded-lg border border-rose-800/60 bg-rose-950/20 hover:border-rose-500 text-rose-200 text-xs font-medium cursor-pointer"
                >
                  Reset Task 1
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setDebriefOpen(false);
                  onExitToTitle();
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
