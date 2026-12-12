import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  ShieldCheck,
  Terminal,
  TrendingDown,
} from 'lucide-react';
import {
  GameMode,
  NetworkNode,
  RemediationControl,
  ResponseFormat,
  Scenario,
  Task1cSubmission,
} from '../game/types';
import {
  calculateRemainingBudget,
  calculateRiskScore,
  formatCurrencyGbp,
  getRiskLevel,
} from '../game/scoring';
import {
  evaluatePacketLab,
  LabDeviceState,
  PacketLabBlueprint,
} from '../game/packetLabEngine';
import { soundFx } from '../game/sound';
import { getTask1cValidationError, getTaskGuidance } from '../game/taskGuidance';
import { evaluateWrittenTask1cJustification } from '../game/writtenEvaluator';
import { TaskInstructionBanner } from './TaskInstructionBanner';
import { ExaminerXRayBar } from './ExaminerXRayBar';
import { PacketLabPanel } from './PacketLabPanel';
import { WrittenAiCoachPanel } from './WrittenAiCoachPanel';

interface Task1cViewProps {
  scenario: Scenario;
  mode: GameMode;
  responseFormat: ResponseFormat;
  submissions: Record<string, Task1cSubmission>;
  packetLabBlueprint: PacketLabBlueprint;
  packetLabDevices: Record<string, LabDeviceState>;
  initialSubStep?: 'plan' | 'lab';
  onUpdatePacketLabDevice: (deviceId: string, nextState: LabDeviceState) => void;
  onResetPacketLabDevice: (deviceId: string) => void;
  onDeployControl: (
    node: NetworkNode,
    control: RemediationControl,
    justificationId: string,
    writtenOverride?: {
      text: string;
      band: 1 | 2 | 3;
      feedback: string;
    }
  ) => void;
  onResetTask1cBudget: () => void;
  onFinishAssessment: () => void;
}

export function Task1cView({
  scenario,
  mode,
  responseFormat,
  submissions,
  packetLabBlueprint,
  packetLabDevices,
  initialSubStep = 'plan',
  onUpdatePacketLabDevice,
  onResetPacketLabDevice,
  onDeployControl,
  onResetTask1cBudget,
  onFinishAssessment,
}: Task1cViewProps) {
  const [activeSubStep, setActiveSubStep] = useState<'plan' | 'lab'>(initialSubStep);

  // Sort vulnerable nodes highest inherent risk first (authentic risk-register prioritisation)
  const prioritisedNodes = useMemo(() => {
    return scenario.nodes
      .filter((n) => n.vulnerability !== null)
      .sort((a, b) => {
        const ra = calculateRiskScore(a.vulnerability!.likelihood, a.vulnerability!.impact);
        const rb = calculateRiskScore(b.vulnerability!.likelihood, b.vulnerability!.impact);
        return rb - ra;
      });
  }, [scenario]);

  const labEval = useMemo(
    () => evaluatePacketLab(packetLabBlueprint, packetLabDevices),
    [packetLabBlueprint, packetLabDevices]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string>(prioritisedNodes[0].id);
  const [selectedControlId, setSelectedControlId] = useState<string>('');
  const [selectedJustId, setSelectedJustId] = useState<string>('');
  const [writtenText, setWrittenText] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');

  const selectedNode =
    prioritisedNodes.find((n) => n.id === selectedNodeId) ?? prioritisedNodes[0];
  const vuln = selectedNode.vulnerability!;
  const existingSub = submissions[selectedNode.id];
  const selectedControlObj = scenario.controlCatalog.find((c) => c.id === selectedControlId);

  const remainingBudget = calculateRemainingBudget(scenario.budgetGbp, submissions);
  const budgetSpent = scenario.budgetGbp - remainingBudget;
  const budgetPct = Math.min(100, Math.round((budgetSpent / scenario.budgetGbp) * 100));

  const deployedCount = Object.keys(submissions).length;
  const allDeployed = deployedCount >= prioritisedNodes.length;

  const avgInherent = useMemo(() => {
    const sum = prioritisedNodes.reduce(
      (acc, n) => acc + calculateRiskScore(n.vulnerability!.likelihood, n.vulnerability!.impact),
      0
    );
    return Number((sum / prioritisedNodes.length).toFixed(1));
  }, [prioritisedNodes]);

  const avgResidual = useMemo(() => {
    const sum = prioritisedNodes.reduce((acc, n) => {
      const sub = submissions[n.id];
      return (
        acc +
        (sub
          ? sub.residualRisk
          : calculateRiskScore(n.vulnerability!.likelihood, n.vulnerability!.impact))
      );
    }, 0);
    return Number((sum / prioritisedNodes.length).toFixed(1));
  }, [prioritisedNodes, submissions]);

  // Controls already deployed to OTHER nodes cannot be double-deployed
  const usedControlIds = useMemo(() => {
    return new Set(Object.values(submissions).map((s) => s.controlId));
  }, [submissions]);

  // Detect if remaining budget cannot afford any unused control (e.g., student fell for overkill trap)
  const affordableUnusedExists = useMemo(() => {
    return scenario.controlCatalog.some(
      (c) => !usedControlIds.has(c.id) && c.cost <= remainingBudget
    );
  }, [scenario.controlCatalog, usedControlIds, remainingBudget]);

  useEffect(() => {
    setValidationError('');
    const sub = submissions[selectedNodeId];
    if (sub) {
      setSelectedControlId(sub.controlId);
      setSelectedJustId(sub.justificationId);
      setWrittenText(sub.writtenJustification ?? '');
    } else {
      setSelectedControlId('');
      setSelectedJustId('');
      setWrittenText('');
    }
  }, [selectedNodeId, submissions]);

  const guidance = getTaskGuidance('1c', scenario, responseFormat);
  const otherUndeployedCount = Math.max(
    0,
    prioritisedNodes.length - deployedCount - (existingSub ? 0 : 1)
  );
  const writtenWordCount = writtenText.trim() ? writtenText.trim().split(/\s+/).length : 0;
  const liveWrittenEval = evaluateWrittenTask1cJustification({
    text: writtenText,
    node: selectedNode,
    control: selectedControlObj,
  });

  const handleDeploy = (e: React.FormEvent) => {
    e.preventDefault();
    if (existingSub) return;

    const control = scenario.controlCatalog.find((c) => c.id === selectedControlId);
    if (responseFormat === 'written') {
      if (!control) {
        setValidationError(
          'Complete Question 1: select one remediation control card from the list above.'
        );
        soundFx.playError();
        return;
      }
      if (writtenWordCount < 8) {
        setValidationError(
          'Complete Question 2: write at least 8 words justifying your control for the Board (aim for all 4 Examiner X-Ray checks).'
        );
        soundFx.playError();
        return;
      }
    } else {
      const err = getTask1cValidationError({
        hasSelectedControl: Boolean(control),
        hasSelectedJustification: Boolean(selectedJustId),
      });
      if (err || !control) {
        setValidationError(
          err ??
            'Complete Question 1 (select a remediation control card) and Question 2 (choose a board justification) before deploying.'
        );
        soundFx.playError();
        return;
      }
    }

    if (control.cost > remainingBudget) {
      setValidationError(
        `Insufficient budget: ${control.name} costs ${formatCurrencyGbp(control.cost)}, exceeding remaining ${formatCurrencyGbp(remainingBudget)}.`
      );
      soundFx.playError();
      return;
    }

    setValidationError('');
    if (responseFormat === 'written') {
      onDeployControl(selectedNode, control, 'written-response', {
        text: writtenText.trim(),
        band: liveWrittenEval.band,
        feedback: liveWrittenEval.summaryFeedback,
      });
    } else {
      onDeployControl(selectedNode, control, selectedJustId);
    }
  };

  const handleSelectNextUndeployed = () => {
    const next = prioritisedNodes.find((n) => !submissions[n.id] && n.id !== selectedNodeId);
    if (next) {
      soundFx.playScanSelect();
      setSelectedNodeId(next.id);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 h-full min-h-0">
      {activeSubStep === 'plan' && <TaskInstructionBanner guidance={guidance} />}

      {/* Task 1c Two-Part Workflow Switcher (Step 1: Budgeted Controls | Step 2: Practical Network & CLI Lab) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 bg-[#121B28] border border-slate-800 rounded-xl px-4 py-2.5"
        role="tablist"
        aria-label="Task 1c Workflow Steps"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubStep === 'plan'}
            data-testid="task1c-tab-plan"
            onClick={() => {
              soundFx.playClick();
              setActiveSubStep('plan');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeSubStep === 'plan'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0E1623] text-slate-300 hover:text-white border border-slate-700'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
            <span>
              Step 1 · Control &amp; Budget Plan ({deployedCount}/{prioritisedNodes.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubStep === 'lab'}
            data-testid="task1c-tab-lab"
            onClick={() => {
              soundFx.playClick();
              setActiveSubStep('lab');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeSubStep === 'lab'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-[#0E1623] text-slate-300 hover:text-white border border-slate-700'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 shrink-0" />
            <span>
              Step 2 · Practical Network &amp; CLI Lab ({labEval.objectivesMetCount}/
              {labEval.totalObjectives} · {labEval.pointsEarned}/{labEval.maxPoints} pts)
            </span>
          </button>
        </div>

        <div className="text-xs text-slate-400">
          Packet Tracer-style Cisco IOS terminal · VLANs, Extended ACLs, SSHv2 &amp; live packet verification
        </div>
      </div>

      {activeSubStep === 'lab' ? (
        <PacketLabPanel
          blueprint={packetLabBlueprint}
          devices={packetLabDevices}
          mode={mode}
          allBudgetControlsDeployed={allDeployed}
          isExamTier={scenario.tier === 'exam'}
          onUpdateDevice={onUpdatePacketLabDevice}
          onResetDevice={onResetPacketLabDevice}
          onFinishAssessment={onFinishAssessment}
          onBackToBudgetPlan={() => {
            soundFx.playClick();
            setActiveSubStep('plan');
          }}
        />
      ) : (
        <>
          {/* Top Strategic Budget & Residual Risk Telemetry Strip */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#121B28] border border-slate-800 rounded-xl p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-300">Client Q2 Security Budget</span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatCurrencyGbp(remainingBudget)} remaining · {formatCurrencyGbp(budgetSpent)} /{' '}
              {formatCurrencyGbp(scenario.budgetGbp)} spent
            </span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-[#0B111A] overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                remainingBudget < 2000 ? 'bg-rose-500' : 'bg-amber-500'
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>Average Residual Risk Score</span>
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              Inherent {avgInherent} → Residual{' '}
              <span className={avgResidual <= 8 ? 'text-emerald-400' : 'text-amber-400'}>
                {avgResidual}
              </span>{' '}
              / 25
            </span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-[#0B111A] overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                avgResidual <= 8
                  ? 'bg-emerald-500'
                  : avgResidual <= 14
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.round((avgResidual / 25) * 100))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Two-Column Remediation Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
        {/* Left: Prioritised Risk Queue */}
        <section className="lg:col-span-4 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Task 1c · Prioritised Risks
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {deployedCount} / {prioritisedNodes.length} Remediated · Click each risk below
                (highest Inherent Risk first).
              </p>
            </div>
            {deployedCount > 0 && !allDeployed && (
              <button
                type="button"
                onClick={onResetTask1cBudget}
                title="Reset Task 1c budget allocations"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reallocate</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {prioritisedNodes.map((node, index) => {
              const v = node.vulnerability!;
              const inherent = calculateRiskScore(v.likelihood, v.impact);
              const sub = submissions[node.id];
              const isSelected = node.id === selectedNodeId;
              const ctrl = sub
                ? scenario.controlCatalog.find((c) => c.id === sub.controlId)
                : null;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    soundFx.playScanSelect();
                    setSelectedNodeId(node.id);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#192638] border-sky-400 ring-1 ring-sky-400/50'
                      : sub
                      ? 'bg-[#11211E] border-emerald-800/70 hover:border-emerald-600'
                      : 'bg-[#0E1623] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-amber-400 font-semibold">
                      Priority {index + 1} · {v.ciaPillar}
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {sub ? (
                        <>
                          {inherent} →{' '}
                          <span className="text-emerald-400 font-semibold">
                            {sub.residualRisk}
                          </span>
                        </>
                      ) : (
                        <span className="text-rose-400 font-semibold">
                          {inherent} {getRiskLevel(inherent)}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-sm text-slate-100 leading-snug">
                    {v.shortTitle}
                  </div>
                  <div className="mt-1 text-xs text-slate-400 truncate">
                    {ctrl ? `Deployed: ${ctrl.name}` : `${node.name} · Awaiting control`}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 border-t border-slate-800 bg-[#101824] space-y-2">
            {allDeployed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playPhaseAdvance();
                    setActiveSubStep('lab');
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Step 2: Open Practical Network &amp; CLI Lab →
                </button>
                <button
                  type="button"
                  onClick={onFinishAssessment}
                  className="w-full py-2 px-3 rounded-lg border border-emerald-600/60 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-200 font-medium text-xs transition-colors cursor-pointer"
                >
                  {scenario.tier === 'exam'
                    ? 'Submit & Open Formal Written Deliverables →'
                    : 'Submit & Launch Red Team Attack Replay →'}
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-400 text-center">
                Deploy controls to all {prioritisedNodes.length} risks, then harden the network in
                Step 2 (CLI Lab).
              </p>
            )}
          </div>
        </section>

        {/* Right: Control Selection & Band 3 Justification Builder */}
        <section className="lg:col-span-8 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Remediate: {vuln.shortTitle}
              </h3>
              <div className="text-xs text-slate-400 mt-0.5">
                {selectedNode.name} · Inherent Risk{' '}
                <span className="font-mono text-rose-300 tabular-nums">
                  {calculateRiskScore(vuln.likelihood, vuln.impact)}/25
                </span>{' '}
                · {vuln.complianceDriver}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Vulnerability Root-Cause Recap so students can match controls accurately */}
            <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800 space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                What Needs Fixing · {selectedNode.name}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{vuln.examiner1aExplanation}</p>
            </div>

            {!existingSub ? (
              <form onSubmit={handleDeploy} className="space-y-4">
                {/* Budget Exhausted Recovery Prompt */}
                {!affordableUnusedExists && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg border border-rose-700/70 bg-rose-950/35 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-xs text-rose-200 max-w-md">
                      Your remaining budget ({formatCurrencyGbp(remainingBudget)}) cannot cover the
                      remaining controls — likely due to an oversized control earlier. Reallocate
                      your Task 1c budget to choose proportionate SME controls.
                    </div>
                    <button
                      type="button"
                      onClick={onResetTask1cBudget}
                      className="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Reallocate Task 1c Budget
                    </button>
                  </div>
                )}

                {/* Step 1: Control Catalog */}
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Question 1 of 2 · Choose ONE proportionate security control to fix this risk
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 mb-2.5 leading-relaxed">
                    Pick the control that solves the root cause above
                    {otherUndeployedCount > 0
                      ? ` while leaving enough of your ${formatCurrencyGbp(remainingBudget)} budget for the other ${otherUndeployedCount} remaining ${otherUndeployedCount === 1 ? 'risk' : 'risks'}`
                      : ` within your ${formatCurrencyGbp(remainingBudget)} remaining budget`}
                    . Avoid overpriced overkill traps or weak policies.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {scenario.controlCatalog.map((ctrl) => {
                      const alreadyUsed = usedControlIds.has(ctrl.id);
                      const tooExpensive = ctrl.cost > remainingBudget;
                      const disabled = alreadyUsed || tooExpensive;
                      const isPicked = selectedControlId === ctrl.id;

                      return (
                        <button
                          key={ctrl.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            soundFx.playClick();
                            setSelectedControlId(ctrl.id);
                            setValidationError('');
                          }}
                          aria-pressed={isPicked}
                          className={`text-left p-3 rounded-lg border transition-all duration-150 ${
                            disabled
                              ? 'opacity-45 cursor-not-allowed bg-[#0C121C] border-slate-800/80'
                              : isPicked
                              ? 'bg-[#1B2A3E] border-amber-400 ring-1 ring-amber-400 cursor-pointer'
                              : 'bg-[#0E1623] border-slate-700/80 hover:border-slate-500 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-xs text-slate-100 leading-snug">
                              {ctrl.name}
                            </span>
                            <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums shrink-0">
                              {formatCurrencyGbp(ctrl.cost)}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            {ctrl.category} · {ctrl.controlFunction} · {ctrl.frameworkRef}
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed">
                            {ctrl.summary}
                          </p>
                          {alreadyUsed && (
                            <div className="mt-1.5 text-[11px] font-medium text-emerald-400">
                              Already deployed to another asset
                            </div>
                          )}
                          {!alreadyUsed && tooExpensive && (
                            <div className="mt-1.5 text-[11px] font-medium text-rose-400">
                              Exceeds remaining budget ({formatCurrencyGbp(remainingBudget)})
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Examiner Justification Selection OR Written Mode Editor */}
                <div>
                  {responseFormat === 'written' ? (
                    <div className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="task1c-written-justification"
                          className="block text-xs font-semibold text-slate-100"
                        >
                          Question 2 of 2 · Write a Distinction-level (Band 3) board justification
                        </label>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          Write 2–3 sentences naming the specific fix, explaining how it protects{' '}
                          <strong className="text-slate-200">{vuln.ciaPillar}</strong>, citing the
                          matching UK law or standard, and justifying the{' '}
                          {selectedControlObj
                            ? formatCurrencyGbp(selectedControlObj.cost)
                            : 'control'}{' '}
                          cost.
                        </p>
                      </div>
                      <textarea
                        id="task1c-written-justification"
                        rows={4}
                        value={writtenText}
                        onChange={(e) => {
                          setWrittenText(e.target.value);
                          setValidationError('');
                        }}
                        placeholder="Write your board-ready justification here... Watch the Examiner X-Ray checks light up below as you cover each Band 3 requirement."
                        className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
                      />
                      <ExaminerXRayBar evaluation={liveWrittenEval} wordCount={writtenWordCount} />
                      {mode === 'study' && (
                        <WrittenAiCoachPanel
                          taskPrompt={`Justify control "${selectedControlObj?.name ?? 'unselected'}" for vulnerability "${vuln.shortTitle}" (${vuln.ciaPillar}) on node "${selectedNode.name}".`}
                          rubricChecklist={liveWrittenEval.criteria.map((c) => `${c.label}: ${c.hint}`)}
                          candidateResponse={writtenText}
                        />
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="text-xs font-semibold text-slate-100">
                        Question 2 of 2 · Choose the Distinction-level (Band 3) board justification
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 mb-2.5 leading-relaxed">
                        Compare Options A, B, and C below. A Distinction answer names the exact
                        technical or physical fix, states the CIA impact, cites the matching UK law
                        or standard, and justifies the cost.
                      </p>
                      <div className="space-y-2">
                        {vuln.justifications.map((opt, idx) => {
                          const isPicked = selectedJustId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                soundFx.playClick();
                                setSelectedJustId(opt.id);
                                setValidationError('');
                              }}
                              aria-pressed={isPicked}
                              className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                                isPicked
                                  ? 'bg-[#19283B] border-sky-400 ring-1 ring-sky-400/60'
                                  : 'bg-[#0E1623] border-slate-700/80 hover:border-slate-500'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <span className="font-mono text-xs font-semibold text-slate-400 mt-0.5 shrink-0">
                                  Option {String.fromCharCode(65 + idx)}
                                </span>
                                <span className="text-xs text-slate-200 leading-relaxed">
                                  {opt.text}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {validationError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{validationError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Deploy Control &amp; Lock Justification
                </button>
              </form>
            ) : (
              <div
                className={`rounded-lg border p-5 space-y-4 ${
                  existingSub.controlFit === 'optimal' && existingSub.justificationBand === 3
                    ? 'border-emerald-600/60 bg-emerald-950/25'
                    : existingSub.pointsEarned >= 22
                    ? 'border-amber-600/60 bg-amber-950/25'
                    : 'border-rose-600/60 bg-rose-950/25'
                }`}
                data-testid="task1c-feedback"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {existingSub.controlFit === 'optimal' && existingSub.justificationBand === 3 ? (
                      <>
                        <ShieldCheck className="w-5 h-5 text-emerald-400" />
                        <span className="text-emerald-300">
                          Distinction Remediation (Band 3 Justification)
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-amber-400" />
                        <span className="text-amber-300">
                          Control Deployed · Justification Band {existingSub.justificationBand}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                    {existingSub.pointsEarned} / {existingSub.maxPoints} pts
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#0B111A] border border-slate-800 text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">Spend</div>
                    <div className="font-mono text-sm font-semibold text-amber-400 tabular-nums mt-0.5">
                      {formatCurrencyGbp(existingSub.cost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Risk Reduction</div>
                    <div className="font-mono text-sm font-semibold text-emerald-400 tabular-nums mt-0.5">
                      {existingSub.inherentRisk} → {existingSub.residualRisk}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Justification</div>
                    <div className="font-mono text-sm font-semibold text-sky-300 tabular-nums mt-0.5">
                      Band {existingSub.justificationBand} / 3
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{existingSub.feedback}</p>

                {existingSub.writtenJustification && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 space-y-1">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                        Your Written Answer (Band {existingSub.justificationBand})
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {existingSub.writtenJustification}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0C1D19] border border-emerald-800/60 space-y-1">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                        Band 3 Distinction Model Answer
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {vuln.justifications.find((j) => j.band === 3)?.text}
                      </p>
                    </div>
                  </div>
                )}

                {!allDeployed ? (
                  <button
                    type="button"
                    onClick={handleSelectNextUndeployed}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Remediate Next Prioritised Risk
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playPhaseAdvance();
                      setActiveSubStep('lab');
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Continue to Step 2: Practical Network &amp; CLI Lab →
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
        </>
      )}
    </div>
  );
}
