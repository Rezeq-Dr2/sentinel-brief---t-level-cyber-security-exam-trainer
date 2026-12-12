import { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileTerminal,
  FolderOpen,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CiaPillar, NetworkNode, Scenario, Task1aSubmission } from '../game/types';
import { soundFx } from '../game/sound';
import {
  CIA_PILLAR_GUIDANCE,
  getTask1aValidationError,
  getTaskGuidance,
} from '../game/taskGuidance';
import { getNodeSleuthSpec } from '../game/enhancementsData';
import { NodeIcon } from './NodeIcon';
import { TaskInstructionBanner } from './TaskInstructionBanner';

interface Task1aViewProps {
  scenario: Scenario;
  submissions: Record<string, Task1aSubmission>;
  onSubmitNode: (
    node: NetworkNode,
    input: {
      flaggedAsVulnerable: boolean;
      vulnerabilityType?: string;
      ciaPillar?: CiaPillar;
      threatVector?: string;
      citedLineText?: string;
      isSmokingGun?: boolean;
    }
  ) => void;
  onAdvanceTo1b: () => void;
  onOpenCaseFile?: () => void;
}

export function Task1aView({
  scenario,
  submissions,
  onSubmitNode,
  onAdvanceTo1b,
  onOpenCaseFile,
}: Task1aViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(scenario.nodes[0].id);
  const [scannedNodes, setScannedNodes] = useState<Record<string, boolean>>({});
  const [scanningNodeId, setScanningNodeId] = useState<string | null>(null);
  const [citedLineByNode, setCitedLineByNode] = useState<Record<string, number | null>>({});
  const [decision, setDecision] = useState<'vulnerable' | 'compliant'>('vulnerable');
  const [vulnType, setVulnType] = useState<string>('');
  const [ciaPillar, setCiaPillar] = useState<CiaPillar | ''>('');
  const [threatVector, setThreatVector] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');

  const selectedNode =
    scenario.nodes.find((n) => n.id === selectedNodeId) ?? scenario.nodes[0];
  const existingSub = submissions[selectedNode.id];
  const sleuthSpec = getNodeSleuthSpec(selectedNode.id);
  const isScanned = Boolean(scannedNodes[selectedNode.id] || existingSub);
  const isScanning = scanningNodeId === selectedNode.id;
  const evidenceLines = selectedNode.evidence.content.split('\n');
  const citedLineIndex = citedLineByNode[selectedNode.id] ?? null;

  const auditedCount = Object.keys(submissions).length;
  const totalNodes = scenario.nodes.length;
  const compliantCount = scenario.nodes.filter((n) => n.vulnerability === null).length;
  const isDenseExamMap = totalNodes > 6;
  const allAudited = auditedCount >= totalNodes;

  // Reset form fields cleanly when switching to a different unaudited node
  useEffect(() => {
    setValidationError('');
    const sub = submissions[selectedNodeId];
    if (sub) {
      setDecision(sub.flaggedAsVulnerable ? 'vulnerable' : 'compliant');
      setVulnType(sub.vulnerabilityType ?? '');
      setCiaPillar(sub.ciaPillar ?? '');
      setThreatVector(sub.threatVector ?? '');
    } else {
      setDecision('vulnerable');
      setVulnType('');
      setCiaPillar('');
      setThreatVector('');
    }
  }, [selectedNodeId, submissions]);

  const handleSelectNode = (nodeId: string) => {
    soundFx.playScanSelect();
    setSelectedNodeId(nodeId);
  };

  const handleRunScan = () => {
    if (isScanned || isScanning) return;
    soundFx.playScanSweep();
    setScanningNodeId(selectedNode.id);
    setValidationError('');
    window.setTimeout(() => {
      setScannedNodes((prev) => ({ ...prev, [selectedNode.id]: true }));
      setScanningNodeId((curr) => (curr === selectedNode.id ? null : curr));
    }, 180);
  };

  const handleSelectNextUnaudited = () => {
    const next = scenario.nodes.find((n) => !submissions[n.id] && n.id !== selectedNodeId);
    if (next) {
      soundFx.playScanSelect();
      setSelectedNodeId(next.id);
    }
  };

  const guidance = getTaskGuidance('1a', scenario);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (existingSub) return;

    if (!isScanned) {
      setValidationError(
        `Run "${sleuthSpec.scanActionLabel}" above first so you can inspect the evidence log before classifying this asset.`
      );
      soundFx.playError();
      return;
    }

    const citedLineText =
      citedLineIndex !== null ? evidenceLines[citedLineIndex]?.trim() : undefined;
    const isSmokingGun =
      citedLineIndex !== null && sleuthSpec.smokingGunLines.includes(citedLineIndex);

    if (decision === 'vulnerable') {
      const err = getTask1aValidationError({ vulnType, ciaPillar, threatVector });
      if (err) {
        setValidationError(err);
        soundFx.playError();
        return;
      }
      setValidationError('');
      onSubmitNode(selectedNode, {
        flaggedAsVulnerable: true,
        vulnerabilityType: vulnType,
        ciaPillar: ciaPillar as CiaPillar,
        threatVector,
        citedLineText,
        isSmokingGun,
      });
    } else {
      setValidationError('');
      onSubmitNode(selectedNode, {
        flaggedAsVulnerable: false,
        citedLineText,
        isSmokingGun: false,
      });
    }
  };

  // Build unique edges for SVG connection lines
  const edges: { from: NetworkNode; to: NetworkNode }[] = [];
  for (const node of scenario.nodes) {
    for (const targetId of node.connectedTo) {
      const target = scenario.nodes.find((n) => n.id === targetId);
      if (target) {
        edges.push({ from: node, to: target });
      }
    }
  }

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      <TaskInstructionBanner guidance={guidance} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
        {/* Left Interactive Topology Stage */}
        <section className="lg:col-span-7 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
          {/* Client Brief Strip */}
          <div className="px-5 py-4 border-b border-slate-800 bg-[#152030]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Task 1a · Asset Scoping &amp; Vulnerability Audit
              </h2>
              <div className="flex items-center gap-2.5">
                {scenario.casePack && scenario.casePack.length > 0 && onOpenCaseFile && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onOpenCaseFile();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-400/50 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Case File ({scenario.casePack.length} Docs)</span>
                  </button>
                )}
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {auditedCount} / {totalNodes} Assets Audited
                </span>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{scenario.briefSummary}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span>{scenario.sector}</span>
              <span aria-hidden="true">·</span>
              <span>{scenario.staffCount} Staff</span>
              <span aria-hidden="true">·</span>
              <span>{scenario.regulatoryContext.join(' / ')}</span>
            </div>
          </div>

          <div className="px-5 py-2 border-b border-slate-800/80 bg-[#0F1724] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>Click an asset on the map to inspect its log and answer Questions 1–4 on the right.</span>
            <span className="font-mono text-[11px] text-sky-300">
              Inspecting: {selectedNode.name}
            </span>
          </div>

          {/* Interactive Network & Facility Blueprint */}
          <div
            className="relative flex-1 tactical-grid p-4 select-none"
            data-testid="task1a-topology-map"
          >
          {/* Mobile / Narrow Viewport Grid (Prevents node overlap on phones) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:hidden">
            {scenario.nodes.map((node) => {
              const sub = submissions[node.id];
              const isSelected = node.id === selectedNodeId;
              let statusText = 'Unscanned';
              let statusColor = 'text-slate-400';
              let borderStyle = 'border-slate-700 bg-[#141F2E] hover:border-sky-400/70';

              if (sub) {
                if (node.vulnerability) {
                  statusText = sub.isExact ? 'Threat Verified' : 'Threat Logged';
                  statusColor = sub.pointsEarned >= 20 ? 'text-amber-400' : 'text-rose-400';
                  borderStyle =
                    sub.pointsEarned >= 20
                      ? 'border-amber-500/70 bg-[#1E1C1A]'
                      : 'border-rose-500/70 bg-[#22171E]';
                } else {
                  statusText = sub.isExact ? 'Compliant' : 'False Positive';
                  statusColor = sub.isExact ? 'text-emerald-400' : 'text-rose-400';
                  borderStyle = sub.isExact
                    ? 'border-emerald-500/70 bg-[#122320]'
                    : 'border-rose-500/70 bg-[#22171E]';
                }
              }

              return (
                <button
                  key={`mobile-${node.id}`}
                  type="button"
                  onClick={() => handleSelectNode(node.id)}
                  aria-label={`Inspect ${node.name}, status ${statusText}`}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${borderStyle} ${
                    isSelected ? 'ring-2 ring-sky-400 border-sky-400' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`mt-0.5 shrink-0 ${isSelected ? 'text-sky-300' : statusColor}`}>
                      <NodeIcon kind={node.kind} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-100 leading-snug">
                        {node.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400 truncate">
                        {node.ipOrZone}
                      </div>
                      <div className={`mt-1 text-[11px] font-semibold ${statusColor}`}>
                        {statusText}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop Spatial Topology Stage */}
          <div
            className={`hidden md:block relative w-full h-full ${
              isDenseExamMap ? 'min-h-[580px]' : 'min-h-[380px]'
            }`}
          >
            {/* Connection Lines SVG */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {edges.map(({ from, to }) => {
                const isHighlighted =
                  from.id === selectedNodeId || to.id === selectedNodeId;
                return (
                  <g key={`${from.id}-${to.id}`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isHighlighted ? '#38BDF8' : '#26354B'}
                      strokeWidth={isHighlighted ? '0.65' : '0.45'}
                      vectorEffect="non-scaling-stroke"
                    />
                    {isHighlighted && (
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke="#F59E0B"
                        strokeWidth="1.2"
                        vectorEffect="non-scaling-stroke"
                        className="animate-signal-flow"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Interactive Asset Nodes */}
            {scenario.nodes.map((node) => {
              const sub = submissions[node.id];
              const isSelected = node.id === selectedNodeId;

              let statusText = 'Unscanned';
              let statusColor = 'text-slate-400';
              let borderStyle = 'border-slate-700 bg-[#141F2E] hover:border-sky-400/70';

              if (sub) {
                if (node.vulnerability) {
                  statusText = sub.isExact ? 'Threat Verified' : 'Threat Logged';
                  statusColor = sub.pointsEarned >= 20 ? 'text-amber-400' : 'text-rose-400';
                  borderStyle =
                    sub.pointsEarned >= 20
                      ? 'border-amber-500/70 bg-[#1E1C1A]'
                      : 'border-rose-500/70 bg-[#22171E]';
                } else {
                  statusText = sub.isExact ? 'Compliant' : 'False Positive';
                  statusColor = sub.isExact ? 'text-emerald-400' : 'text-rose-400';
                  borderStyle = sub.isExact
                    ? 'border-emerald-500/70 bg-[#122320]'
                    : 'border-rose-500/70 bg-[#22171E]';
                }
              }

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => handleSelectNode(node.id)}
                  aria-label={`Inspect ${node.name}, status ${statusText}`}
                  aria-pressed={isSelected}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                    isDenseExamMap ? 'w-[164px] p-2' : 'w-[184px] p-2.5'
                  } text-left rounded-lg border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer ${borderStyle} ${
                    isSelected
                      ? 'ring-2 ring-sky-400 border-sky-400 shadow-lg shadow-sky-950/60 z-20 scale-[1.03]'
                      : 'z-10'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 shrink-0 ${
                        isSelected
                          ? 'text-sky-300'
                          : sub
                          ? statusColor
                          : 'text-slate-300'
                      }`}
                    >
                      <NodeIcon kind={node.kind} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-100 leading-snug line-clamp-2">
                        {node.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400 truncate">
                        {node.ipOrZone}
                      </div>
                      <div className={`mt-1 text-[11px] font-semibold ${statusColor}`}>
                        {statusText}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Topology Footer Strip */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Tip: {compliantCount} assets in this brief are already compliant — read each log before flagging.
          </div>
          {allAudited ? (
            <button
              type="button"
              onClick={onAdvanceTo1b}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Task 1b: Risk Matrix</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <span className="font-mono text-xs text-amber-400 tabular-nums">
              {totalNodes - auditedCount} remaining to unlock Task 1b
            </span>
          )}
        </div>
      </section>

      {/* Right Inspection Dossier & Classification Form */}
      <section className="lg:col-span-5 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 bg-[#152030]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-sky-400 shrink-0">
                <NodeIcon kind={selectedNode.kind} className="w-5 h-5" />
              </span>
              <h3 className="font-display text-base font-semibold text-slate-100 truncate">
                {selectedNode.name}
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400 whitespace-nowrap shrink-0">
              {selectedNode.assetRole}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Interactive Evidence Sleuth Viewer */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                <strong className="font-semibold text-slate-100">Evidence Sleuth:</strong>{' '}
                {isScanned
                  ? 'Click the exact smoking-gun line below to cite proof (+5 bonus when flagging a flaw).'
                  : 'Run the diagnostic check below to pull live audit evidence for this asset.'}
              </span>
              {isScanned && citedLineIndex !== null && !existingSub && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300">
                  <Sparkles className="w-3 h-3" />
                  <span>Line {citedLineIndex + 1} cited</span>
                </span>
              )}
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-[#0B111A] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#0F1724]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200 min-w-0">
                  <FileTerminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{selectedNode.evidence.title}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 truncate max-w-[180px]">
                  {selectedNode.evidence.source}
                </span>
              </div>

              {!isScanned ? (
                <div className="p-4 space-y-3" data-testid="evidence-scan-panel">
                  <div className="font-mono text-xs text-sky-300 bg-[#0F1724] border border-slate-800 rounded-md px-3 py-2 truncate">
                    $ {sleuthSpec.scanCommand}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{sleuthSpec.evidenceHint}</p>
                  <button
                    type="button"
                    onClick={handleRunScan}
                    disabled={isScanning}
                    data-testid="run-evidence-scan-btn"
                    className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Radar className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                    <span>{isScanning ? 'Scanning asset...' : sleuthSpec.scanActionLabel}</span>
                  </button>
                </div>
              ) : (
                <div className="p-2 font-mono text-xs leading-relaxed divide-y divide-slate-900/60">
                  {evidenceLines.map((line, idx) => {
                    const isBlank = line.trim().length === 0;
                    if (isBlank) {
                      return <div key={`blank-${idx}`} className="h-2" aria-hidden="true" />;
                    }
                    const isCited = citedLineIndex === idx;
                    const showSmokingReveal =
                      Boolean(existingSub) && sleuthSpec.smokingGunLines.includes(idx);

                    return (
                      <button
                        key={`line-${idx}`}
                        type="button"
                        disabled={Boolean(existingSub)}
                        onClick={() => {
                          soundFx.playClick();
                          setCitedLineByNode((prev) => ({
                            ...prev,
                            [selectedNode.id]: prev[selectedNode.id] === idx ? null : idx,
                          }));
                        }}
                        aria-pressed={isCited}
                        className={`w-full text-left px-2 py-1 rounded flex items-start justify-between gap-2 transition-colors ${
                          existingSub ? 'cursor-default' : 'cursor-pointer'
                        } ${
                          showSmokingReveal
                            ? 'bg-emerald-950/50 text-emerald-200 ring-1 ring-emerald-700/60'
                            : isCited
                            ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/70'
                            : 'text-slate-200 hover:bg-slate-800/70'
                        }`}
                      >
                        <span className="whitespace-pre-wrap break-words flex-1">
                          <span className="text-slate-500 select-none mr-2 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {line}
                        </span>
                        {isCited && !existingSub && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 shrink-0 mt-0.5">
                            Cited
                          </span>
                        )}
                        {showSmokingReveal && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300 shrink-0 mt-0.5">
                            Key Proof
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Audit Classification Form or Examiner Result */}
          {!existingSub ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  {decision === 'vulnerable'
                    ? 'Question 1 of 4 · Is this asset vulnerable or already compliant?'
                    : 'Question 1 of 1 · Is this asset vulnerable or already compliant?'}
                </div>
                <p className="text-xs text-slate-400 mt-0.5 mb-2">
                  Choose <strong className="text-slate-200">Flag Vulnerability</strong> if the log
                  reveals a security gap, or <strong className="text-slate-200">Verify Compliant</strong>{' '}
                  if controls already meet good practice.
                </p>
                <div
                  className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0B111A] border border-slate-800"
                  role="group"
                  aria-label="Question 1: Is this asset vulnerable or already compliant?"
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setDecision('vulnerable');
                      setValidationError('');
                    }}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      decision === 'vulnerable'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Flag Vulnerability</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setDecision('compliant');
                      setValidationError('');
                    }}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      decision === 'compliant'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verify Compliant</span>
                  </button>
                </div>
              </div>

              {decision === 'vulnerable' ? (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="vuln-type-select"
                      className="block text-xs font-semibold text-slate-100"
                    >
                      Question 2 of 4 · What specific vulnerability is shown in the log?
                    </label>
                    <p className="text-xs text-slate-400 mt-0.5 mb-1.5">
                      Pick the weakness that best matches the audit evidence above.
                    </p>
                    <select
                      id="vuln-type-select"
                      value={vulnType}
                      onChange={(e) => {
                        setVulnType(e.target.value);
                        setValidationError('');
                      }}
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      <option value="">Select vulnerability classification...</option>
                      {scenario.vulnerabilityTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Question 3 of 4 · Which CIA Triad pillar is MOST directly at risk?
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 mb-1.5">
                      Choose the primary harm if this flaw is exploited.
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {CIA_PILLAR_GUIDANCE.map((item) => (
                        <button
                          key={item.pillar}
                          type="button"
                          title={item.description}
                          onClick={() => {
                            soundFx.playClick();
                            setCiaPillar(item.pillar);
                            setValidationError('');
                          }}
                          aria-pressed={ciaPillar === item.pillar}
                          className={`py-2 px-2 rounded-lg border text-center transition-colors cursor-pointer ${
                            ciaPillar === item.pillar
                              ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                              : 'bg-[#0B111A] border-slate-700 text-slate-200 hover:border-slate-500'
                          }`}
                        >
                          <div className="text-xs font-semibold">{item.pillar}</div>
                          <div
                            className={`text-[11px] mt-0.5 ${
                              ciaPillar === item.pillar ? 'text-sky-200' : 'text-slate-400'
                            }`}
                          >
                            {item.shortCue}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="threat-vector-select"
                      className="block text-xs font-semibold text-slate-100"
                    >
                      Question 4 of 4 · How would an attacker exploit this (Threat Vector)?
                    </label>
                    <p className="text-xs text-slate-400 mt-0.5 mb-1.5">
                      Select the attack method that takes advantage of this specific flaw.
                    </p>
                    <select
                      id="threat-vector-select"
                      value={threatVector}
                      onChange={(e) => {
                        setThreatVector(e.target.value);
                        setValidationError('');
                      }}
                      className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      <option value="">Select threat vector...</option>
                      {scenario.threatVectorOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg border border-emerald-800/60 bg-[#0E1B1A] text-xs text-slate-200 leading-relaxed">
                  <strong className="font-semibold text-emerald-300">Compliance check:</strong> Only
                  submit as compliant if the evidence log shows strong patching, access control,
                  encryption, or physical security with no gaps. ({compliantCount} of the {totalNodes} assets in
                  this brief are already compliant.)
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

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {decision === 'vulnerable'
                  ? 'Submit Vulnerability Finding'
                  : 'Confirm Asset Is Compliant'}
              </button>
            </form>
          ) : (
            <div
              className={`rounded-lg border p-4 space-y-3 ${
                existingSub.isExact
                  ? 'border-emerald-600/60 bg-emerald-950/25'
                  : existingSub.pointsEarned > 0
                  ? 'border-amber-600/60 bg-amber-950/25'
                  : 'border-rose-600/60 bg-rose-950/25'
              }`}
              data-testid="task1a-feedback"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {existingSub.isExact ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300">Examiner Match</span>
                    </>
                  ) : existingSub.pointsEarned > 0 ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span className="text-amber-300">Partial Match</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      <span className="text-rose-300">Calibration Needed</span>
                    </>
                  )}
                </div>
                <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                  {existingSub.pointsEarned} / {existingSub.maxPoints} pts
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">{existingSub.feedback}</p>

              {!allAudited ? (
                <button
                  type="button"
                  onClick={handleSelectNextUnaudited}
                  className="w-full py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs transition-colors cursor-pointer"
                >
                  Inspect Next Unaudited Asset
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAdvanceTo1b}
                  className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Continue to Task 1b: Risk Matrix
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
