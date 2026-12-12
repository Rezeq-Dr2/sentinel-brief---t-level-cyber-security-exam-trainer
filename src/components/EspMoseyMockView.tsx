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
  FileText,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ESP_19601_META,
  ESP_TASK1_FINANCIALS,
  ESP_TASK1_STAFF,
  ESP_TASK1_WORK_ITEMS,
  ESP_TASK2_GROUP_FTP_RIGHTS,
  ESP_TASK2_STAFF_ACCOUNTS,
  ESP_TASK2_SWITCH_PORTS,
  ESP_TASK2_VLANS,
  ESP_TASK3_NETWORK_ZONES,
  ESP_TASK3_PROCESS_STEPS,
  ESP_TASK4_EXISTING_YORK_REQUIREMENTS,
  ESP_TASK4_NEW_YORK_REQUIREMENTS,
  ESP_TASK4A_FIREWALL_RULES,
  ESP_TASK4A_SWITCH_PORTS,
  ESP_TASK4B_BASELINE_EVIDENCE,
  EspStaffId,
  EspTask3ZoneSpec,
  EspTaskKey,
} from '../game/espMoseyData';
import {
  buildEspFinalReport,
  calculateEspTask1Financials,
  clearEspMoseyDraft,
  createInitialEspTask1State,
  createInitialEspTask2State,
  createInitialEspTask3State,
  createInitialEspTask4aState,
  createInitialEspTask4bState,
  evaluateEspTask1,
  evaluateEspTask2,
  evaluateEspTask3,
  evaluateEspTask4a,
  evaluateEspTask4b,
  getWorkItemTotalHours,
  isFtpAccountDisguised,
  loadEspMoseyDraft,
  permsEqual,
  runEspTask2Verification,
  saveEspMoseyDraft,
  EspTask1State,
  EspTask2State,
  EspTask3State,
  EspTask4aState,
  EspTask4bState,
} from '../game/espMoseyEngine';
import { FinalExamReport, GameMode, TLevelBand } from '../game/types';
import { formatCurrencyGbp, formatTimeRemaining } from '../game/scoring';
import { soundFx } from '../game/sound';
import { EspWarwickNetworkPlan } from './EspWarwickNetworkPlan';

interface EspMoseyMockViewProps {
  initialTask: EspTaskKey;
  mode: GameMode;
  studentId?: string;
  cloudSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  onSaveCloudDraft?: (
    taskId:
      | 'esp-19601-task1'
      | 'esp-19601-task2'
      | 'esp-19601-task3'
      | 'esp-19601-task4a'
      | 'esp-19601-task4b',
    elapsedSec: number,
    payload: Record<string, unknown>
  ) => void;
  onCompleteAttempt: (report: FinalExamReport, dossierText: string) => void;
  onExitToTitle: () => void;
}

interface CliLogLine {
  kind: 'prompt' | 'ok' | 'info' | 'err';
  text: string;
}

const TASK_ORDER: EspTaskKey[] = ['pretask', 'task1', 'task2', 'task3', 'task4a', 'task4b'];

function bandFromPct(pct: number): TLevelBand {
  if (pct >= 78) return 3;
  if (pct >= 50) return 2;
  if (pct >= 22) return 1;
  return 0;
}

export function EspMoseyMockView({
  initialTask,
  mode,
  studentId,
  cloudSaveStatus,
  onSaveCloudDraft,
  onCompleteAttempt,
  onExitToTitle,
}: EspMoseyMockViewProps) {
  const savedBundle = useMemo(() => loadEspMoseyDraft(), []);

  const [activeTask, setActiveTask] = useState<EspTaskKey>(initialTask);
  const [contextPinned, setContextPinned] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  // Elapsed clock per task
  const [elapsedByTask, setElapsedByTask] = useState<Record<string, number>>(
    () => savedBundle?.elapsedSecondsByTask ?? {}
  );

  // Pre-task checklist state
  const [pretaskChecks, setPretaskChecks] = useState<Record<number, boolean>>({});

  // Task 1–4b states
  const [task1, setTask1] = useState<EspTask1State>(
    () => savedBundle?.task1 ?? createInitialEspTask1State()
  );
  const [task2, setTask2] = useState<EspTask2State>(
    () => savedBundle?.task2 ?? createInitialEspTask2State()
  );
  const [task3, setTask3] = useState<EspTask3State>(
    () => savedBundle?.task3 ?? createInitialEspTask3State()
  );
  const [task4a, setTask4a] = useState<EspTask4aState>(
    () => savedBundle?.task4a ?? createInitialEspTask4aState()
  );
  const [task4b, setTask4b] = useState<EspTask4bState>(
    () => savedBundle?.task4b ?? createInitialEspTask4bState()
  );
  const [task4aLockedSnapshot, setTask4aLockedSnapshot] = useState<string | undefined>(
    () => savedBundle?.task4aLockedSnapshot
  );

  // Task 2 sub-tab inside the Bath faults studio
  const [task2Panel, setTask2Panel] = useState<'vlans' | 'wap' | 'ftp' | 'testlog'>('vlans');

  // Task 4a interactive Cisco IOS CLI mini-console
  const [cliMode, setCliMode] = useState<'user' | 'priv' | 'config' | 'if'>('user');
  const [cliInput, setCliInput] = useState<string>('');
  const [cliLog, setCliLog] = useState<CliLogLine[]>([
    {
      kind: 'info',
      text: 'Cisco IOS Software — DUR-HUB-SW1 (Task 4a Durham Branch Extension). Type "enable" or "?" to begin.',
    },
  ]);
  const cliScrollRef = useRef<HTMLDivElement | null>(null);

  // Summary modal after submitting a task
  const [submittedSummary, setSubmittedSummary] = useState<{
    taskKey: EspTaskKey;
    report: FinalExamReport;
    dossierText: string;
    breakdown: { label: string; score: string }[];
  } | null>(null);

  const meta = ESP_19601_META[activeTask];
  const currentElapsed = elapsedByTask[activeTask] ?? 0;
  const displayedClockSeconds =
    mode === 'mock' && meta.durationSeconds > 0
      ? Math.max(0, meta.durationSeconds - currentElapsed)
      : currentElapsed;

  // Tick timer for active task
  useEffect(() => {
    if (submittedSummary) return;
    const id = window.setInterval(() => {
      setElapsedByTask((prev) => ({
        ...prev,
        [activeTask]: (prev[activeTask] ?? 0) + 1,
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTask, submittedSummary]);

  // Auto-scroll CLI terminal when log updates
  useEffect(() => {
    if (cliScrollRef.current) {
      cliScrollRef.current.scrollTop = cliScrollRef.current.scrollHeight;
    }
  }, [cliLog]);

  // Live calculations & evaluations
  const task1Fin = useMemo(() => calculateEspTask1Financials(task1), [task1]);
  const task1Eval = useMemo(() => evaluateEspTask1(task1), [task1]);
  const task2Verify = useMemo(() => runEspTask2Verification(task2), [task2]);
  const task2Eval = useMemo(() => evaluateEspTask2(task2), [task2]);
  const task3Eval = useMemo(() => evaluateEspTask3(task3), [task3]);
  const task4aEval = useMemo(() => evaluateEspTask4a(task4a), [task4a]);
  const task4bEval = useMemo(() => evaluateEspTask4b(task4b), [task4b]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const handleSaveDraft = () => {
    soundFx.playClick();
    saveEspMoseyDraft({
      task1,
      task2,
      task3,
      task4a,
      task4b,
      task4aLockedSnapshot,
      elapsedSecondsByTask: elapsedByTask,
      updatedAtIso: new Date().toISOString(),
    });
    if (meta.scenarioId && onSaveCloudDraft) {
      const payloadMap: Record<string, Record<string, unknown>> = {
        'esp-19601-task1': { task1 },
        'esp-19601-task2': { task2 },
        'esp-19601-task3': { task3 },
        'esp-19601-task4a': { task4a },
        'esp-19601-task4b': { task4b },
      };
      onSaveCloudDraft(meta.scenarioId, currentElapsed, payloadMap[meta.scenarioId] ?? {});
    }
    showToast('Core ESP practice draft saved.');
  };

  const handleResetActiveTask = () => {
    soundFx.playClick();
    if (activeTask === 'task1') setTask1(createInitialEspTask1State());
    else if (activeTask === 'task2') setTask2(createInitialEspTask2State());
    else if (activeTask === 'task3') setTask3(createInitialEspTask3State());
    else if (activeTask === 'task4a') {
      setTask4a(createInitialEspTask4aState());
      setCliMode('user');
      setCliLog([
        {
          kind: 'info',
          text: 'Cisco IOS Software — DUR-HUB-SW1 reset. Type "enable" or "?" to begin.',
        },
      ]);
    } else if (activeTask === 'task4b') setTask4b(createInitialEspTask4bState());
    showToast(`${meta.taskLabel} workspace reset.`);
  };

  const handleCliSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cliInput.trim();
    if (!raw) return;
    setCliInput('');
    const low = raw.toLowerCase();
    const promptPrefix =
      cliMode === 'user'
        ? 'DUR-HUB-SW1>'
        : cliMode === 'priv'
          ? 'DUR-HUB-SW1#'
          : cliMode === 'config'
            ? 'DUR-HUB-SW1(config)#'
            : 'DUR-HUB-SW1(config-if)#';

    const nextLines: CliLogLine[] = [{ kind: 'prompt', text: `${promptPrefix} ${raw}` }];

    if (low === '?' || low === 'help') {
      nextLines.push({
        kind: 'info',
        text: 'Commands: enable (ena), conf t, vlan 45|55|65, int fa0/1 | int range fa0/6-24, switchport mode access, switchport access vlan 55, switchport port-security, switchport port-security maximum 1, switchport port-security mac-address sticky, shutdown, access-list 110 deny ip 10.45.65.0 0.0.0.255 10.45.15.0 0.0.0.255, end, write memory (wr), show run',
      });
    } else if (/^ena(ble)?$/.test(low)) {
      setCliMode('priv');
      nextLines.push({ kind: 'ok', text: '% Entered Privileged EXEC mode (DUR-HUB-SW1#).' });
    } else if (/^conf(ig(ure)?)?\s+t(erm(inal)?)?$/.test(low)) {
      if (cliMode === 'user') {
        nextLines.push({
          kind: 'err',
          text: '% Must enter privileged EXEC first: type "enable" before "conf t".',
        });
      } else {
        setCliMode('config');
        nextLines.push({
          kind: 'ok',
          text: 'Enter configuration commands, one per line. Entered Global Configuration mode.',
        });
      }
    } else if (low === 'end') {
      setCliMode('priv');
      nextLines.push({ kind: 'info', text: '% Returned to Privileged EXEC mode.' });
    } else if (low === 'exit') {
      if (cliMode === 'if') setCliMode('config');
      else if (cliMode === 'config') setCliMode('priv');
      else setCliMode('user');
      nextLines.push({ kind: 'info', text: '% Exited current mode.' });
    } else if (/^vlan\s+\d+/.test(low)) {
      if (cliMode !== 'config' && cliMode !== 'if') {
        nextLines.push({
          kind: 'err',
          text: '% Enter Global Configuration mode ("conf t") before creating VLANs.',
        });
      } else {
        setCliMode('config');
        nextLines.push({ kind: 'ok', text: `% Created/selected ${raw.toUpperCase()} on DUR-HUB-SW1.` });
        setTask4a((prev) => ({ ...prev, cliCommandsExecuted: [...prev.cliCommandsExecuted, raw] }));
      }
    } else if (/^int(erface)?\s+/.test(low)) {
      if (cliMode !== 'config' && cliMode !== 'if') {
        nextLines.push({
          kind: 'err',
          text: '% Enter Global Configuration mode ("conf t") before selecting an interface.',
        });
      } else {
        setCliMode('if');
        nextLines.push({ kind: 'ok', text: `% Entered Interface Configuration mode (${raw}).` });
        setTask4a((prev) => ({ ...prev, cliCommandsExecuted: [...prev.cliCommandsExecuted, raw] }));
      }
    } else if (
      /^sw(i(tchport)?)?\s+/.test(low) ||
      /^shu(tdown)?$/.test(low) ||
      /^no\s+shu(tdown)?$/.test(low)
    ) {
      if (cliMode !== 'if') {
        nextLines.push({
          kind: 'err',
          text: '% Select an interface first (e.g. "int fa0/1" or "int range fa0/6-24").',
        });
      } else {
        nextLines.push({ kind: 'ok', text: `% Applied interface command: ${raw}` });
        setTask4a((prev) => ({ ...prev, cliCommandsExecuted: [...prev.cliCommandsExecuted, raw] }));
      }
    } else if (/^(ip\s+)?access-list\s+/.test(low) || /^ip\s+access-group\s+/.test(low)) {
      if (cliMode !== 'config' && cliMode !== 'if') {
        nextLines.push({
          kind: 'err',
          text: '% Enter Global Configuration mode ("conf t") to apply firewall/ACL rules.',
        });
      } else {
        nextLines.push({ kind: 'ok', text: `% Firewall/ACL rule accepted: ${raw}` });
        setTask4a((prev) => ({ ...prev, cliCommandsExecuted: [...prev.cliCommandsExecuted, raw] }));
      }
    } else if (/^(wr(i(te)?)?(\s+mem(ory)?)?|copy\s+run(ning-config)?\s+start(up-config)?)$/.test(low)) {
      if (cliMode === 'user') {
        nextLines.push({ kind: 'err', text: '% Enter Privileged EXEC ("enable") to save configuration.' });
      } else {
        setCliMode('priv');
        nextLines.push({ kind: 'ok', text: 'Building configuration... [OK] Saved to NVRAM.' });
        setTask4a((prev) => ({ ...prev, cliCommandsExecuted: [...prev.cliCommandsExecuted, raw] }));
      }
    } else if (/^sh(o(w)?)?\s+run/.test(low)) {
      nextLines.push({
        kind: 'info',
        text: `Logged hardening commands (${task4a.cliCommandsExecuted.length}): ${
          task4a.cliCommandsExecuted.join(' | ') || 'None applied yet.'
        }`,
      });
    } else {
      nextLines.push({
        kind: 'err',
        text: `% Unrecognised command "${raw}". Type "?" for valid Durham switch/ACL commands.`,
      });
    }

    setCliLog((prev) => [...prev, ...nextLines]);
  };

  const handleSubmitActiveTask = () => {
    if (!meta.scenarioId) return;
    soundFx.playPhaseAdvance();

    let report: FinalExamReport;
    let dossierText = '';
    let breakdown: { label: string; score: string }[] = [];

    if (activeTask === 'task1') {
      const p1 = Math.round((task1Eval.scheduleMarks / 6) * 100);
      const p2 = Math.round((task1Eval.financialMarks / 4) * 100);
      const p3 = Math.round((task1Eval.rationaleMarks / 8) * 100);
      report = buildEspFinalReport({
        scenarioId: 'esp-19601-task1',
        mode,
        marks: task1Eval.marks,
        maxMarks: 18,
        subPercents: [p1, p2, p3],
        subBands: [bandFromPct(p1), bandFromPct(p2), bandFromPct(p3)],
        elapsedSeconds: currentElapsed,
        strengths: task1Eval.strengths,
        improvements: task1Eval.improvements,
      });
      breakdown = [
        { label: 'Gantt Schedule, Staff Fit & Dependencies', score: `${task1Eval.scheduleMarks} / 6` },
        { label: 'Scope Assumptions & Financial Feasibility', score: `${task1Eval.financialMarks} / 4` },
        { label: 'Planning Rationale (4 Criteria)', score: `${task1Eval.rationaleMarks} / 8` },
      ];
      dossierText = [
        'CORE ESP PRACTICE MOCK (SERIES A) — TASK 1: PLANNING A SECURITY PROJECT (BRAMWELL & CREST · MANCHESTER)',
        `Score: ${task1Eval.marks} / 18 (${report.overallPercent}% · ${report.grade})`,
        `Mode: ${mode.toUpperCase()} · Elapsed: ${formatTimeRemaining(currentElapsed)}`,
        '',
        '--- FINANCIAL SUMMARY ---',
        `Scope: ${task1.minorMeasuresCount} minor measures, ${task1.majorMeasuresCount} major measures (${task1.majorWarrantyOption}, 24h SLA=${task1.include24hSla}), ${task1.minorFaultsCount} minor faults, ${task1.majorFaultsCount} major faults, ${task1.simulatedAttacksCount} simulated attacks, ${task1.pmWorkingDays} PM days`,
        `Staff Subtotal: ${formatCurrencyGbp(task1Fin.staffSubtotal)} | Total One-Off Project Cost: ${formatCurrencyGbp(task1Fin.oneOffProjectCost)} | Ongoing Annual: ${formatCurrencyGbp(task1Fin.annualOngoingCost)}`,
        ...task1Fin.yearlyForecast.map(
          (y) =>
            `Year ${y.year}: Income ${formatCurrencyGbp(y.income)} | Costs ${formatCurrencyGbp(y.totalCosts)} | Net Profit ${formatCurrencyGbp(y.netProfit)} (3-Yr Delta vs Baseline: ${formatCurrencyGbp(y.cumulativeProfitDeltaVsBaseline)})`
        ),
        '',
        '--- STAFF ALLOCATION & GANTT ---',
        ...ESP_TASK1_WORK_ITEMS.map((item) => {
          const s = task1.schedule[item.id];
          const staff = ESP_TASK1_STAFF.find((st) => st.id === s?.staffId);
          return `W${s?.week ?? 1} | ${staff?.name ?? 'Unassigned'} (${getWorkItemTotalHours(item, task1)}h) — ${item.title}`;
        }),
        '',
        '--- PLANNING RATIONALE ---',
        `1. Task Order & Dependencies:\n${task1.rationaleDependencies || '(Blank)'}`,
        `2. Staff Allocation:\n${task1.rationaleStaffAllocation || '(Blank)'}`,
        `3. Risks & Benefits:\n${task1.rationaleRisksBenefits || '(Blank)'}`,
        `4. Timings & 3-Year Cost/Profit Impact:\n${task1.rationaleTimingCost || '(Blank)'}`,
      ].join('\n');
    } else if (activeTask === 'task2') {
      const p1 = Math.round((task2Eval.networkFixMarks / 14) * 100);
      const p2 = Math.round((task2Eval.testLogMarks / 7) * 100);
      report = buildEspFinalReport({
        scenarioId: 'esp-19601-task2',
        mode,
        marks: task2Eval.marks,
        maxMarks: 21,
        subPercents: [p1, p2, Math.round((task2Eval.marks / 21) * 100)],
        subBands: [bandFromPct(p1), bandFromPct(p2), task2Eval.band],
        elapsedSeconds: currentElapsed,
        strengths: task2Eval.strengths,
        improvements: task2Eval.improvements,
      });
      breakdown = [
        { label: 'Network Fault Remediation (VLANs, WAP, HTTPS, FTP)', score: `${task2Eval.networkFixMarks} / 14` },
        { label: '4-Column Test Log Documentation', score: `${task2Eval.testLogMarks} / 7` },
      ];
      dossierText = [
        'CORE ESP PRACTICE MOCK (SERIES A) — TASK 2: IDENTIFYING & FIXING SECURITY DEFECTS (BATH BRANCH)',
        `Score: ${task2Eval.marks} / 21 (${report.overallPercent}% · ${report.grade})`,
        '',
        '--- VERIFICATION SUMMARY ---',
        ...task2Verify.checks.map((c) => `[${c.passed ? 'PASS' : 'FAIL'}] ${c.label}: ${c.detail}`),
        '',
        '--- FTP ACCOUNTS & RBAC ---',
        ...ESP_TASK2_STAFF_ACCOUNTS.map((acc) => {
          const cfg = task2.ftpAccounts[acc.id];
          const p = cfg.perms;
          return `${acc.realStaffName} (${acc.group}) -> User: ${cfg.username} | Group: ${cfg.groupCode} | Perms: W=${p.write} R=${p.read} D=${p.delete} Rn=${p.rename} L=${p.list}`;
        }),
        '',
        '--- 4-COLUMN TEST LOG ---',
        ...task2.testLogRows.map(
          (r, i) =>
            `Row ${i + 1}: Test="${r.description}" | Expected="${r.expectedOutcome}" | Actual="${r.actualOutcome}" | Actions="${r.commentsAndActions}"`
        ),
      ].join('\n');
    } else if (activeTask === 'task3') {
      const p1 = Math.round((task3Eval.coverageMarks / 8) * 100);
      const p2 = Math.round((task3Eval.technicalDepthMarks / 6) * 100);
      const p3 = Math.round((task3Eval.qocMarks / 4) * 100);
      report = buildEspFinalReport({
        scenarioId: 'esp-19601-task3',
        mode,
        marks: task3Eval.marks,
        maxMarks: 18,
        subPercents: [p1, p2, p3],
        subBands: [bandFromPct(p1), bandFromPct(p2), bandFromPct(p3)],
        elapsedSeconds: currentElapsed,
        strengths: task3Eval.strengths,
        improvements: task3Eval.improvements,
      });
      breakdown = [
        { label: 'Internal & Outside-Building Threat Coverage', score: `${task3Eval.coverageMarks} / 8` },
        { label: 'Technical Control Depth (Third-Party Ready)', score: `${task3Eval.technicalDepthMarks} / 6` },
        { label: 'Quality of Communication (QoC)', score: `${task3Eval.qocMarks} / 4` },
      ];
      dossierText = [
        'CORE ESP PRACTICE MOCK (SERIES A) — TASK 3: DESIGNING A SECURITY SOLUTION (BATH VISITOR HUB & ABBEY TERRACE CAFÉ)',
        `Score: ${task3Eval.marks} / 18 (${report.overallPercent}% · ${report.grade})`,
        '',
        '--- 3-COLUMN SECURITY PLAN ---',
        ...task3.rows.map(
          (r, i) =>
            `[${i + 1}] Area: ${r.areaOfRisk}\n    Action: ${r.actionToReduceRisk}\n    Further details: ${r.furtherDetails}`
        ),
      ].join('\n');
    } else if (activeTask === 'task4a') {
      const p1 = Math.round(((task4aEval.topologyMarks + task4aEval.unauthDeviceMarks) / 11) * 100);
      const p2 = Math.round((task4aEval.firewallMarks / 5) * 100);
      const p3 = Math.round(((task4aEval.ipAndScaleMarks + task4aEval.cliMarks) / 7) * 100);
      report = buildEspFinalReport({
        scenarioId: 'esp-19601-task4a',
        mode,
        marks: task4aEval.marks,
        maxMarks: 23,
        subPercents: [p1, p2, p3],
        subBands: [bandFromPct(p1), bandFromPct(p2), bandFromPct(p3)],
        elapsedSeconds: currentElapsed,
        strengths: task4aEval.strengths,
        improvements: task4aEval.improvements,
      });
      breakdown = [
        { label: 'Dedicated Switch Topology', score: `${task4aEval.topologyMarks} / 6` },
        { label: 'Preventing Unauthorised Devices', score: `${task4aEval.unauthDeviceMarks} / 5` },
        { label: 'Firewall Threat Protection', score: `${task4aEval.firewallMarks} / 5` },
        { label: 'Secure IP Addressing & Scalability', score: `${task4aEval.ipAndScaleMarks} / 4` },
        { label: 'Cisco IOS CLI Hardening Lab', score: `${task4aEval.cliMarks} / 3` },
      ];
      // Lock read-only snapshot for Task 4b!
      setTask4aLockedSnapshot(task4aEval.readOnlySummary);
      saveEspMoseyDraft({
        task1,
        task2,
        task3,
        task4a,
        task4b,
        task4aLockedSnapshot: task4aEval.readOnlySummary,
        elapsedSecondsByTask: elapsedByTask,
        updatedAtIso: new Date().toISOString(),
      });
      dossierText = [
        'CORE ESP PRACTICE MOCK (SERIES A) — TASK 4A: DEVELOPING A NETWORK SOLUTION (DURHAM BRANCH)',
        `Score: ${task4aEval.marks} / 23 (${report.overallPercent}% · ${report.grade})`,
        '',
        task4aEval.readOnlySummary,
      ].join('\n');
    } else {
      const p1 = Math.round((task4bEval.meetsReqMarks / 4) * 100);
      const p2 = Math.round((task4bEval.furtherDevMarks / 3) * 100);
      const p3 = Math.round((task4bEval.evidenceCitationMarks / 2) * 100);
      report = buildEspFinalReport({
        scenarioId: 'esp-19601-task4b',
        mode,
        marks: task4bEval.marks,
        maxMarks: 9,
        subPercents: [p1, p2, p3],
        subBands: [bandFromPct(p1), bandFromPct(p2), bandFromPct(p3)],
        elapsedSeconds: currentElapsed,
        strengths: task4bEval.strengths,
        improvements: task4bEval.improvements,
      });
      breakdown = [
        { label: 'Judgements on Meeting Requirements', score: `${task4bEval.meetsReqMarks} / 4` },
        { label: 'Further Development Proposals', score: `${task4bEval.furtherDevMarks} / 3` },
        { label: 'Specific Task 4a Examples & Rationale', score: `${task4bEval.evidenceCitationMarks} / 2` },
      ];
      dossierText = [
        'CORE ESP PRACTICE MOCK (SERIES A) — TASK 4B: REFLECTIVE EVALUATION (DURHAM HANDOVER)',
        `Score: ${task4bEval.marks} / 9 (${report.overallPercent}% · ${report.grade})`,
        '',
        '--- 1. HOW WELL THE TASK 4A SOLUTION MEETS SECURITY REQUIREMENTS ---',
        task4b.meetsRequirementsReview || '(Blank)',
        '',
        '--- 2. HOW THE SOLUTION COULD BE FURTHER DEVELOPED ---',
        task4b.furtherDevelopmentReview || '(Blank)',
      ].join('\n');
    }

    onCompleteAttempt(report, dossierText);
    setSubmittedSummary({ taskKey: activeTask, report, dossierText, breakdown });
  };

  const handleDownloadScript = (dossierText: string, taskKey: EspTaskKey) => {
    const blob = new Blob([dossierText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ESP_Practice_${taskKey}_${studentId || 'Candidate'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddTask3ZoneRow = (zone: EspTask3ZoneSpec) => {
    soundFx.playClick();
    setTask3((prev) => ({
      rows: [
        ...prev.rows,
        {
          id: `sp-${Date.now()}`,
          areaOfRisk: zone.name,
          actionToReduceRisk: '',
          furtherDetails: '',
        },
      ],
    }));
    showToast(`Added "${zone.name}" row to your Security Plan.`);
  };

  const currentTaskIdx = TASK_ORDER.indexOf(activeTask);
  const nextTaskKey =
    currentTaskIdx >= 0 && currentTaskIdx < TASK_ORDER.length - 1
      ? TASK_ORDER[currentTaskIdx + 1]
      : null;

  return (
    <div
      data-testid="esp-mosey-workspace"
      className="min-h-screen w-full bg-[#0B111A] text-slate-100 flex flex-col"
    >
      {/* STICKY EXAM WORKSPACE HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0D1522]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onExitToTitle();
              }}
              data-testid="esp-exit-to-hub-btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Hub</span>
            </button>
            <div className="min-w-0 truncate">
              <div className="text-xs font-semibold text-slate-100 truncate">
                Core ESP Practice · Bramwell &amp; Crest Heritage Ltd
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {meta.taskLabel}: {meta.title} · {meta.maxMarks > 0 ? `${meta.maxMarks} marks` : 'Pre-Release'}
              </div>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono tabular-nums ${
                mode === 'mock'
                  ? 'border-amber-500/45 bg-amber-500/10 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-sky-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimeRemaining(displayedClockSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setContextPinned((v) => !v);
              }}
              data-testid="toggle-exam-context-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                contextPinned
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {contextPinned ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Exam Context</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              data-testid="esp-save-draft-btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-emerald-400 text-slate-200 hover:text-emerald-200 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save</span>
            </button>

            {meta.maxMarks > 0 && (
              <button
                type="button"
                onClick={handleSubmitActiveTask}
                data-testid="esp-submit-task-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Mark {meta.taskLabel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Task Switcher Sub-Bar */}
        <div className="border-t border-slate-800/80 bg-[#0A101A]">
          <div className="max-w-[1440px] mx-auto px-4 md:px-6 flex items-center gap-1 overflow-x-auto py-1.5">
            {TASK_ORDER.map((tk) => {
              const m = ESP_19601_META[tk];
              const isCurrent = activeTask === tk;
              return (
                <button
                  key={tk}
                  type="button"
                  data-testid={`esp-tab-${tk}`}
                  onClick={() => {
                    soundFx.playClick();
                    setActiveTask(tk);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  {m.taskLabel}
                  {m.maxMarks > 0 ? ` (${m.maxMarks} marks)` : ' (Brief)'}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs shadow-lg">
          {toast}
        </div>
      )}

      {/* MAIN SPLIT STAGE: WORKSPACE (LEFT) + PINNED OFFICIAL EXAM CONTEXT (RIGHT) */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT WORKSPACE COLUMN */}
        <div className={contextPinned ? 'xl:col-span-8 space-y-5 min-w-0' : 'xl:col-span-12 space-y-5 min-w-0'}>
          {/* =============================================================== */}
          {/* PRE-TASK VIEW (W88864A)                                         */}
          {/* =============================================================== */}
          {activeTask === 'pretask' && (
            <section data-testid="esp-pretask-panel" className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-sky-300">
                      {meta.paperCode} · {meta.durationLabel}
                    </div>
                    <h1 className="font-display text-2xl font-bold text-slate-50 mt-1">
                      Pre-task: Travel &amp; Tourism Industry Familiarisation
                    </h1>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTask('task1')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Begin Task 1: Project Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {meta.briefParagraphs.map((p, idx) => (
                  <p key={idx} className="text-sm text-slate-300 leading-relaxed">
                    {p}
                  </p>
                ))}

                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    4 Research Pillars to Investigate Before Task 1 (Check off as you prepare)
                  </h2>
                  {meta.activityBullets.map((b, idx) => {
                    const checked = Boolean(pretaskChecks[idx]);
                    return (
                      <label
                        key={idx}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'border-emerald-500/45 bg-emerald-500/10'
                            : 'border-slate-800 bg-[#0C1421] hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setPretaskChecks((prev) => ({ ...prev, [idx]: e.target.checked }))
                          }
                          className="mt-0.5 accent-emerald-500"
                        />
                        <span className="text-xs text-slate-200 leading-relaxed">{b}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Overview Roadmap of All 5 Assessed Core ESP Practice Tasks */}
              <div className="rounded-xl border border-slate-800 bg-[#0F1725] p-5 space-y-3">
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Full Bramwell &amp; Crest Practice Sequence (Total: 89 Marks · 14.5 Hours)
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(['task1', 'task2', 'task3', 'task4a', 'task4b'] as EspTaskKey[]).map((tk) => {
                    const m = ESP_19601_META[tk];
                    return (
                      <button
                        key={tk}
                        type="button"
                        onClick={() => setActiveTask(tk)}
                        className="text-left p-4 rounded-lg border border-slate-800 bg-[#121C2C] hover:border-sky-400/70 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-mono text-sky-300">
                            <span>{m.taskLabel} · {m.maxMarks} marks</span>
                            <span className="text-slate-400">{m.durationLabel}</span>
                          </div>
                          <div className="font-display text-sm font-semibold text-slate-100 mt-1">
                            {m.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{m.branch}</div>
                        </div>
                        <span className="text-xs text-sky-300 font-medium inline-flex items-center gap-1">
                          <span>Open {m.taskLabel}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* TASK 1 VIEW: PLANNING A SECURITY PROJECT (ESP-M1 · 18 MARKS)    */}
          {/* =============================================================== */}
          {activeTask === 'task1' && (
            <section data-testid="esp-task1-panel" className="space-y-5">
              {/* Exercise 1A: Scope, Assumptions & Options */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      1. Project Scope, Warranty Options &amp; 7-Week Targets
                    </h2>
                    <p className="text-xs text-slate-400">
                      Minimum planning floor (ESP-M1 Brief): ≥3 major &amp; ≥4 minor security upgrades, ≥3 major &amp; ≥4 minor faults, 3 simulated attacks.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetActiveTask}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Task 1</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {(
                    [
                      ['minorMeasuresCount', 'Minor Measures (≥4)', 1, 10],
                      ['majorMeasuresCount', 'Major Measures (≥3)', 1, 8],
                      ['minorFaultsCount', 'Minor Faults (≥4)', 1, 10],
                      ['majorFaultsCount', 'Major Faults (≥3)', 1, 8],
                      ['simulatedAttacksCount', 'Sim Attacks (3)', 1, 6],
                      ['pmWorkingDays', 'PM Days (7w≈35)', 1, 52],
                    ] as const
                  ).map(([field, label, min, max]) => (
                    <label key={field} className="block space-y-1">
                      <span className="text-[11px] text-slate-400 block">{label}</span>
                      <input
                        type="number"
                        min={min}
                        max={max}
                        value={task1[field]}
                        onChange={(e) =>
                          setTask1((prev) => ({
                            ...prev,
                            [field]: Math.max(min, Number(e.target.value) || min),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0A101A] border border-slate-700 text-sm font-mono text-slate-100 tabular-nums"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Major Measure Warranty:</span>
                    <button
                      type="button"
                      onClick={() => setTask1((p) => ({ ...p, majorWarrantyOption: 'option1' }))}
                      className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                        task1.majorWarrantyOption === 'option1'
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Option 1 · £2,800 (1-yr)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTask1((p) => ({ ...p, majorWarrantyOption: 'option2' }))}
                      className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                        task1.majorWarrantyOption === 'option2'
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Option 2 · £4,900 (2-yr)
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={task1.include24hSla}
                      onChange={(e) =>
                        setTask1((p) => ({ ...p, include24hSla: e.target.checked }))
                      }
                      className="accent-sky-500"
                    />
                    <span>Include 24/7 Priority SLA (+£300 per major upgrade)</span>
                  </label>
                </div>
              </div>

              {/* Exercise 1B: 16-Task Interactive Gantt & Staff Allocation */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      2. Interactive Gantt Schedule &amp; Staff Allocation (16 Tasks · Weeks 1–7)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Match each task to the specialist with the right skills and hourly rate. Qualified staff work 35h/wk; Apprentice Sam works 28h/wk (4 days).
                    </p>
                  </div>
                  <span className="text-xs font-mono text-sky-300 tabular-nums">
                    Total Work: {task1Fin.totalProjectHours}h
                  </span>
                </div>

                {/* Live Dependency & Capacity Alerts (Study Mode) */}
                {mode === 'study' &&
                  (task1Fin.dependencyViolations.length > 0 ||
                    task1Fin.weeklyOverloads.length > 0) && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1 text-xs text-amber-200">
                      {task1Fin.dependencyViolations.slice(0, 3).map((v, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>Dependency alert: {v}</span>
                        </div>
                      ))}
                      {task1Fin.weeklyOverloads.slice(0, 3).map((o, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            Capacity alert: {o.staffName} has {o.hours}h in Week {o.week} (max{' '}
                            {o.limit}h/week).
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-2 pr-3">Key Task</th>
                        <th className="py-2 px-2 text-right">Hrs</th>
                        <th className="py-2 px-2">Assigned Staff</th>
                        <th className="py-2 px-2">Week</th>
                        <th className="py-2 pl-2 min-w-[140px]">Gantt (W1–W7)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {ESP_TASK1_WORK_ITEMS.map((item) => {
                        const entry = task1.schedule[item.id] ?? { staffId: 'claire', week: 1 };
                        const hrs = getWorkItemTotalHours(item, task1);
                        const staffObj =
                          ESP_TASK1_STAFF.find((s) => s.id === entry.staffId) ?? ESP_TASK1_STAFF[0];
                        return (
                          <tr key={item.id} className="hover:bg-slate-900/50">
                            <td className="py-2 pr-3 text-slate-200">
                              <div className="font-medium leading-snug">{item.title}</div>
                              {mode === 'study' && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {item.studyTip}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                              {hrs}h
                            </td>
                            <td className="py-2 px-2">
                              <select
                                aria-label={`Assign staff for ${item.title}`}
                                value={entry.staffId}
                                onChange={(e) =>
                                  setTask1((prev) => ({
                                    ...prev,
                                    schedule: {
                                      ...prev.schedule,
                                      [item.id]: {
                                        ...entry,
                                        staffId: e.target.value as EspStaffId,
                                      },
                                    },
                                  }))
                                }
                                className="px-2 py-1 rounded bg-[#0A101A] border border-slate-700 text-xs text-slate-100"
                              >
                                {ESP_TASK1_STAFF.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.name} (£{st.hourlyRate}/h)
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2">
                              <select
                                aria-label={`Schedule week for ${item.title}`}
                                value={entry.week}
                                onChange={(e) =>
                                  setTask1((prev) => ({
                                    ...prev,
                                    schedule: {
                                      ...prev.schedule,
                                      [item.id]: {
                                        ...entry,
                                        week: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
                                      },
                                    },
                                  }))
                                }
                                className="px-2 py-1 rounded bg-[#0A101A] border border-slate-700 text-xs font-mono text-slate-100"
                              >
                                {[1, 2, 3, 4, 5, 6, 7].map((w) => (
                                  <option key={w} value={w}>
                                    W{w}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 pl-2">
                              <div className="grid grid-cols-7 gap-0.5">
                                {[1, 2, 3, 4, 5, 6, 7].map((w) => (
                                  <div
                                    key={w}
                                    className="h-4 rounded-xs bg-slate-900/90 border border-slate-800/80"
                                    style={
                                      entry.week === w
                                        ? {
                                            backgroundColor: staffObj.colourHex,
                                            borderColor: staffObj.colourHex,
                                          }
                                        : undefined
                                    }
                                    title={entry.week === w ? `${staffObj.name} · ${hrs}h` : `W${w}`}
                                  />
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Exercise 1C: Official Staff Costs & 3-Year Profit Forecast */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Live Staff Costs Table (Matches Excel Template)
                  </h3>
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-1.5 text-left">Staff</th>
                        <th className="py-1.5 text-right">Hours</th>
                        <th className="py-1.5 text-right">Rate</th>
                        <th className="py-1.5 text-right">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                      {ESP_TASK1_STAFF.map((st) => (
                        <tr key={st.id}>
                          <td className="py-2 font-sans text-slate-200 flex items-center gap-2">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: st.colourHex }}
                            />
                            <span>{st.name}</span>
                          </td>
                          <td className="py-2 text-right text-slate-200">
                            {task1Fin.staffHours[st.id]}
                          </td>
                          <td className="py-2 text-right text-slate-400">
                            £{st.hourlyRate.toFixed(2)}
                          </td>
                          <td className="py-2 text-right text-slate-100">
                            {formatCurrencyGbp(task1Fin.staffCosts[st.id])}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-slate-700 font-semibold text-sky-300">
                        <td className="py-2 font-sans" colSpan={3}>
                          Staff Subtotal
                        </td>
                        <td className="py-2 text-right">
                          {formatCurrencyGbp(task1Fin.staffSubtotal)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="pt-2 border-t border-slate-800 space-y-1 text-xs text-slate-300 font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-400">Consultancy Base + Training:</span>
                      <span>
                        {formatCurrencyGbp(
                          ESP_TASK1_FINANCIALS.consultancyBaseFee +
                            ESP_TASK1_FINANCIALS.staffTrainingAndDowntime
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-400">Security Measures + SLA + PM:</span>
                      <span>
                        {formatCurrencyGbp(
                          task1Fin.measuresCost + task1Fin.slaCost + task1Fin.pmCost
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-amber-300 font-semibold pt-1">
                      <span className="font-sans">Total One-Off Project Cost:</span>
                      <span>{formatCurrencyGbp(task1Fin.oneOffProjectCost)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    3-Year Affordability &amp; Profit Forecast
                  </h3>
                  <p className="text-xs text-slate-400">
                    Baseline Annual Profit (No Project):{' '}
                    <strong className="text-slate-200 font-mono">
                      {formatCurrencyGbp(task1Fin.baselineAnnualProfit)}/yr
                    </strong>{' '}
                    · Ongoing Security Costs:{' '}
                    <strong className="text-slate-200 font-mono">
                      {formatCurrencyGbp(task1Fin.annualOngoingCost)}/yr
                    </strong>
                  </p>
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-1.5 text-left">Year</th>
                        <th className="py-1.5 text-right">Income</th>
                        <th className="py-1.5 text-right">Total Costs</th>
                        <th className="py-1.5 text-right">Net Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {task1Fin.yearlyForecast.map((y) => (
                        <tr key={y.year}>
                          <td className="py-2 text-slate-200">
                            Year {y.year}{' '}
                            <span className="text-slate-500">
                              ({y.year === 1 ? '+3.5%' : y.year === 2 ? '+6.0%' : '+11.0%'})
                            </span>
                          </td>
                          <td className="py-2 text-right text-slate-200">
                            {formatCurrencyGbp(y.income)}
                          </td>
                          <td className="py-2 text-right text-slate-400">
                            {formatCurrencyGbp(y.totalCosts)}
                          </td>
                          <td
                            className={`py-2 text-right font-semibold ${
                              y.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {formatCurrencyGbp(y.netProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="pt-2 border-t border-slate-800 text-xs flex items-center justify-between">
                    <span className="text-slate-400">3-Year Cumulative Profit vs Baseline:</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        task1Fin.yearlyForecast[2].cumulativeProfitDeltaVsBaseline >= 0
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {task1Fin.yearlyForecast[2].cumulativeProfitDeltaVsBaseline >= 0 ? '+' : ''}
                      {formatCurrencyGbp(
                        task1Fin.yearlyForecast[2].cumulativeProfitDeltaVsBaseline
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Exercise 1D: Written Planning Rationale */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-50">
                    3. Project Plan Rationale (ESP-M1 Assessment Criteria)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Explain and justify your notable planning decisions across all four practice criteria.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-200">
                      Task Order, Dependencies &amp; Prerequisites
                    </span>
                    <textarea
                      rows={4}
                      value={task1.rationaleDependencies}
                      onChange={(e) =>
                        setTask1((p) => ({ ...p, rationaleDependencies: e.target.value }))
                      }
                      placeholder="Explain why discovery audits/scans run first, why consolidation gates implementation, and why fault resolution precedes simulated attacks..."
                      className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-200">
                      Allocation of Tasks to Staff (Skills, Rates &amp; Apprentice)
                    </span>
                    <textarea
                      rows={4}
                      value={task1.rationaleStaffAllocation}
                      onChange={(e) =>
                        setTask1((p) => ({ ...p, rationaleStaffAllocation: e.target.value }))
                      }
                      placeholder="Justify how Claire (£85/h), Tariq (£68/h), Freya (£56/h), and apprentice Sam (£16/h, 4 days/28h max) were matched to tasks..."
                      className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-200">
                      Potential Benefits &amp; Project Risks Considered
                    </span>
                    <textarea
                      rows={4}
                      value={task1.rationaleRisksBenefits}
                      onChange={(e) =>
                        setTask1((p) => ({ ...p, rationaleRisksBenefits: e.target.value }))
                      }
                      placeholder="Address Claire’s first project with the squad, apprentice supervision, cover Option 1 vs 2 & 24/7 SLA, visitor trust, compliance & regional expansion..."
                      className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-200">
                      Impact on Final Timings (7 Weeks) &amp; 3-Year Profitability
                    </span>
                    <textarea
                      rows={4}
                      value={task1.rationaleTimingCost}
                      onChange={(e) =>
                        setTask1((p) => ({ ...p, rationaleTimingCost: e.target.value }))
                      }
                      placeholder="Cite your one-off project cost, £6,450/yr ongoing costs, Year 1–3 revenue growth (+3.5%, +6.0%, +11%), affordability and 7-week (49-day) deadline..."
                      className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* TASK 2 VIEW: BATH SECURITY DEFECTS & TEST LOG (21 MARKS)        */}
          {/* =============================================================== */}
          {activeTask === 'task2' && (
            <section data-testid="esp-task2-panel" className="space-y-5">
              {/* Sub-navigation for Bath Faults + Live Verification */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['vlans', '1. Switch VLANs (15–45)'],
                      ['wap', '2. WAP & Web Services'],
                      ['ftp', '3. FTP Disguising & RBAC (9 Staff)'],
                      ['testlog', '4. 4-Column Test Log'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`esp-t2-subtab-${id}`}
                      onClick={() => setTask2Panel(id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        task2Panel === id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playPhaseAdvance();
                    setTask2((p) => ({ ...p, verificationRun: true }));
                  }}
                  data-testid="esp-t2-verify-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Run Network Verification Test</span>
                </button>
              </div>

              {/* Live Verification Report Banner */}
              {task2.verificationRun && (
                <div
                  data-testid="esp-t2-verification-results"
                  className="rounded-xl border border-slate-700 bg-[#0D1624] p-4 space-y-2"
                >
                  <div className="text-xs font-mono uppercase tracking-wider text-amber-300">
                    Bath Branch Simulated Network Verification Output
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {task2Verify.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                          chk.passed
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                            : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                        }`}
                      >
                        {chk.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-semibold">{chk.label}</div>
                          <div className="text-[11px] opacity-90">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Panel 1: Switch VLANs */}
              {task2Panel === 'vlans' && (
                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      Central Switch VLAN Assignment (Bath LAN)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Assign each of the 6 PCs and the staff tablet WAP to the required VLAN: Operations (15), Bookings (25), Heritage Guides (35), or Abbey Terrace Café (45).
                    </p>
                  </div>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-2 pr-3">Port</th>
                        <th className="py-2 px-2">Connected Device</th>
                        <th className="py-2 px-2">Department / Role</th>
                        <th className="py-2 pl-2">Assigned VLAN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {ESP_TASK2_SWITCH_PORTS.map((port) => {
                        const val = task2.portVlans[port.portId] ?? 1;
                        return (
                          <tr key={port.portId}>
                            <td className="py-2.5 pr-3 font-mono text-sky-300">{port.portId}</td>
                            <td className="py-2.5 px-2 font-semibold text-slate-100">
                              {port.deviceName}
                            </td>
                            <td className="py-2.5 px-2 text-slate-300">{port.roleLabel}</td>
                            <td className="py-2.5 pl-2">
                              <select
                                aria-label={`VLAN for ${port.deviceName}`}
                                value={val}
                                onChange={(e) =>
                                  setTask2((prev) => ({
                                    ...prev,
                                    portVlans: {
                                      ...prev.portVlans,
                                      [port.portId]: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="px-2.5 py-1.5 rounded bg-[#0A101A] border border-slate-700 text-xs font-mono text-slate-100"
                              >
                                <option value={1}>VLAN 1 (Default — Unsegmented)</option>
                                {ESP_TASK2_VLANS.map((v) => (
                                  <option key={v.vlanId} value={v.vlanId}>
                                    VLAN {v.vlanId} ({v.groupName})
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Panel 2: WAP & Web Services */}
              {task2Panel === 'wap' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      Wireless Access Point Security (Staff Tablets)
                    </h2>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">Wireless SSID (Replace default)</span>
                      <input
                        type="text"
                        value={task2.wapSsid}
                        onChange={(e) => setTask2((p) => ({ ...p, wapSsid: e.target.value }))}
                        placeholder="e.g. BC-Bath-Guides"
                        className="w-full px-3 py-2 rounded-lg bg-[#0A101A] border border-slate-700 text-xs text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">Authentication &amp; Encryption</span>
                      <select
                        value={task2.wapSecurityMode}
                        onChange={(e) =>
                          setTask2((p) => ({
                            ...p,
                            wapSecurityMode: e.target.value as EspTask2State['wapSecurityMode'],
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0A101A] border border-slate-700 text-xs text-slate-100"
                      >
                        <option value="Open">Disabled / Open (Insecure)</option>
                        <option value="WEP">WEP (Deprecated / Broken)</option>
                        <option value="WPA2-PSK-AES">WPA2-PSK (AES Encryption)</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">
                        Pre-Shared Passphrase (12+ characters, mixed complexity)
                      </span>
                      <input
                        type="text"
                        value={task2.wapPassphrase}
                        onChange={(e) =>
                          setTask2((p) => ({ ...p, wapPassphrase: e.target.value }))
                        }
                        placeholder="Enter strong WPA2 passphrase..."
                        className="w-full px-3 py-2 rounded-lg bg-[#0A101A] border border-slate-700 text-xs font-mono text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      Server Web Services (Disable Unencrypted Services)
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      The Bath security specification requires disabling unencrypted web services on the branch server so credentials and files cannot be intercepted in plaintext.
                    </p>
                    <div className="space-y-3 pt-2">
                      <label className="flex items-center justify-between p-3 rounded-lg border border-slate-800 bg-[#0A101A] cursor-pointer">
                        <div>
                          <div className="text-xs font-semibold text-slate-100">
                            HTTP Service (Port 80 — Unencrypted)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Currently: {task2.httpEnabled ? 'ON (Vulnerable)' : 'OFF (Hardened)'}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={task2.httpEnabled}
                          onChange={(e) =>
                            setTask2((p) => ({ ...p, httpEnabled: e.target.checked }))
                          }
                          className="w-4 h-4 accent-rose-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3 rounded-lg border border-slate-800 bg-[#0A101A] cursor-pointer">
                        <div>
                          <div className="text-xs font-semibold text-slate-100">
                            HTTPS Service (Port 443 — TLS Encrypted)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Currently: {task2.httpsEnabled ? 'ON (Encrypted)' : 'OFF'}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={task2.httpsEnabled}
                          onChange={(e) =>
                            setTask2((p) => ({ ...p, httpsEnabled: e.target.checked }))
                          }
                          className="w-4 h-4 accent-emerald-500"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Panel 3: All 9 FTP Accounts & Group RBAC Matrix */}
              {task2Panel === 'ftp' && (
                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      FTP User Account Disguising &amp; Permissions Matrix (All 9 Staff)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Replace exposed staff names and role names with opaque disguised identifiers (e.g.{' '}
                      <code className="text-sky-300">bc_u01</code>, <code className="text-sky-300">GRP-1</code>) AND set the exact Write, Read, Delete, Rename, and List permissions from the Bath RBAC brief.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-mono">
                          <th className="py-2 pr-2">Staff (Group)</th>
                          <th className="py-2 px-2">Disguised Username</th>
                          <th className="py-2 px-2">Disguised Group</th>
                          <th className="py-2 px-1.5 text-center">W</th>
                          <th className="py-2 px-1.5 text-center">R</th>
                          <th className="py-2 px-1.5 text-center">D</th>
                          <th className="py-2 px-1.5 text-center">Rn</th>
                          <th className="py-2 px-1.5 text-center">L</th>
                          {mode === 'study' && <th className="py-2 pl-2">Status</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {ESP_TASK2_STAFF_ACCOUNTS.map((acc) => {
                          const cfg = task2.ftpAccounts[acc.id];
                          const disguisedOk = isFtpAccountDisguised(
                            acc.realStaffName,
                            acc.group,
                            cfg.username,
                            cfg.groupCode
                          );
                          const permsOk = permsEqual(
                            cfg.perms,
                            ESP_TASK2_GROUP_FTP_RIGHTS[acc.group]
                          );
                          return (
                            <tr key={acc.id}>
                              <td className="py-2 pr-2 whitespace-nowrap">
                                <div className="font-semibold text-slate-100">
                                  {acc.realStaffName}
                                </div>
                                <div className="text-[11px] text-slate-400">{acc.group}</div>
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  aria-label={`Disguised FTP username for ${acc.realStaffName}`}
                                  value={cfg.username}
                                  onChange={(e) =>
                                    setTask2((prev) => ({
                                      ...prev,
                                      ftpAccounts: {
                                        ...prev.ftpAccounts,
                                        [acc.id]: { ...cfg, username: e.target.value },
                                      },
                                    }))
                                  }
                                  className="w-28 px-2 py-1 rounded bg-[#0A101A] border border-slate-700 font-mono text-xs text-slate-100"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="text"
                                  aria-label={`Disguised FTP group for ${acc.realStaffName}`}
                                  value={cfg.groupCode}
                                  onChange={(e) =>
                                    setTask2((prev) => ({
                                      ...prev,
                                      ftpAccounts: {
                                        ...prev.ftpAccounts,
                                        [acc.id]: { ...cfg, groupCode: e.target.value },
                                      },
                                    }))
                                  }
                                  className="w-24 px-2 py-1 rounded bg-[#0A101A] border border-slate-700 font-mono text-xs text-slate-100"
                                />
                              </td>
                              {(['write', 'read', 'delete', 'rename', 'list'] as const).map(
                                (permKey) => (
                                  <td key={permKey} className="py-2 px-1.5 text-center">
                                    <input
                                      type="checkbox"
                                      aria-label={`${permKey} permission for ${acc.realStaffName}`}
                                      checked={cfg.perms[permKey]}
                                      onChange={(e) =>
                                        setTask2((prev) => ({
                                          ...prev,
                                          ftpAccounts: {
                                            ...prev.ftpAccounts,
                                            [acc.id]: {
                                              ...cfg,
                                              perms: {
                                                ...cfg.perms,
                                                [permKey]: e.target.checked,
                                              },
                                            },
                                          },
                                        }))
                                      }
                                      className="accent-emerald-500"
                                    />
                                  </td>
                                )
                              )}
                              {mode === 'study' && (
                                <td className="py-2 pl-2 whitespace-nowrap font-mono text-[11px]">
                                  {disguisedOk && permsOk ? (
                                    <span className="text-emerald-400">Verified</span>
                                  ) : !disguisedOk ? (
                                    <span className="text-amber-300">Disguise name/group</span>
                                  ) : (
                                    <span className="text-rose-300">Fix RBAC perms</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Panel 4: Official 4-Column Test Log */}
              {task2Panel === 'testlog' && (
                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-50">
                        Task 2 – Official Test Log (Task2_Test_Log_Template.docx)
                      </h2>
                      <p className="text-xs text-slate-400">
                        Record at least 5 thorough test entries covering VLANs, WAP security, HTTP/HTTPS, FTP disguising, and FTP RBAC permissions (including before/after re-tests).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setTask2((p) => ({
                          ...p,
                          testLogRows: [
                            ...p.testLogRows,
                            {
                              id: `t2-row-${Date.now()}`,
                              description: '',
                              expectedOutcome: '',
                              actualOutcome: '',
                              commentsAndActions: '',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Test Row</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {task2.testLogRows.map((row, idx) => (
                      <div
                        key={row.id}
                        className="rounded-lg border border-slate-800 bg-[#0B121E] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                          <span>Test Case #{idx + 1}</span>
                          {task2.testLogRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setTask2((p) => ({
                                  ...p,
                                  testLogRows: p.testLogRows.filter((r) => r.id !== row.id),
                                }))
                              }
                              className="text-slate-500 hover:text-rose-400 cursor-pointer"
                              aria-label={`Delete test row ${idx + 1}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <textarea
                            rows={3}
                            value={row.description}
                            onChange={(e) =>
                              setTask2((p) => ({
                                ...p,
                                testLogRows: p.testLogRows.map((r) =>
                                  r.id === row.id ? { ...r, description: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Description of test"
                            className="rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                          />
                          <textarea
                            rows={3}
                            value={row.expectedOutcome}
                            onChange={(e) =>
                              setTask2((p) => ({
                                ...p,
                                testLogRows: p.testLogRows.map((r) =>
                                  r.id === row.id ? { ...r, expectedOutcome: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Expected outcome"
                            className="rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                          />
                          <textarea
                            rows={3}
                            value={row.actualOutcome}
                            onChange={(e) =>
                              setTask2((p) => ({
                                ...p,
                                testLogRows: p.testLogRows.map((r) =>
                                  r.id === row.id ? { ...r, actualOutcome: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Actual outcome (initial fail -> post-fix pass)"
                            className="rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                          />
                          <textarea
                            rows={3}
                            value={row.commentsAndActions}
                            onChange={(e) =>
                              setTask2((p) => ({
                                ...p,
                                testLogRows: p.testLogRows.map((r) =>
                                  r.id === row.id ? { ...r, commentsAndActions: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Comments and intended actions"
                            className="rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* =============================================================== */}
          {/* TASK 3 VIEW: BATH VISITOR HUB SECURITY PLAN (ESP-M3 · 18M)      */}
          {/* =============================================================== */}
          {activeTask === 'task3' && (
            <section data-testid="esp-task3-panel" className="space-y-5">
              {/* Interactive Network Plan (Live while writing below!) */}
              <EspWarwickNetworkPlan
                studyMode={mode === 'study'}
                coveredZoneIds={task3Eval.coveredZoneIds}
                onAddZoneRow={handleAddTask3ZoneRow}
              />

              {/* 3-Column Security Plan Table */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-50">
                      Task 3 – Practice Security Plan (3-Column Template)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Cover internal zones (QR tables, Visitor Info Terminal, Bookings Tablets/WAP, Abbey Café Till, Bookings PCs, Servers) AND threats from outside the building with third-party-ready technical detail.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {mode === 'study' && (
                      <span className="text-xs font-mono text-emerald-300 tabular-nums">
                        Zones covered: {task3Eval.coveredZoneIds.length}/{ESP_TASK3_NETWORK_ZONES.length}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setTask3((p) => ({
                          rows: [
                            ...p.rows,
                            {
                              id: `sp-${Date.now()}`,
                              areaOfRisk: '',
                              actionToReduceRisk: '',
                              furtherDetails: '',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500 hover:text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Security Plan Row</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {task3.rows.map((row, idx) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-slate-800 bg-[#0B121E] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                        <span>Security Plan Entry #{idx + 1}</span>
                        {task3.rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTask3((p) => ({
                                rows: p.rows.filter((r) => r.id !== row.id),
                              }))
                            }
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                            aria-label={`Delete security plan row ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                        <textarea
                          rows={3}
                          value={row.areaOfRisk}
                          onChange={(e) =>
                            setTask3((p) => ({
                              rows: p.rows.map((r) =>
                                r.id === row.id ? { ...r, areaOfRisk: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder="Area of network that poses a security risk (e.g. Abbey Terrace outdoor QR tables)"
                          className="md:col-span-3 rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                        />
                        <textarea
                          rows={3}
                          value={row.actionToReduceRisk}
                          onChange={(e) =>
                            setTask3((p) => ({
                              rows: p.rows.map((r) =>
                                r.id === row.id ? { ...r, actionToReduceRisk: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder="Action to be taken to reduce the risk"
                          className="md:col-span-4 rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                        />
                        <textarea
                          rows={3}
                          value={row.furtherDetails}
                          onChange={(e) =>
                            setTask3((p) => ({
                              rows: p.rows.map((r) =>
                                r.id === row.id ? { ...r, furtherDetails: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder="Further details (exact protocols, VLANs, encryption, UK GDPR Art. 9 / PCI-DSS rationale so a third party can implement)"
                          className="md:col-span-5 rounded-md bg-[#080E17] border border-slate-700 p-2 text-xs text-slate-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* TASK 4A VIEW: DURHAM NETWORK EXTENSION & CLI LAB (23 MARKS)     */}
          {/* =============================================================== */}
          {activeTask === 'task4a' && (
            <section data-testid="esp-task4a-panel" className="space-y-5">
              {/* 1. Dedicated Switch Port Allocation & Unauthorised Device Controls */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-50">
                    1. Durham Dedicated Switch Topology &amp; Unauthorised Device Blocking
                  </h2>
                  <p className="text-xs text-slate-400">
                    Connect DUR-HUB-SW1 to all required Durham branch assets (ESP-M4a brief), enforce port-security on access ports, and shut down unused scalable spare ports.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-2 pr-2">Switch Port</th>
                        <th className="py-2 px-2">Connected Endpoint / Uplink</th>
                        <th className="py-2 px-2 text-center">Port-Security</th>
                        <th className="py-2 pl-2 text-center">Admin Shutdown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {ESP_TASK4A_SWITCH_PORTS.map((spec) => {
                        const alloc = task4a.portAllocations[spec.portId];
                        return (
                          <tr key={spec.portId}>
                            <td className="py-2 pr-2 font-mono text-sky-300 whitespace-nowrap">
                              {spec.portId}
                            </td>
                            <td className="py-2 px-2">
                              <select
                                aria-label={`Target for ${spec.portId}`}
                                value={alloc?.target ?? ''}
                                onChange={(e) =>
                                  setTask4a((p) => ({
                                    ...p,
                                    portAllocations: {
                                      ...p.portAllocations,
                                      [spec.portId]: { ...alloc, target: e.target.value },
                                    },
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded bg-[#0A101A] border border-slate-700 text-xs text-slate-100"
                              >
                                {spec.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(alloc?.portSecurity)}
                                onChange={(e) =>
                                  setTask4a((p) => ({
                                    ...p,
                                    portAllocations: {
                                      ...p.portAllocations,
                                      [spec.portId]: {
                                        ...alloc,
                                        portSecurity: e.target.checked,
                                      },
                                    },
                                  }))
                                }
                                className="accent-sky-500"
                              />
                            </td>
                            <td className="py-2 pl-2 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(alloc?.shutdown)}
                                onChange={(e) =>
                                  setTask4a((p) => ({
                                    ...p,
                                    portAllocations: {
                                      ...p.portAllocations,
                                      [spec.portId]: { ...alloc, shutdown: e.target.checked },
                                    },
                                  }))
                                }
                                className="accent-amber-500"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Stateful Firewall Policy + 3. Secure IP Addressing & Scalability */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      2. Durham Stateful Firewall &amp; Threat Rules
                    </h3>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={task4a.firewallEnabled}
                        onChange={(e) =>
                          setTask4a((p) => ({ ...p, firewallEnabled: e.target.checked }))
                        }
                        className="accent-emerald-500"
                      />
                      <span>Enable Firewall</span>
                    </label>
                  </div>
                  <div className="space-y-2">
                    {ESP_TASK4A_FIREWALL_RULES.map((rule) => {
                      const active = task4a.selectedFirewallRuleIds.includes(rule.id);
                      return (
                        <label
                          key={rule.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                            active
                              ? 'border-sky-500/50 bg-sky-500/10 text-slate-100'
                              : 'border-slate-800 bg-[#0A101A] text-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={(e) =>
                              setTask4a((p) => ({
                                ...p,
                                selectedFirewallRuleIds: e.target.checked
                                  ? [...p.selectedFirewallRuleIds, rule.id]
                                  : p.selectedFirewallRuleIds.filter((id) => id !== rule.id),
                              }))
                            }
                            className="mt-0.5 accent-sky-500"
                          />
                          <div>
                            <div className="font-semibold leading-snug">{rule.label}</div>
                            {mode === 'study' && (
                              <div className="text-[11px] text-slate-400 mt-0.5">{rule.detail}</div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    3. Secure Private IP Addressing &amp; Scalability
                  </h3>
                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">
                        Visitor Hub Staff VLAN 55 Subnet (RFC 1918 CIDR)
                      </span>
                      <input
                        type="text"
                        value={task4a.subnetInfoHubStaff}
                        onChange={(e) =>
                          setTask4a((p) => ({ ...p, subnetInfoHubStaff: e.target.value }))
                        }
                        placeholder="e.g. 10.45.55.0/24"
                        className="w-full px-3 py-1.5 rounded bg-[#0A101A] border border-slate-700 font-mono text-xs text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">
                        Public Visitor Terminals VLAN 65 Subnet (RFC 1918 CIDR)
                      </span>
                      <input
                        type="text"
                        value={task4a.subnetInfoPoints}
                        onChange={(e) =>
                          setTask4a((p) => ({ ...p, subnetInfoPoints: e.target.value }))
                        }
                        placeholder="e.g. 10.45.65.0/24"
                        className="w-full px-3 py-1.5 rounded bg-[#0A101A] border border-slate-700 font-mono text-xs text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">
                        Viaduct Tea Room Tablets VLAN 45 Subnet (RFC 1918 CIDR)
                      </span>
                      <input
                        type="text"
                        value={task4a.subnetRestaurantTablets}
                        onChange={(e) =>
                          setTask4a((p) => ({ ...p, subnetRestaurantTablets: e.target.value }))
                        }
                        placeholder="e.g. 10.45.45.0/24"
                        className="w-full px-3 py-1.5 rounded bg-[#0A101A] border border-slate-700 font-mono text-xs text-slate-100"
                      />
                    </label>
                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-200">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={task4a.staticServersConfigured}
                          onChange={(e) =>
                            setTask4a((p) => ({ ...p, staticServersConfigured: e.target.checked }))
                          }
                          className="accent-sky-500"
                        />
                        <span>Static IPs for File &amp; Back-up Servers</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={task4a.dhcpScopesConfigured}
                          onChange={(e) =>
                            setTask4a((p) => ({ ...p, dhcpScopesConfigured: e.target.checked }))
                          }
                          className="accent-sky-500"
                        />
                        <span>Managed DHCP Scopes (Tablets &amp; PCs)</span>
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={task4a.scalabilityNote}
                      onChange={(e) =>
                        setTask4a((p) => ({ ...p, scalabilityNote: e.target.value }))
                      }
                      placeholder="Briefly explain how your IP ranges, VLAN IDs, trunks, and reserved switch ports ensure Durham branch scalability..."
                      className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-2.5 text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Interactive Cisco IOS CLI Hardening Console */}
              <div className="rounded-xl border border-slate-800 bg-[#0A111C] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-[#101A2B] flex items-center justify-between text-xs">
                  <div className="inline-flex items-center gap-2 font-mono text-sky-300">
                    <Terminal className="w-4 h-4" />
                    <span>4. Cisco IOS CLI Lab — DUR-HUB-SW1 (VLANs, Port-Security, Shutdown &amp; Save)</span>
                  </div>
                  <span className="font-mono text-slate-400">
                    Logged: {task4a.cliCommandsExecuted.length} cmds
                  </span>
                </div>
                <div
                  ref={cliScrollRef}
                  className="p-3.5 h-44 overflow-y-auto font-mono text-xs space-y-1 bg-[#060A11]"
                >
                  {cliLog.map((line, i) => (
                    <div
                      key={i}
                      className={
                        line.kind === 'prompt'
                          ? 'text-sky-300'
                          : line.kind === 'ok'
                            ? 'text-emerald-400'
                            : line.kind === 'err'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                      }
                    >
                      {line.text}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleCliSubmit}
                  className="flex items-center gap-2 p-2.5 border-t border-slate-800 bg-[#0C1421]"
                >
                  <span className="font-mono text-xs text-sky-400 pl-1">
                    {cliMode === 'user'
                      ? 'DUR-HUB-SW1>'
                      : cliMode === 'priv'
                        ? 'DUR-HUB-SW1#'
                        : cliMode === 'config'
                          ? 'DUR-HUB-SW1(config)#'
                          : 'DUR-HUB-SW1(config-if)#'}
                  </span>
                  <input
                    type="text"
                    value={cliInput}
                    onChange={(e) => setCliInput(e.target.value)}
                    placeholder='Type command (e.g. ena, conf t, vlan 55, int fa0/1, switchport port-security, shutdown, wr)'
                    className="flex-1 bg-transparent text-xs font-mono text-slate-100 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    Run
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* TASK 4B VIEW: REFLECTIVE EVALUATION (ESP-M4b · 9 MARKS)         */}
          {/* =============================================================== */}
          {activeTask === 'task4b' && (
            <section data-testid="esp-task4b-panel" className="space-y-5">
              {/* Locked Read-Only Copy of Task 4a Evidence */}
              <div className="rounded-xl border border-amber-500/40 bg-[#141720] p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-300 uppercase tracking-wider">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Read-Only Copy of Task 4a Evidence (No Changes Permitted)</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {task4aLockedSnapshot
                      ? 'Loaded from your submitted Task 4a snapshot'
                      : 'Using baseline Durham Task 4a snapshot (submit Task 4a to lock your own)'}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-mono text-xs text-slate-300 bg-[#0A0F18] border border-slate-800 rounded-lg p-3.5 leading-relaxed">
                  {task4aLockedSnapshot ?? ESP_TASK4B_BASELINE_EVIDENCE}
                </pre>
              </div>

              {/* 2-Part Reflective Evaluation Report */}
              <div className="rounded-xl border border-slate-800 bg-[#101928] p-5 space-y-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-50">
                    Task 4b – Handover Reflective Evaluation Report (9 Marks)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Provide clear judgements, supporting rationale, and specific examples cited from your Task 4a evidence above.
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-100">
                    1. How well does your Task 4a solution meet the Durham security requirements?
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Evaluate dedicated switch topology, unauthorised device prevention, firewall threat protection, secure IP addressing, and scalability — citing concrete examples and rationale.
                  </p>
                  <textarea
                    rows={7}
                    value={task4b.meetsRequirementsReview}
                    onChange={(e) =>
                      setTask4b((p) => ({ ...p, meetsRequirementsReview: e.target.value }))
                    }
                    placeholder="Example: My Durham solution effectively meets the dedicated switch requirement because DUR-HUB-SW1 connects via Gi0/1 trunk to the central switch and isolates VLAN 65 terminals from VLAN 55 staff PCs..."
                    className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-100">
                    2. How could the solution be further developed?
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Identify limitations or trade-offs in your Task 4a build and justify next-phase enhancements (e.g. 802.1X RADIUS / WPA3-Enterprise, IDS/IPS &amp; SIEM, redundant uplinks/UPS, PCI-DSS POS segmentation, immutable 3-2-1 off-site backups).
                  </p>
                  <textarea
                    rows={7}
                    value={task4b.furtherDevelopmentReview}
                    onChange={(e) =>
                      setTask4b((p) => ({ ...p, furtherDevelopmentReview: e.target.value }))
                    }
                    placeholder="Example: Although WPA2-PSK encrypts Viaduct Tea Room tablets, a limitation is shared passphrase exposure if a device is stolen; therefore upgrading to 802.1X RADIUS with per-device certificates would..."
                    className="w-full rounded-lg bg-[#0A101A] border border-slate-700 p-3 text-xs text-slate-100 leading-relaxed focus:border-sky-400 focus:outline-none"
                  />
                </label>
              </div>
            </section>
          )}
        </div>

        {/* ================================================================= */}
        {/* RIGHT PINNED PRACTICE BRIEF CONTEXT & REQUIREMENTS PANEL          */}
        {/* ================================================================= */}
        {contextPinned && (
          <aside
            data-testid="esp-exam-context-panel"
            className="xl:col-span-4 xl:sticky xl:top-28 rounded-xl border border-slate-800 bg-[#0F1725] overflow-hidden max-h-[calc(100vh-8rem)] flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-800 bg-[#121D2E] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
                <BookOpen className="w-4 h-4" />
                <span>Practice Brief Context · {meta.taskLabel}</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">{meta.paperCode}</span>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Set Task Brief ({meta.branch})
                </h3>
                <div className="mt-1.5 space-y-2 text-slate-300 leading-relaxed">
                  {meta.briefParagraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-1.5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Required Activity Outcomes
                </div>
                <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
                  {meta.activityBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>

              {/* Task-Specific Practice Reference Tables */}
              {activeTask === 'task1' && (
                <>
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                      Financial Information (ESP-M1 Brief)
                    </div>
                    <div className="space-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
                      <div>Current Annual Revenue: £482,500 · Operating Costs: £354,200</div>
                      <div>Revenue Growth: Y1 +3.5% · Y2 +6.0% · Y3 +11.0%</div>
                      <div>Consultancy Fee: £48,000 · Briefing &amp; Downtime: £5,600</div>
                      <div>Minor Upgrade: £180 · Major Opt 1: £2,800 (1y) / Opt 2: £4,900 (2y)</div>
                      <div>24/7 Priority SLA: £300/major · Coordinator Pay: £280/day</div>
                      <div>Ongoing/yr: £2,950 audit + £3,500 maintenance (£6,450/yr)</div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                      Delivery Squad Profiles (New Squad!)
                    </div>
                    {ESP_TASK1_STAFF.map((st) => (
                      <div key={st.id} className="p-2.5 rounded-lg bg-[#0A101A] border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between font-semibold text-slate-100">
                          <span>{st.name} · {st.role}</span>
                          <span className="font-mono text-sky-300">£{st.hourlyRate}/h</span>
                        </div>
                        <div className="text-[11px] text-amber-300/90">{st.statusNote}</div>
                        <div className="text-[11px] text-slate-400">
                          {st.coreSkills.slice(0, 2).join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeTask === 'task2' && (
                <>
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                      Bath Branch FTP Permissions Matrix (ESP-M2)
                    </div>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-1 text-left">Group</th>
                          <th className="py-1 text-left">Exact Permissions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-slate-200">
                        <tr>
                          <td className="py-1 font-semibold">Management (VLAN 15)</td>
                          <td className="py-1">Write, Read, Delete, Rename, List</td>
                        </tr>
                        <tr>
                          <td className="py-1 font-semibold">Bookings (VLAN 25)</td>
                          <td className="py-1">Write, Read, Rename, List</td>
                        </tr>
                        <tr>
                          <td className="py-1 font-semibold">Excursion Guides (VLAN 35)</td>
                          <td className="py-1">Read, List</td>
                        </tr>
                        <tr>
                          <td className="py-1 font-semibold">Abbey Café (VLAN 45)</td>
                          <td className="py-1">Write, Read, List</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {activeTask === 'task3' && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                    7-Step Visitor Hub Workflow (ESP-M3)
                  </div>
                  <ol className="space-y-1.5 text-slate-300 list-decimal pl-4">
                    {ESP_TASK3_PROCESS_STEPS.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {(activeTask === 'task4a' || activeTask === 'task4b') && (
                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                      Existing Durham Network
                    </div>
                    <ul className="space-y-1 text-slate-300 list-disc pl-4">
                      {ESP_TASK4_EXISTING_YORK_REQUIREMENTS.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300 mb-1">
                      New Durham Extension Requirements
                    </div>
                    <ul className="space-y-1 text-slate-200 list-disc pl-4">
                      {ESP_TASK4_NEW_YORK_REQUIREMENTS.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Exam Rules & File Naming */}
              <div className="pt-3 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
                <div className="font-mono uppercase tracking-wider text-slate-500">
                  Supervised Exam Rules &amp; Submission Naming
                </div>
                {meta.studentRules.map((r, i) => (
                  <p key={i}>{r}</p>
                ))}
                {meta.submissionNaming.map((f, i) => (
                  <div key={i} className="font-mono text-slate-300 break-all">
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* =================================================================== */}
      {/* SUBMITTED TASK MARKING & FEEDBACK MODAL                             */}
      {/* =================================================================== */}
      {submittedSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          data-testid="esp-marking-summary-modal"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0F1725] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-sky-400" />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-50">
                    {ESP_19601_META[submittedSummary.taskKey].taskLabel} Marked —{' '}
                    {submittedSummary.report.totalPoints} / {submittedSummary.report.maxPoints}{' '}
                    Marks
                  </h2>
                  <p className="text-xs text-slate-400">
                    {submittedSummary.report.overallPercent}% · {submittedSummary.report.grade} ·{' '}
                    {cloudSaveStatus === 'saved'
                      ? 'Saved to Tutor Console'
                      : cloudSaveStatus === 'saving'
                        ? 'Saving to Cloud...'
                        : 'Saved locally'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubmittedSummary(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Close summary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {submittedSummary.breakdown.map((b, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg border border-slate-800 bg-[#0B121E] flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-300">{b.label}</span>
                    <span className="font-mono font-semibold text-sky-300 tabular-nums shrink-0">
                      {b.score}
                    </span>
                  </div>
                ))}
              </div>

              {submittedSummary.report.strengths.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono uppercase tracking-wider text-[11px] text-emerald-400">
                    Examiner Strengths
                  </div>
                  <ul className="space-y-1 text-slate-200 list-disc pl-4">
                    {submittedSummary.report.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {submittedSummary.report.improvements.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono uppercase tracking-wider text-[11px] text-amber-300">
                    How to Reach Top Band Marks
                  </div>
                  <ul className="space-y-1 text-slate-200 list-disc pl-4">
                    {submittedSummary.report.improvements.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-[#0B121E] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadScript(
                      submittedSummary.dossierText,
                      submittedSummary.taskKey
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200 text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Script (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearEspMoseyDraft();
                    setSubmittedSummary(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-xs cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Keep Reviewing</span>
                </button>
              </div>

              {nextTaskKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedSummary(null);
                    setActiveTask(nextTaskKey);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  <span>Proceed to {ESP_19601_META[nextTaskKey].taskLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedSummary(null);
                    onExitToTitle();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  <span>Return to Assessment Hub</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
