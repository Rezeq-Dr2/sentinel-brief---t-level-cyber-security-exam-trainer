import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Zap,
} from 'lucide-react';
import { Scenario } from '../game/types';
import { RedTeamSimulationSummary } from '../game/redTeamSimulation';
import { formatCurrencyGbp } from '../game/scoring';
import { soundFx } from '../game/sound';
import { NodeIcon } from './NodeIcon';

interface RedTeamReplayModalProps {
  scenario: Scenario;
  simulation: RedTeamSimulationSummary;
  onProceedToDebrief: () => void;
}

export function RedTeamReplayModal({
  scenario,
  simulation,
  onProceedToDebrief,
}: RedTeamReplayModalProps) {
  const [resolvedCount, setResolvedCount] = useState<number>(0);
  const [activeWaveIdx, setActiveWaveIdx] = useState<number>(0);

  const totalWaves = simulation.waves.length;
  const isFinished = resolvedCount >= totalWaves;

  useEffect(() => {
    if (resolvedCount >= totalWaves) return;

    setActiveWaveIdx(resolvedCount);
    const wave = simulation.waves[resolvedCount];

    const timer = window.setTimeout(() => {
      if (wave.outcome === 'blocked') {
        soundFx.playShieldBlock();
      } else {
        soundFx.playBreachAlert();
      }
      setResolvedCount((prev) => prev + 1);
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [resolvedCount, totalWaves, simulation.waves]);

  const resolvedWaves = simulation.waves.slice(0, resolvedCount);
  const currentWave = !isFinished ? simulation.waves[activeWaveIdx] : null;

  const liveLoss = resolvedWaves.reduce((sum, w) => sum + w.estimatedLossGbp, 0);
  const liveDowntime = resolvedWaves.reduce((sum, w) => sum + w.downtimeHours, 0);
  const liveBlocked = resolvedWaves.filter((w) => w.outcome === 'blocked').length;

  const handleSkip = () => {
    soundFx.playClick();
    setResolvedCount(totalWaves);
  };

  const handleReplay = () => {
    soundFx.playClick();
    setResolvedCount(0);
    setActiveWaveIdx(0);
  };

  // Unique edges for topology SVG
  const edges: { from: { id: string; x: number; y: number }; to: { id: string; x: number; y: number } }[] = [];
  for (const node of scenario.nodes) {
    for (const targetId of node.connectedTo) {
      const target = scenario.nodes.find((n) => n.id === targetId);
      if (target) edges.push({ from: node, to: target });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/92 overflow-y-auto p-4 md:p-6 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redteam-replay-title"
      data-testid="redteam-replay-modal"
    >
      <div className="w-full max-w-5xl bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl overflow-hidden my-auto">
        {/* Top Banner */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-rose-300">
                Red Team Stress Test · {scenario.companyName}
              </div>
              <h2
                id="redteam-replay-title"
                className="font-display text-xl font-bold text-slate-100 leading-tight"
              >
                {isFinished
                  ? simulation.breachedCount === 0 && simulation.containedCount === 0
                    ? 'All Cyberattacks Repelled — Network Resilient'
                    : 'Simulation Complete — Defence Impact Report'
                  : `Wave ${activeWaveIdx + 1} of ${totalWaves} · Testing ${currentWave?.nodeName}`}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isFinished ? (
              <button
                type="button"
                onClick={handleSkip}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip Replay</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReplay}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Waves</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Telemetry Counters */}
        <div className="grid grid-cols-3 divide-x divide-slate-800 border-b border-slate-800 bg-[#0E1623]">
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Attacks Repelled</div>
            <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
              {liveBlocked} / {totalWaves}
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Simulated ICO / SLA Loss</div>
            <div
              className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
                liveLoss === 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatCurrencyGbp(liveLoss)}
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Estimated Downtime</div>
            <div
              className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
                liveDowntime === 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {liveDowntime}h
            </div>
          </div>
        </div>

        {/* Main Stage: Topology + Live Attack Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          {/* Animated Topology Map */}
          <div className="lg:col-span-7 relative tactical-grid min-h-[340px] p-4 select-none">
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {edges.map(({ from, to }) => {
                const isTargeted =
                  currentWave && (from.id === currentWave.nodeId || to.id === currentWave.nodeId);
                return (
                  <g key={`${from.id}-${to.id}`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isTargeted ? '#F43F5E' : '#26354B'}
                      strokeWidth={isTargeted ? '0.75' : '0.45'}
                      vectorEffect="non-scaling-stroke"
                    />
                    {isTargeted && (
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke="#FB7185"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                        className="animate-signal-flow"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {scenario.nodes.map((node) => {
              const resolvedWave = resolvedWaves.find((w) => w.nodeId === node.id);
              const isUnderAttack = currentWave?.nodeId === node.id;

              let cardClasses = 'border-slate-700 bg-[#141F2E] text-slate-300';
              let statusLabel = node.vulnerability ? 'Awaiting probe' : 'Compliant';
              let statusColor = node.vulnerability ? 'text-slate-400' : 'text-emerald-400';

              if (isUnderAttack) {
                cardClasses =
                  'border-rose-400 bg-[#2A141C] ring-2 ring-rose-500/80 shadow-lg shadow-rose-950/60 scale-[1.04] z-20';
                statusLabel = 'UNDER ATTACK';
                statusColor = 'text-rose-300';
              } else if (resolvedWave) {
                if (resolvedWave.outcome === 'blocked') {
                  cardClasses = 'border-emerald-500/80 bg-[#112620] z-10';
                  statusLabel = 'BLOCKED · £0';
                  statusColor = 'text-emerald-300';
                } else if (resolvedWave.outcome === 'contained') {
                  cardClasses = 'border-amber-500/80 bg-[#241E14] z-10';
                  statusLabel = 'PARTIAL IMPACT';
                  statusColor = 'text-amber-300';
                } else {
                  cardClasses = 'border-rose-500/80 bg-[#29151B] z-10';
                  statusLabel = 'BREACHED';
                  statusColor = 'text-rose-300';
                }
              }

              return (
                <div
                  key={node.id}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-[176px] p-2.5 rounded-lg border transition-all duration-200 ${cardClasses}`}
                >
                  <div className="flex items-start gap-2">
                    <div className={`mt-0.5 shrink-0 ${statusColor}`}>
                      <NodeIcon kind={node.kind} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-100 leading-snug line-clamp-2">
                        {node.name}
                      </div>
                      <div className={`mt-1 font-mono text-[10px] font-bold ${statusColor}`}>
                        {statusLabel}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Live Wave Feed */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 bg-[#101824]">
            <div className="space-y-2.5 overflow-y-auto max-h-[300px]">
              <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Simulated Adversary Log
              </div>
              {simulation.waves.map((wave, idx) => {
                const isResolved = idx < resolvedCount;
                const isRunning = idx === activeWaveIdx && !isFinished;
                return (
                  <div
                    key={wave.nodeId}
                    className={`p-3 rounded-lg border text-xs transition-all ${
                      isRunning
                        ? 'border-rose-500/70 bg-rose-950/30'
                        : !isResolved
                        ? 'border-slate-800/80 bg-[#0B111A] opacity-50'
                        : wave.outcome === 'blocked'
                        ? 'border-emerald-700/60 bg-emerald-950/20'
                        : wave.outcome === 'contained'
                        ? 'border-amber-700/60 bg-amber-950/20'
                        : 'border-rose-700/60 bg-rose-950/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="flex items-center gap-1.5 text-slate-100">
                        {isResolved ? (
                          wave.outcome === 'blocked' ? (
                            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : wave.outcome === 'contained' ? (
                            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
                          )
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                        <span>
                          Wave {wave.waveNumber} · {wave.nodeName}
                        </span>
                      </span>
                      {isResolved && (
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            wave.estimatedLossGbp === 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {wave.estimatedLossGbp === 0
                            ? '£0 loss'
                            : `-${formatCurrencyGbp(wave.estimatedLossGbp)}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                      {isResolved
                        ? wave.narrative
                        : isRunning
                        ? `Executing ${wave.threatVector}...`
                        : `Queued: ${wave.threatVector}`}
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playPhaseAdvance();
                onProceedToDebrief();
              }}
              data-testid="proceed-to-debrief-btn"
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{isFinished ? 'View Examiner Band Report' : 'Skip & View Examiner Band Report'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
