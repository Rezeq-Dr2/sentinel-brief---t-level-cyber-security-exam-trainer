import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  GraduationCap,
  HelpCircle,
  Lock,
  Network,
  Play,
  RotateCcw,
  Router,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wifi,
} from 'lucide-react';
import {
  evaluateObjectiveGuidedSteps,
  evaluatePacketLab,
  executeCliCommand,
  getCliModeHelperLabel,
  getCliPrompt,
  LabDeviceState,
  PacketLabBlueprint,
  PacketLabEvaluation,
  PacketProbeResult,
} from '../game/packetLabEngine';
import { GameMode } from '../game/types';
import { soundFx } from '../game/sound';
import { CiscoIosPrimerModal } from './CiscoIosPrimerModal';

interface PacketLabPanelProps {
  blueprint: PacketLabBlueprint;
  devices: Record<string, LabDeviceState>;
  mode: GameMode;
  allBudgetControlsDeployed: boolean;
  isExamTier: boolean;
  onUpdateDevice: (deviceId: string, nextState: LabDeviceState) => void;
  onResetDevice: (deviceId: string) => void;
  onFinishAssessment: () => void;
  onBackToBudgetPlan: () => void;
}

const IOS_AUTOCOMPLETE = [
  'enable',
  'configure terminal',
  'show running-config',
  'show vlan brief',
  'show ip interface brief',
  'show access-lists',
  'show port-security',
  'show ip ssh',
  'ip access-list extended ',
  'ip access-group ',
  'ip ssh version 2',
  'service password-encryption',
  'line vty 0 4',
  'transport input ssh',
  'login local',
  'switchport mode access',
  'switchport access vlan ',
  'switchport port-security',
  'logging host ',
  'ntp server ',
  'shutdown',
  'no shutdown',
  'copy running-config startup-config',
  'write memory',
];

export function PacketLabPanel({
  blueprint,
  devices,
  mode,
  allBudgetControlsDeployed,
  isExamTier,
  onUpdateDevice,
  onResetDevice,
  onFinishAssessment,
  onBackToBudgetPlan,
}: PacketLabPanelProps) {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(blueprint.devices[0].id);
  const [inputValue, setInputValue] = useState<string>('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [activeLeftTab, setActiveLeftTab] = useState<'objectives' | 'probes'>('objectives');
  const [syntaxHelpOpen, setSyntaxHelpOpen] = useState<boolean>(false);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<number | null>(null);
  const [highlightedProbeId, setHighlightedProbeId] = useState<string | null>(null);
  const [expandedHintId, setExpandedHintId] = useState<string | null>(null);
  const [primerOpen, setPrimerOpen] = useState<boolean>(false);

  const terminalScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep selectedDeviceId valid when switching scenarios
  useEffect(() => {
    if (!devices[selectedDeviceId]) {
      setSelectedDeviceId(blueprint.devices[0].id);
    }
  }, [blueprint, devices, selectedDeviceId]);

  const activeDevice = devices[selectedDeviceId] ?? devices[blueprint.devices[0].id];

  const evaluation: PacketLabEvaluation = useMemo(
    () => evaluatePacketLab(blueprint, devices),
    [blueprint, devices]
  );

  // Auto-scroll terminal deterministically to bottom whenever lines change
  useEffect(() => {
    if (terminalScrollRef.current) {
      terminalScrollRef.current.scrollTop = terminalScrollRef.current.scrollHeight;
    }
  }, [activeDevice.terminalLines.length, selectedDeviceId]);

  const nodeCoords = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    for (const d of blueprint.devices) {
      map[d.id] = { x: d.x, y: d.y };
    }
    for (const ep of blueprint.endpoints) {
      map[ep.id] = { x: ep.x, y: ep.y };
    }
    return map;
  }, [blueprint]);

  const highlightedProbe: PacketProbeResult | null = useMemo(() => {
    if (!highlightedProbeId) return null;
    return evaluation.probes.find((p) => p.probeId === highlightedProbeId) ?? null;
  }, [evaluation.probes, highlightedProbeId]);

  const runCliInput = (rawCommand: string) => {
    const nextState = executeCliCommand(activeDevice, rawCommand);
    onUpdateDevice(activeDevice.id, nextState);
    setInputValue('');
    setHistoryIndex(-1);
  };

  const handleLoadGuidedCommand = (deviceId: string, command: string) => {
    soundFx.playClick();
    if (deviceId !== activeDevice.id) {
      setSelectedDeviceId(deviceId);
    }
    setInputValue(command);
    setHistoryIndex(-1);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleOpenFirstPendingWalkthrough = () => {
    const firstPending = blueprint.objectives.find(
      (obj) => !evaluation.objectives.find((r) => r.id === obj.id)?.met
    );
    if (firstPending) {
      setActiveLeftTab('objectives');
      setExpandedHintId(firstPending.id);
      setSelectedDeviceId(firstPending.deviceId);
    }
    setPrimerOpen(false);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleSubmitCli = (e: React.FormEvent) => {
    e.preventDefault();
    runCliInput(inputValue);
    inputRef.current?.focus();
  };

  const handleKeyDownCli = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const history = activeDevice.commandHistory;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInputValue(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex < 0) return;
      if (historyIndex >= history.length - 1) {
        setHistoryIndex(-1);
        setInputValue('');
      } else {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setInputValue(history[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const lower = inputValue.trim().toLowerCase();
      if (!lower) return;
      const match = IOS_AUTOCOMPLETE.find((c) => c.startsWith(lower));
      if (match) {
        setInputValue(match);
      }
    }
  };

  const handleRunPacketVerification = () => {
    setLastVerifiedAt(Date.now());
    setActiveLeftTab('probes');
    const firstFailing = evaluation.probes.find((p) => !p.passed);
    setHighlightedProbeId(firstFailing?.probeId ?? evaluation.probes[0]?.probeId ?? null);
    if (evaluation.probesPassedCount === evaluation.totalProbes) {
      soundFx.playSuccess();
    } else if (evaluation.probesPassedCount > 0) {
      soundFx.playPartial();
    } else {
      soundFx.playError();
    }
  };

  const deviceObjectiveStatus = useMemo(() => {
    const map: Record<string, { met: number; total: number }> = {};
    for (const d of blueprint.devices) {
      const objs = evaluation.objectives.filter((o) => o.deviceId === d.id);
      map[d.id] = {
        met: objs.filter((o) => o.met).length,
        total: objs.length,
      };
    }
    return map;
  }, [blueprint.devices, evaluation.objectives]);

  const isLinkHighlighted = (from: string, to: string): 'pass' | 'fail' | null => {
    if (!highlightedProbe) return null;
    const path = highlightedProbe.pathNodeIds;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      if ((a === from && b === to) || (a === to && b === from)) {
        return highlightedProbe.passed ? 'pass' : 'fail';
      }
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-4 flex-1 min-h-0" data-testid="packet-lab-panel">
      {/* Top Practical Lab Summary & Action Bar */}
      <section className="bg-[#121B28] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono text-sky-300 font-semibold">
              Practical Network &amp; CLI Lab
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              {evaluation.objectivesMetCount}/{evaluation.totalObjectives} Objectives Verified
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-300 font-semibold">
              {evaluation.pointsEarned} / {evaluation.maxPoints} pts (Band {evaluation.band})
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {evaluation.probesPassedCount}/{evaluation.totalProbes} Packet Probes Passing
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
            {blueprint.labSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setPrimerOpen(true);
            }}
            data-testid="packet-lab-primer-btn"
            className="px-3.5 py-2 rounded-lg border border-sky-500/50 bg-sky-950/35 hover:border-sky-400 text-sky-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>IOS Quick Primer</span>
          </button>

          <button
            type="button"
            onClick={handleRunPacketVerification}
            data-testid="packet-lab-verify-btn"
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Run Packet Verification</span>
          </button>

          {allBudgetControlsDeployed ? (
            <button
              type="button"
              onClick={onFinishAssessment}
              data-testid="packet-lab-finish-btn"
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>
                {isExamTier
                  ? 'Continue to Formal Written Report →'
                  : 'Launch Red Team Replay & Grade →'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackToBudgetPlan}
              className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              ← Finish Step 1 Budget Controls
            </button>
          )}
        </div>
      </section>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0 lg:h-[calc(100vh-260px)] lg:min-h-[500px] lg:max-h-[640px]">
        {/* Left Zone (5 cols): Interactive Live Topology + Objectives / Packet Probe Results */}
        <section className="lg:col-span-5 flex flex-col gap-3.5 min-h-0 h-full">
          {/* Interactive Topology Canvas */}
          <div className="bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden shrink-0">
            <div className="px-4 py-2.5 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <Network className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Live Lab Topology · Click Device to Open Console</span>
              </div>
              {highlightedProbe && (
                <button
                  type="button"
                  onClick={() => setHighlightedProbeId(null)}
                  className="text-[11px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Clear Trace
                </button>
              )}
            </div>

            <div className="relative h-[225px] bg-[#0B111A] overflow-hidden select-none">
              {/* Subtle engineering dot grid */}
              <div
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(circle, rgba(148,163,184,0.45) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                }}
              />

              {/* SVG Network Links & Packet Trace Paths */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {blueprint.links.map((link) => {
                  const a = nodeCoords[link.from];
                  const b = nodeCoords[link.to];
                  if (!a || !b) return null;
                  const state = isLinkHighlighted(link.from, link.to);
                  const stroke =
                    state === 'pass'
                      ? '#10B981'
                      : state === 'fail'
                      ? '#F43F5E'
                      : '#334155';
                  return (
                    <line
                      key={`${link.from}-${link.to}`}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeWidth={state ? 0.9 : 0.45}
                      strokeDasharray={state === 'fail' ? '2 1.2' : undefined}
                    />
                  );
                })}
              </svg>

              {/* Static Endpoint Nodes */}
              {blueprint.endpoints.map((ep) => {
                const Icon =
                  ep.kind === 'attacker' ? ShieldAlert : ep.kind === 'server' ? Server : Wifi;
                const accent =
                  ep.kind === 'attacker'
                    ? 'border-rose-700/60 text-rose-300 bg-[#180E14]'
                    : 'border-slate-700 text-slate-300 bg-[#0E1623]';
                return (
                  <div
                    key={ep.id}
                    style={{ left: `${ep.x}%`, top: `${ep.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1.5 rounded-lg border ${accent} text-center max-w-[126px] pointer-events-none`}
                  >
                    <Icon className="w-3.5 h-3.5 mx-auto mb-0.5" />
                    <div className="text-[10px] font-semibold leading-tight truncate">
                      {ep.label}
                    </div>
                    <div className="text-[9px] font-mono text-slate-400 leading-tight truncate">
                      {ep.sublabel}
                    </div>
                  </div>
                );
              })}

              {/* Interactive Configurable Network Devices */}
              {blueprint.devices.map((devSpec) => {
                const devState = devices[devSpec.id] ?? devSpec;
                const status = deviceObjectiveStatus[devSpec.id] ?? { met: 0, total: 1 };
                const fullyHardened = status.total > 0 && status.met === status.total;
                const isSelected = devSpec.id === activeDevice.id;
                const isStoppedHere = highlightedProbe?.stoppedAtNodeId === devSpec.id;
                const Icon =
                  devSpec.kind === 'firewall'
                    ? Shield
                    : devSpec.kind === 'switch'
                    ? Network
                    : Router;

                return (
                  <button
                    key={devSpec.id}
                    type="button"
                    onClick={() => {
                      soundFx.playScanSelect();
                      setSelectedDeviceId(devSpec.id);
                      inputRef.current?.focus();
                    }}
                    aria-pressed={isSelected}
                    style={{ left: `${devSpec.x}%`, top: `${devSpec.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-2 rounded-lg border text-center transition-colors cursor-pointer min-w-[112px] ${
                      isSelected
                        ? 'bg-[#17263A] border-sky-400 ring-2 ring-sky-400/50 text-white'
                        : fullyHardened
                        ? 'bg-[#0F241E] border-emerald-500/70 text-emerald-100 hover:border-emerald-400'
                        : 'bg-[#121B28] border-amber-500/60 text-slate-100 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          fullyHardened ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="font-mono text-[11px] font-bold leading-none">
                        {devState.hostname}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] font-mono leading-none tabular-nums">
                      {fullyHardened ? (
                        <span className="text-emerald-300">Hardened ({status.met}/{status.total})</span>
                      ) : (
                        <span className="text-amber-300">
                          {status.met}/{status.total} Tasks
                        </span>
                      )}
                    </div>
                    {isStoppedHere && (
                      <div className="mt-1 text-[9px] font-mono font-semibold text-sky-300 leading-none">
                        {highlightedProbe?.passed ? 'Blocked Here' : 'Dropped Here'}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {highlightedProbe && (
              <div
                className={`px-4 py-2 border-t text-xs flex items-center justify-between gap-2 ${
                  highlightedProbe.passed
                    ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-800/50 text-rose-200'
                }`}
              >
                <span className="font-mono text-[11px] leading-snug">
                  <strong>Trace ({highlightedProbe.title}):</strong> {highlightedProbe.traceDetail}
                </span>
              </div>
            )}
          </div>

          {/* Objectives & Packet Verification Deck */}
          <div className="bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden flex-1 flex flex-col min-h-[260px]">
            <div
              className="px-3 py-2.5 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-2"
              role="tablist"
              aria-label="Lab Verification Panels"
            >
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B111A] border border-slate-800">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeLeftTab === 'objectives'}
                  onClick={() => {
                    soundFx.playClick();
                    setActiveLeftTab('objectives');
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeLeftTab === 'objectives'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Objectives ({evaluation.objectivesMetCount}/{evaluation.totalObjectives})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeLeftTab === 'probes'}
                  onClick={() => {
                    soundFx.playClick();
                    setActiveLeftTab('probes');
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeLeftTab === 'probes'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Packet Tests ({evaluation.probesPassedCount}/{evaluation.totalProbes})
                </button>
              </div>

              {lastVerifiedAt && (
                <span className="text-[11px] font-mono text-slate-400">Live verified</span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {activeLeftTab === 'objectives' &&
                mode === 'study' &&
                evaluation.objectivesMetCount === 0 &&
                !expandedHintId && (
                  <div className="p-2.5 rounded-lg bg-sky-950/30 border border-sky-700/50 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-sky-100 leading-snug">
                      <strong className="text-sky-300">New to Packet Tracer CLI?</strong> Open a
                      step-by-step walkthrough for any task below.
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          handleOpenFirstPendingWalkthrough();
                        }}
                        data-testid="start-guided-walkthrough-btn"
                        className="px-2.5 py-1 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Start Guided Walkthrough
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setPrimerOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-md border border-sky-600/60 bg-[#0E1623] hover:border-sky-400 text-sky-200 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        60s Primer
                      </button>
                    </div>
                  </div>
                )}

              {activeLeftTab === 'objectives' &&
                blueprint.objectives.map((spec) => {
                  const res = evaluation.objectives.find((o) => o.id === spec.id)!;
                  const hintOpen = expandedHintId === spec.id;
                  const targetDevice = devices[spec.deviceId];
                  const guidedProgress =
                    mode === 'study' && targetDevice
                      ? evaluateObjectiveGuidedSteps(spec, targetDevice, res.met)
                      : null;

                  return (
                    <div
                      key={spec.id}
                      className={`p-3 rounded-lg border transition-colors ${
                        res.met
                          ? 'bg-[#0F211C] border-emerald-700/60'
                          : 'bg-[#0E1623] border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playScanSelect();
                            setSelectedDeviceId(spec.deviceId);
                            inputRef.current?.focus();
                          }}
                          className="text-left group cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 group-hover:text-sky-300 transition-colors">
                            {res.met ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span>{spec.title}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-mono text-slate-400">
                            Device: {spec.deviceHostname} · {res.earned}/{spec.points} pts ·{' '}
                            <span className={res.met ? 'text-emerald-300' : 'text-amber-300'}>
                              {res.met ? 'VERIFIED' : 'PENDING'}
                            </span>
                          </div>
                        </button>

                        {mode === 'study' && !res.met && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              if (!hintOpen) {
                                setSelectedDeviceId(spec.deviceId);
                              }
                              setExpandedHintId(hintOpen ? null : spec.id);
                            }}
                            aria-expanded={hintOpen}
                            data-testid={`objective-guide-btn-${spec.id}`}
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                              hintOpen
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                : 'bg-[#121B28] border-sky-600/50 text-sky-300 hover:border-sky-400 hover:text-sky-100'
                            }`}
                          >
                            <HelpCircle className="w-3 h-3" />
                            <span>{hintOpen ? 'Hide Guide' : 'Step-by-Step'}</span>
                          </button>
                        )}
                      </div>

                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{spec.brief}</p>
                      <p
                        className={`mt-1 text-[11px] font-mono leading-snug ${
                          res.met ? 'text-emerald-300/90' : 'text-slate-400'
                        }`}
                      >
                        {res.detail}
                      </p>

                      {mode === 'study' && hintOpen && !res.met && guidedProgress && (
                        <div
                          className="mt-2.5 p-2.5 rounded-lg bg-[#070B12] border border-sky-800/60 space-y-2"
                          data-testid={`objective-guide-panel-${spec.id}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-800/80 pb-1.5">
                            <span className="font-mono text-sky-300 font-semibold">
                              Guided Steps on {spec.deviceHostname} · {guidedProgress.completedCount}/
                              {guidedProgress.totalCount} done
                            </span>
                            {activeDevice.id !== spec.deviceId && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundFx.playScanSelect();
                                  setSelectedDeviceId(spec.deviceId);
                                  inputRef.current?.focus();
                                }}
                                className="font-mono text-amber-300 hover:text-amber-200 underline cursor-pointer"
                              >
                                Switch console to {spec.deviceHostname}
                              </button>
                            )}
                          </div>

                          {guidedProgress.modeFixHint && (
                            <div className="p-2 rounded-md bg-amber-950/35 border border-amber-700/50 flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-amber-200 leading-snug">
                                {guidedProgress.modeFixHint.reason}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleLoadGuidedCommand(
                                    spec.deviceId,
                                    guidedProgress.modeFixHint!.command
                                  )
                                }
                                className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                              >
                                Paste &ldquo;{guidedProgress.modeFixHint.command}&rdquo;
                              </button>
                            </div>
                          )}

                          <ol className="space-y-1.5">
                            {guidedProgress.steps.map((step) => {
                              const isDone = step.status === 'done';
                              const isNext = step.status === 'next';
                              return (
                                <li
                                  key={`${spec.id}-step-${step.index}`}
                                  className={`p-2 rounded-md border text-[11px] transition-colors ${
                                    isDone
                                      ? 'bg-[#0B1714] border-emerald-900/50 text-slate-400'
                                      : isNext
                                      ? 'bg-[#0E1C2E] border-sky-500/70 text-slate-100'
                                      : 'bg-[#0B111A] border-slate-800/80 text-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      {isDone ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      ) : (
                                        <span
                                          className={`font-mono text-[10px] font-bold shrink-0 ${
                                            isNext ? 'text-sky-300' : 'text-slate-500'
                                          }`}
                                        >
                                          {step.index + 1}.
                                        </span>
                                      )}
                                      <code
                                        className={`font-mono font-semibold truncate ${
                                          isDone
                                            ? 'line-through text-emerald-300/70'
                                            : isNext
                                            ? 'text-amber-300'
                                            : 'text-slate-200'
                                        }`}
                                      >
                                        {step.command}
                                      </code>
                                      {isNext && (
                                        <span className="font-mono text-[10px] text-sky-300 font-semibold shrink-0">
                                          · NEXT
                                        </span>
                                      )}
                                    </div>

                                    {!isDone && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleLoadGuidedCommand(spec.deviceId, step.command)
                                        }
                                        data-testid={`paste-step-${spec.id}-${step.index}`}
                                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                                          isNext
                                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                            : 'bg-[#152030] hover:bg-slate-700 text-slate-200'
                                        }`}
                                      >
                                        <CornerDownLeft className="w-2.5 h-2.5" />
                                        <span>Paste to CLI</span>
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-1 text-[11px] text-slate-400 leading-snug pl-5">
                                    {step.explanation}
                                  </p>
                                </li>
                              );
                            })}
                          </ol>

                          <p className="text-[11px] text-slate-400 leading-snug pt-0.5">
                            Click <strong className="text-slate-200">Paste to CLI</strong> (or type
                            the command yourself) and press{' '}
                            <strong className="text-amber-300">Enter</strong> to run it on the live
                            device.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}

              {activeLeftTab === 'probes' &&
                evaluation.probes.map((probe) => {
                  const selected = highlightedProbeId === probe.probeId;
                  return (
                    <button
                      key={probe.probeId}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setHighlightedProbeId(selected ? null : probe.probeId);
                      }}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#17263A] border-sky-400'
                          : probe.passed
                          ? 'bg-[#0F211C] border-emerald-800/60 hover:border-emerald-600'
                          : 'bg-[#1D1116] border-rose-800/60 hover:border-rose-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                          {probe.passed ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          )}
                          <span>{probe.title}</span>
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold shrink-0 ${
                            probe.passed ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {probe.actualOutcome} · {probe.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-slate-400">
                        {probe.sourceLabel} → {probe.destinationLabel} ·{' '}
                        {probe.protocol.toUpperCase()}
                        {probe.port ? `/${probe.port}` : ''} · Expected {probe.expectedOutcome}
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-snug">
                        {probe.traceDetail}
                      </p>
                    </button>
                  );
                })}
            </div>
          </div>
        </section>

        {/* Right Zone (7 cols): Cisco IOS Console Terminal */}
        <section className="lg:col-span-7 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden h-full min-h-[460px]">
          {/* Device Selector Tabs + Reset */}
          <div className="px-4 py-3 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Network Device Consoles"
            >
              {blueprint.devices.map((devSpec) => {
                const dev = devices[devSpec.id] ?? devSpec;
                const active = devSpec.id === activeDevice.id;
                const status = deviceObjectiveStatus[devSpec.id];
                const done = status && status.total > 0 && status.met === status.total;
                return (
                  <button
                    key={devSpec.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedDeviceId(devSpec.id);
                      inputRef.current?.focus();
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0E1623] text-slate-300 hover:text-white border border-slate-700'
                    }`}
                  >
                    <Terminal className="w-3.5 h-3.5 shrink-0" />
                    <span>{dev.hostname}</span>
                    {done && (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-slate-950' : 'text-emerald-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onResetDevice(activeDevice.id);
              }}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset {activeDevice.hostname}</span>
            </button>
          </div>

          {/* Quick-Inspect IOS Commands Strip */}
          <div className="px-4 py-2 border-b border-slate-800 bg-[#0F1724] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              <span className="text-slate-400 mr-1">Inspect:</span>
              {[
                { label: 'sh run', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show running-config' : 'do show running-config' },
                { label: 'sh ip int br', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show ip interface brief' : 'do show ip interface brief' },
                { label: 'sh vlan br', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show vlan brief' : 'do show vlan brief' },
                { label: 'sh access-lists', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show access-lists' : 'do show access-lists' },
                { label: 'sh port-sec', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show port-security' : 'do show port-security' },
                { label: 'sh ip ssh', cmd: activeDevice.mode === 'user' || activeDevice.mode === 'privileged' ? 'show ip ssh' : 'do show ip ssh' },
                { label: '? help', cmd: '?' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    runCliInput(btn.cmd);
                    inputRef.current?.focus();
                  }}
                  className="px-2 py-1 rounded bg-[#152030] hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-mono text-slate-400">
              {activeDevice.configSaved
                ? 'Startup-Config: Saved'
                : activeDevice.dirtySinceSave
                ? 'Unsaved changes (run wr)'
                : activeDevice.role}
            </span>
          </div>

          {/* Terminal Output Scrollback */}
          <div
            ref={terminalScrollRef}
            onClick={() => inputRef.current?.focus()}
            className="flex-1 min-h-0 overflow-y-auto p-4 bg-[#070B12] font-mono text-xs leading-relaxed space-y-1.5 cursor-text"
            data-testid="packet-lab-terminal-output"
          >
            {activeDevice.terminalLines.map((line, idx) => {
              const color =
                line.kind === 'prompt'
                  ? 'text-slate-100 font-semibold'
                  : line.kind === 'error'
                  ? 'text-rose-400'
                  : line.kind === 'success'
                  ? 'text-emerald-300'
                  : line.kind === 'info'
                  ? 'text-sky-300'
                  : 'text-slate-300';
              return (
                <pre key={idx} className={`${color} whitespace-pre-wrap break-words font-mono`}>
                  {line.text}
                </pre>
              );
            })}
          </div>

          {/* Live Prompt Mode Helper Strip */}
          <div className="px-4 py-1.5 border-t border-slate-800/90 bg-[#0D1420] flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span className="truncate text-sky-300/90">{getCliModeHelperLabel(activeDevice)}</span>
            <span className="shrink-0 text-slate-500 hidden sm:inline">
              Tab complete · ↑↓ history · ? help
            </span>
          </div>

          {/* Interactive CLI Prompt Form */}
          <form
            onSubmit={handleSubmitCli}
            className="px-4 py-2.5 border-t border-slate-800 bg-[#0B1018] flex items-center gap-2.5"
          >
            <label
              htmlFor="packet-lab-cli-input"
              className="font-mono text-xs font-bold text-amber-400 whitespace-nowrap shrink-0"
            >
              {getCliPrompt(activeDevice)}
            </label>
            <input
              ref={inputRef}
              id="packet-lab-cli-input"
              data-testid="packet-lab-cli-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDownCli}
              autoComplete="off"
              spellCheck={false}
              placeholder='Type Cisco IOS command (e.g. "enable", "conf t", "?" for help, Tab to complete)'
              className="flex-1 bg-transparent text-slate-100 font-mono text-xs focus:outline-none placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Execute
            </button>
          </form>

          {/* Collapsible Cisco IOS Syntax Reference (Study Mode Open / Timed Mock Locked) */}
          <div className="border-t border-slate-800 bg-[#101824] px-4 py-2.5">
            {mode === 'study' ? (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSyntaxHelpOpen((prev) => !prev);
                  }}
                  aria-expanded={syntaxHelpOpen}
                  className="w-full flex items-center justify-between text-xs text-sky-300 hover:text-sky-200 font-medium cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Cisco IOS Syntax Reference (Study Mode)</span>
                  </span>
                  {syntaxHelpOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {syntaxHelpOpen && (
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono text-slate-300">
                    <div className="p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 space-y-0.5">
                      <div className="text-amber-300 font-semibold">VLANs &amp; Switchports</div>
                      <div>vlan 20 → name Clinical-OT</div>
                      <div>int fa0/1 → sw mode access</div>
                      <div>switchport access vlan 20</div>
                      <div>switchport port-security</div>
                      <div>int fa0/24 → shutdown</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 space-y-0.5">
                      <div className="text-sky-300 font-semibold">Extended ACLs &amp; SSHv2</div>
                      <div>ip access-list extended WAN-IN</div>
                      <div>deny tcp any any eq 3389</div>
                      <div>permit tcp any any eq 443</div>
                      <div>int gi0/0 → ip access-group WAN-IN in</div>
                      <div>ip ssh version 2 · line vty 0 4 → transport input ssh</div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Study Mode syntax sheet is locked in Timed Mock — built-in IOS{' '}
                  <code className="font-mono text-slate-200">?</code> help inside the terminal
                  remains available.
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      <CiscoIosPrimerModal
        open={primerOpen}
        mode={mode}
        onClose={() => setPrimerOpen(false)}
        onStartGuidedWalkthrough={mode === 'study' ? handleOpenFirstPendingWalkthrough : undefined}
      />
    </div>
  );
}
