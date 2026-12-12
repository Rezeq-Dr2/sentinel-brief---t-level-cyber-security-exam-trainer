import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  HardDrive,
  Layers,
  Network,
  Pause,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  BackupStrategy,
  DrSiteTier,
  evaluateBackupAndPower,
  evaluateOsiEncapsulation,
  evaluatePacketJourney,
  evaluateVirtualLab,
  PacketJourneyConfig,
  PacketProbeCommand,
  PowerProtection,
  runPacketProbe,
  TransportProtocol,
  VSwitchMode,
} from '../game/ca7SimEngine';
import { soundFx } from '../game/sound';

type SimLabId = 'packet-journey' | 'osi-crc' | 'backup-power' | 'vswitch-cluster';

interface Ca7SimLabViewProps {
  onExit: () => void;
}

const LAB_TABS: { id: SimLabId; title: string; spec: string }[] = [
  { id: 'packet-journey', title: '1. Packet Journey & Faults', spec: '7.3a / 7.3b' },
  { id: 'osi-crc', title: '2. OSI Encapsulation & CRC', spec: '7.3.7–7.3.9' },
  { id: 'backup-power', title: '3. Backup Chains & Power DR', spec: '7.2.2 / 7.6.2' },
  { id: 'vswitch-cluster', title: '4. vSwitch & Live Migration', spec: '7.4.1–7.4.4' },
];

const PACKET_COMMANDS: PacketProbeCommand[] = [
  'ipconfig /all',
  'ping 192.168.10.50',
  'ping 192.168.10.1',
  'ping 8.8.8.8',
  'nslookup portal.college.ac.uk',
  'curl https://portal.college.ac.uk',
];

export function Ca7SimLabView({ onExit }: Ca7SimLabViewProps) {
  const [activeLab, setActiveLab] = useState<SimLabId>('packet-journey');

  // Lab 1: Packet Journey state
  const [pktCfg, setPktCfg] = useState<PacketJourneyConfig>({
    dhcpEnabled: true,
    gatewayEnabled: true,
    dnsEnabled: true,
    firewallHttpsAllowed: true,
  });
  const [cliLog, setCliLog] = useState<{ cmd: string; ok: boolean; lines: string[] }[]>([
    {
      cmd: 'welcome',
      ok: true,
      lines: [
        'CA7 Interactive Packet Sandbox ready. Toggle any network service fault on the left, then run diagnostic commands.',
      ],
    },
  ]);

  // Lab 2: OSI & CRC state
  const [osiProtocol, setOsiProtocol] = useState<TransportProtocol>('TCP');
  const [bitFlip, setBitFlip] = useState<boolean>(false);
  const [osiStep, setOsiStep] = useState<number>(1);
  const [osiPlaying, setOsiPlaying] = useState<boolean>(true);

  useEffect(() => {
    if (activeLab !== 'osi-crc' || !osiPlaying) return;
    const timer = window.setInterval(() => {
      setOsiStep((prev) => (prev >= 5 ? 1 : prev + 1));
    }, 1150);
    return () => window.clearInterval(timer);
  }, [activeLab, osiPlaying]);

  // Lab 3: Backup & Power DR state
  const [backupStrategy, setBackupStrategy] = useState<BackupStrategy>('incremental');
  const [wedCorrupt, setWedCorrupt] = useState<boolean>(false);
  const [localSyncTrap, setLocalSyncTrap] = useState<boolean>(false);
  const [powerStack, setPowerStack] = useState<PowerProtection>('online_ups');
  const [outageMinutes, setOutageMinutes] = useState<number>(15);
  const [drSite, setDrSite] = useState<DrSiteTier>('warm');
  const [targetRto, setTargetRto] = useState<number>(240);
  const [targetRpo, setTargetRpo] = useState<number>(240);

  // Lab 4: Virtualisation state
  const [vSwitchMode, setVSwitchMode] = useState<VSwitchMode>('nat');
  const [sharedSan, setSharedSan] = useState<boolean>(true);
  const [hostAMaint, setHostAMaint] = useState<boolean>(false);
  const [noisyPct, setNoisyPct] = useState<number>(20);
  const [snapshotsOnly, setSnapshotsOnly] = useState<boolean>(false);
  const [datastoreWipe, setDatastoreWipe] = useState<boolean>(false);

  const pktRes = useMemo(() => evaluatePacketJourney(pktCfg), [pktCfg]);
  const osiRes = useMemo(
    () =>
      evaluateOsiEncapsulation({
        protocol: osiProtocol,
        bitFlipInjected: bitFlip,
        activeStep: osiStep,
      }),
    [osiProtocol, bitFlip, osiStep]
  );
  const backupRes = useMemo(
    () =>
      evaluateBackupAndPower({
        strategy: backupStrategy,
        wednesdayCorrupted: wedCorrupt,
        onlyLocalPartitionOrSync: localSyncTrap,
        powerStack,
        outageMinutes,
        drSite,
        targetRtoMinutes: targetRto,
        targetRpoMinutes: targetRpo,
      }),
    [backupStrategy, wedCorrupt, localSyncTrap, powerStack, outageMinutes, drSite, targetRto, targetRpo]
  );
  const virtRes = useMemo(
    () =>
      evaluateVirtualLab({
        vSwitchMode,
        sharedSanCluster: sharedSan,
        hostAMaintenance: hostAMaint,
        noisyNeighbourPct: noisyPct,
        localSnapshotsOnly: snapshotsOnly,
        datastoreRansomwareOrLoss: datastoreWipe,
      }),
    [vSwitchMode, sharedSan, hostAMaint, noisyPct, snapshotsOnly, datastoreWipe]
  );

  const handleRunProbe = (cmd: PacketProbeCommand) => {
    const res = runPacketProbe(cmd, pktCfg);
    if (res.ok) soundFx.playClick();
    else soundFx.playError();
    setCliLog((prev) => [...prev.slice(-6), { cmd, ok: res.ok, lines: res.output }]);
  };

  return (
    <div className="min-h-screen bg-[#0B111A] text-slate-100 flex flex-col" data-testid="ca7-sim-lab-view">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#0F1724] px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onExit();
              }}
              data-testid="exit-ca7-sim-lab-btn"
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-sky-400 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Year 1 Hub</span>
            </button>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
                Year 1 CA7 Interactive Simulations
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-50">
                Digital Environments Visual Lab Suite
              </h1>
            </div>
          </div>

          <a
            href="/ca7/index.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg border border-emerald-500/50 bg-emerald-950/30 hover:border-emerald-400 text-xs font-semibold text-emerald-300"
          >
            Open Full CA7 Workbook (/ca7/) ↗
          </a>
        </div>
      </header>

      {/* Lab Selector Tabs */}
      <div className="border-b border-slate-800 bg-[#0D1420] px-4 sm:px-8 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap gap-2" role="tablist" aria-label="CA7 Interactive Labs">
          {LAB_TABS.map((tab) => {
            const active = activeLab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ca7-sim-tab-${tab.id}`}
                onClick={() => {
                  soundFx.playClick();
                  setActiveLab(tab.id);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                  active
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-[#121B28] text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                <span>{tab.title}</span>
                <span className={`font-mono text-[10px] ${active ? 'text-slate-900' : 'text-slate-500'}`}>
                  {tab.spec}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Canvas */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* ============================================================ */}
        {/* LAB 1: PACKET JOURNEY & FAULT SIMULATOR                      */}
        {/* ============================================================ */}
        {activeLab === 'packet-journey' && (
          <div className="space-y-5">
            {/* Animated SVG Topology */}
            <section className="p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                    <Network className="w-4 h-4 text-sky-400" />
                    <span>Live DORA → ARP → NAT → DNS → HTTPS Flow</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Inject a fault below to see which layer breaks and verify with live CLI commands.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-semibold ${
                    pktRes.httpsReachable
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {pktRes.httpsReachable ? 'PATH HEALTHY (TLS 1.3 OK)' : `FAULT: ${pktRes.failingStage.toUpperCase()}`}
                </span>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="min-w-[680px] grid grid-cols-5 gap-3 items-center relative">
                  {pktRes.hops.map((hop, idx) => (
                    <div key={hop.id} className="relative flex flex-col items-center">
                      {idx < pktRes.hops.length - 1 && (
                        <svg
                          viewBox="0 0 100 16"
                          className="hidden sm:block absolute top-7 left-[62%] w-[76%] h-4 pointer-events-none"
                          aria-hidden="true"
                        >
                          <line
                            x1="0"
                            y1="8"
                            x2="100"
                            y2="8"
                            stroke={pktRes.hops[idx + 1].reachable && hop.reachable ? '#34d399' : '#f43f5e'}
                            strokeWidth="2.5"
                            className={pktRes.hops[idx + 1].reachable && hop.reachable ? 'animate-signal-flow' : ''}
                          />
                        </svg>
                      )}
                      <div
                        className={`w-full p-3 rounded-xl border text-center space-y-1 z-10 ${
                          hop.reachable
                            ? 'bg-[#0E1B2A] border-emerald-500/45'
                            : 'bg-rose-950/30 border-rose-500/60'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-100">{hop.label}</div>
                        <div
                          className={`text-[11px] font-mono ${
                            hop.reachable ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {hop.note}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className={`p-3 rounded-xl border text-xs leading-relaxed ${
                  pktRes.failingStage === 'none'
                    ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                    : 'bg-amber-950/30 border-amber-600/50 text-amber-100'
                }`}
              >
                <strong>Exam Diagnosis:</strong> {pktRes.diagnosisSummary}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Fault Injection Controls + Presets */}
              <section className="lg:col-span-5 p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Service Toggles &amp; Exam Ticket Presets
                </h3>

                <div className="space-y-2.5 text-xs">
                  {(
                    [
                      { key: 'dhcpEnabled', label: 'DHCP Server (192.168.10.2)', sub: 'Disable to trigger 169.254.x.x APIPA' },
                      { key: 'gatewayEnabled', label: 'Default Gateway Router (.10.1)', sub: 'Disable for local-works / WAN-fails test' },
                      { key: 'dnsEnabled', label: 'DNS Resolver (.10.5 UDP/53)', sub: 'Disable for ping-IP-works / name-fails' },
                      { key: 'firewallHttpsAllowed', label: 'Firewall Permit TCP/443', sub: 'Disable to simulate HTTPS port block' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B111A] border border-slate-800 cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">{item.label}</div>
                        <div className="text-[11px] text-slate-400">{item.sub}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={pktCfg[item.key]}
                        onChange={(e) => {
                          soundFx.playClick();
                          setPktCfg((prev) => ({ ...prev, [item.key]: e.target.checked }));
                        }}
                        className="w-4 h-4 accent-emerald-500 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Load CA7 Helpdesk Ticket Scenarios
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPktCfg({ dhcpEnabled: false, gatewayEnabled: true, dnsEnabled: true, firewallHttpsAllowed: true })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-amber-400 text-xs cursor-pointer"
                    >
                      Ticket PC-14 (APIPA)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPktCfg({ dhcpEnabled: true, gatewayEnabled: false, dnsEnabled: true, firewallHttpsAllowed: true })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-amber-400 text-xs cursor-pointer"
                    >
                      Ticket DESK-04 (Gateway)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPktCfg({ dhcpEnabled: true, gatewayEnabled: true, dnsEnabled: false, firewallHttpsAllowed: true })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#141E2E] hover:border-amber-400 text-xs cursor-pointer"
                    >
                      Ticket PC-09 (DNS)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPktCfg({ dhcpEnabled: true, gatewayEnabled: true, dnsEnabled: true, firewallHttpsAllowed: true })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-700 bg-emerald-950/30 hover:border-emerald-400 text-emerald-200 text-xs cursor-pointer inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore Healthy</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Interactive CLI Diagnostics Console */}
              <section className="lg:col-span-7 p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-3 flex flex-col">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                    <span>Workstation Diagnostic Console (PC-04)</span>
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">IP: {pktRes.assignedIp}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PACKET_COMMANDS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => handleRunProbe(cmd)}
                      className="px-2.5 py-1.5 rounded-md bg-[#0B111A] border border-slate-700 hover:border-sky-400 font-mono text-[11px] text-sky-200 cursor-pointer"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>

                <div className="flex-1 min-h-[220px] max-h-[290px] overflow-y-auto rounded-xl bg-[#060A10] border border-slate-800 p-3.5 font-mono text-xs space-y-3">
                  {cliLog.map((entry, i) => (
                    <div key={`${entry.cmd}-${i}`} className="space-y-1">
                      <div className="text-amber-300">C:\&gt; {entry.cmd}</div>
                      {entry.lines.map((line, lIdx) => (
                        <div
                          key={lIdx}
                          className={entry.ok ? 'text-emerald-300/90' : 'text-rose-300'}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* LAB 2: OSI ENCAPSULATION & CRC FRAME DROP ANIMATOR           */}
        {/* ============================================================ */}
        {activeLab === 'osi-crc' && (
          <div className="space-y-5">
            <section className="p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-sky-400" />
                    <span>OSI Encapsulation &amp; Layer 2 CRC vs Layer 4 Recovery</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Watch PDUs wrap header/trailer data from Layer 7 down to bits, then inject wire interference.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOsiProtocol((p) => (p === 'TCP' ? 'UDP' : 'TCP'))}
                    className="px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-950/35 text-xs font-mono font-semibold text-sky-200 cursor-pointer"
                  >
                    Transport: {osiProtocol} ({osiProtocol === 'TCP' ? 'HTTPS :443' : 'DNS :53'})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setBitFlip((b) => !b);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                      bitFlip
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : 'bg-[#0B111A] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{bitFlip ? 'Bit Error INJECTED' : 'Inject EM Bit Flip'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOsiPlaying((p) => !p)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {osiPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{osiPlaying ? 'Pause Trace' : 'Animate Trace'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {osiRes.layers.map((layer, idx) => {
                  const active = idx + 1 === osiStep;
                  return (
                    <button
                      key={layer.osiLayer}
                      type="button"
                      onClick={() => {
                        setOsiPlaying(false);
                        setOsiStep(idx + 1);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex flex-wrap items-center justify-between gap-3 cursor-pointer ${
                        layer.status === 'corrupted'
                          ? 'bg-rose-950/30 border-rose-500/70'
                          : layer.status === 'retransmitting'
                            ? 'bg-amber-950/30 border-amber-500/70'
                            : active
                              ? 'bg-[#152438] border-sky-400 ring-1 ring-sky-400/40'
                              : 'bg-[#0B111A] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-lg bg-[#141E2E] border border-slate-700 font-mono text-xs font-bold flex items-center justify-center text-sky-300">
                          L{layer.osiLayer}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-100">
                            {layer.name} ·{' '}
                            <span className="font-mono text-amber-300">PDU: {layer.pdu}</span>
                          </div>
                          <div className="font-mono text-xs text-slate-300 mt-0.5">
                            {layer.headerAdded}
                          </div>
                        </div>
                      </div>

                      <div className="text-right text-[11px] font-mono">
                        <div className="text-slate-400">TCP/IP: {layer.tcpIpLayer}</div>
                        {layer.status === 'corrupted' && (
                          <div className="text-rose-300 font-semibold">CRC MISMATCH → DROPPED</div>
                        )}
                        {layer.status === 'retransmitting' && (
                          <div className="text-amber-300 font-semibold">TCP TIMEOUT → RETRANSMIT</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-[#0B111A] border border-slate-800">
                  Expected FCS/CRC: <strong className="text-emerald-300">{osiRes.expectedCrc}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#0B111A] border border-slate-800">
                  Switch Received FCS:{' '}
                  <strong className={bitFlip ? 'text-rose-300' : 'text-emerald-300'}>
                    {osiRes.receivedCrc}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-[#0B111A] border border-slate-800">
                  Outcome:{' '}
                  <strong
                    className={
                      osiRes.finalDeliveryStatus === 'lost_in_transit'
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }
                  >
                    {osiRes.finalDeliveryStatus.replace(/_/g, ' ').toUpperCase()}
                  </strong>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-700/50 text-xs text-sky-100">
                <strong>CA7 Exam Rule:</strong> {osiRes.examTakeaway}
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* LAB 3: BACKUP CHAIN & BLACKOUT RESILIENCE                    */}
        {/* ============================================================ */}
        {activeLab === 'backup-power' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Backup Restore Chain */}
            <section className="p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-400" />
                <span>Backup Chain &amp; Friday Ransomware Restore</span>
              </h2>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'full_only', label: 'Daily Full' },
                    { id: 'incremental', label: 'Sun Full + Mon–Thu Incremental' },
                    { id: 'differential', label: 'Sun Full + Mon–Thu Differential' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setBackupStrategy(s.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      backupStrategy === s.id
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#0B111A] text-slate-300 border-slate-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Corrupt Wednesday Media</span>
                  <input
                    type="checkbox"
                    checked={wedCorrupt}
                    onChange={(e) => setWedCorrupt(e.target.checked)}
                    className="accent-rose-500"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Use Local D: / Cloud Sync Only</span>
                  <input
                    type="checkbox"
                    checked={localSyncTrap}
                    onChange={(e) => setLocalSyncTrap(e.target.checked)}
                    className="accent-rose-500"
                  />
                </label>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {backupRes.days.map((d) => (
                  <div
                    key={d.day}
                    className={`p-2.5 rounded-xl border text-center space-y-1 ${
                      d.corrupted
                        ? 'bg-rose-950/40 border-rose-500 text-rose-200'
                        : d.usedInRestore
                          ? 'bg-emerald-950/35 border-emerald-500 text-emerald-200'
                          : 'bg-[#0B111A] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="font-mono text-xs font-bold">{d.day}</div>
                    <div className="text-[10px]">{d.kind}</div>
                    <div className="font-mono text-[11px]">{d.sizeGb} GB</div>
                    <div className="text-[10px] font-semibold">
                      {d.corrupted ? 'CORRUPT' : d.usedInRestore ? 'USED' : 'Skipped'}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-[#0B111A] border border-slate-800">
                  Recovered State:{' '}
                  <strong
                    className={
                      backupRes.restorableUpTo === 'Thursday' ? 'text-emerald-300' : 'text-rose-300'
                    }
                  >
                    {backupRes.restorableUpTo}
                  </strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0B111A] border border-slate-800">
                  Sets Mounted: <strong className="text-sky-300">{backupRes.setsNeeded}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0B111A] border border-slate-800">
                  Weekly Total: <strong className="text-amber-300">{backupRes.weeklyStorageGb} GB</strong>
                </div>
              </div>
            </section>

            {/* Power & DR Site SLA */}
            <section className="p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>Blackout Protection &amp; DR Site RTO/RPO Check</span>
              </h2>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block mb-1.5">Power Architecture</span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'surge_strip', label: '£40 Surge Strip' },
                        { id: 'online_ups', label: 'Online UPS (20m Battery)' },
                        { id: 'ups_plus_generator', label: 'UPS + Standby Generator' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPowerStack(p.id)}
                        className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                          powerStack === p.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0B111A] text-slate-300 border-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="outage-mins" className="text-slate-400 font-semibold block mb-1">
                    Grid Blackout Duration: <strong className="text-slate-100">{outageMinutes} mins</strong>
                  </label>
                  <input
                    id="outage-mins"
                    type="range"
                    min={5}
                    max={480}
                    step={5}
                    value={outageMinutes}
                    onChange={(e) => setOutageMinutes(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['cold', 'warm', 'hot'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setDrSite(tier)}
                      className={`p-2 rounded-lg border uppercase font-mono font-bold cursor-pointer ${
                        drSite === tier
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-[#0B111A] text-slate-300 border-slate-700'
                      }`}
                    >
                      {tier} site
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-slate-400">Board RTO Limit (mins)</span>
                    <select
                      value={targetRto}
                      onChange={(e) => setTargetRto(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg bg-[#0B111A] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                    >
                      <option value={30}>30 mins (Trading Desk)</option>
                      <option value={240}>4 hours (Clinic / Firm)</option>
                      <option value={4320}>72 hours (Low Criticality)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-slate-400">Board RPO Limit (mins)</span>
                    <select
                      value={targetRpo}
                      onChange={(e) => setTargetRpo(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg bg-[#0B111A] border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
                    >
                      <option value={15}>15 mins max data loss</option>
                      <option value={240}>4 hours max data loss</option>
                      <option value={1440}>24 hours max data loss</option>
                    </select>
                  </label>
                </div>
              </div>

              <div
                className={`p-3 rounded-xl border text-xs ${
                  backupRes.serversStayedOnline
                    ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-600/50 text-rose-200'
                }`}
              >
                <strong>Power Outcome:</strong> {backupRes.powerOutcome}
              </div>

              <div
                className={`p-3 rounded-xl border text-xs font-mono ${
                  backupRes.drSlaMet
                    ? 'bg-emerald-950/25 border-emerald-700/50 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-600/50 text-rose-200'
                }`}
              >
                DR Site ({drSite.toUpperCase()}): Achieves RTO {backupRes.drAchievedRtoMins}m / RPO{' '}
                {backupRes.drAchievedRpoMins}m →{' '}
                <strong>{backupRes.drSlaMet ? 'MEETS BOARD SLA' : 'BREACHES SLA'}</strong>
              </div>
            </section>

            <div className="lg:col-span-2 p-3.5 rounded-xl bg-amber-950/25 border border-amber-600/40 text-xs text-amber-100">
              <strong>Key CA7 Takeaway:</strong> {backupRes.examTakeaway}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* LAB 4: HYPERVISOR vSWITCH, LIVE MIGRATION & SNAPSHOT TRAP    */}
        {/* ============================================================ */}
        {activeLab === 'vswitch-cluster' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-5 p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4 text-xs">
                <h2 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                  <Server className="w-4 h-4 text-sky-400" />
                  <span>Virtualisation Architecture Controls</span>
                </h2>

                <div className="space-y-1.5">
                  <span className="font-semibold text-slate-300">Virtual Switch Mode</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['bridged', 'nat', 'host_only'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setVSwitchMode(m)}
                        className={`py-2 px-2 rounded-lg border font-mono font-semibold uppercase cursor-pointer ${
                          vSwitchMode === m
                            ? 'bg-sky-500 text-slate-950 border-sky-400'
                            : 'bg-[#0B111A] text-slate-300 border-slate-700'
                        }`}
                      >
                        {m.replace('_', '-')}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Multi-Host Cluster + Shared SAN Storage</span>
                  <input
                    type="checkbox"
                    checked={sharedSan}
                    onChange={(e) => setSharedSan(e.target.checked)}
                    className="accent-emerald-500"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Take Physical Host A Offline (Maintenance)</span>
                  <input
                    type="checkbox"
                    checked={hostAMaint}
                    onChange={(e) => setHostAMaint(e.target.checked)}
                    className="accent-amber-500"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Use Local Snapshots as Only Backup</span>
                  <input
                    type="checkbox"
                    checked={snapshotsOnly}
                    onChange={(e) => setSnapshotsOnly(e.target.checked)}
                    className="accent-rose-500"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B111A] border border-slate-800 cursor-pointer">
                  <span>Simulate Host Datastore Failure / Ransomware</span>
                  <input
                    type="checkbox"
                    checked={datastoreWipe}
                    onChange={(e) => setDatastoreWipe(e.target.checked)}
                    className="accent-rose-500"
                  />
                </label>

                <div>
                  <label htmlFor="noisy-cpu" className="text-slate-300 font-semibold block mb-1">
                    Noisy Neighbour VM CPU Load: <strong className="font-mono">{noisyPct}%</strong>
                  </label>
                  <input
                    id="noisy-cpu"
                    type="range"
                    min={5}
                    max={95}
                    step={5}
                    value={noisyPct}
                    onChange={(e) => setNoisyPct(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </section>

              <section className="lg:col-span-7 p-5 rounded-2xl bg-[#101826] border border-slate-800 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>Live Reachability, Migration &amp; Resilience State</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-center">
                  {(
                    [
                      { label: 'Sibling VMs', ok: virtRes.canReachSiblingVm },
                      { label: 'Host OS', ok: virtRes.canReachHostOs },
                      { label: 'Campus LAN', ok: virtRes.canReachPhysicalLanPeers },
                      { label: 'Internet WAN', ok: virtRes.canReachInternet },
                    ] as const
                  ).map((cell) => (
                    <div
                      key={cell.label}
                      className={`p-3 rounded-xl border ${
                        cell.ok
                          ? 'bg-emerald-950/25 border-emerald-600/50 text-emerald-200'
                          : 'bg-[#0B111A] border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="font-bold">{cell.label}</div>
                      <div className="font-mono text-[11px] mt-1">
                        {cell.ok ? 'REACHABLE' : 'ISOLATED'}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div
                    className={`p-3 rounded-xl border ${
                      virtRes.vmUptimeOutcome === 'all_vms_offline_spof'
                        ? 'bg-rose-950/30 border-rose-500 text-rose-200'
                        : 'bg-[#0B111A] border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400">Host Maintenance Result</div>
                    <div className="font-mono font-bold mt-1">
                      {virtRes.vmUptimeOutcome === 'live_migrated_zero_downtime'
                        ? 'LIVE MIGRATED -> HOST B (0s Downtime)'
                        : virtRes.vmUptimeOutcome === 'all_vms_offline_spof'
                          ? 'ALL VMs OFFLINE (SPOF!)'
                          : 'Running on Host A'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border bg-[#0B111A] border-slate-800 text-slate-200">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5 text-sky-400" />
                      <span>App Response Latency</span>
                    </div>
                    <div
                      className={`font-mono font-bold mt-1 ${
                        virtRes.effectiveVmLatencyMs > 30 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {virtRes.effectiveVmLatencyMs} ms{' '}
                      {virtRes.effectiveVmLatencyMs > 30 ? '(Noisy Neighbour Contention)' : '(Normal)'}
                    </div>
                  </div>

                  <div
                    className={`p-3 rounded-xl border ${
                      virtRes.dataSurvivesIncident
                        ? 'bg-emerald-950/25 border-emerald-600/50 text-emerald-200'
                        : 'bg-rose-950/30 border-rose-500 text-rose-200'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400">VM Data Recovery</div>
                    <div className="font-mono font-bold mt-1 inline-flex items-center gap-1">
                      {virtRes.dataSurvivesIncident ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>RECOVERABLE (3-2-1)</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>TOTAL DATA LOSS</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                    virtRes.dataSurvivesIncident &&
                    virtRes.vmUptimeOutcome !== 'all_vms_offline_spof'
                      ? 'bg-sky-950/30 border-sky-700/50 text-sky-100'
                      : 'bg-rose-950/30 border-rose-600/50 text-rose-100'
                  }`}
                >
                  {virtRes.dataSurvivesIncident && virtRes.vmUptimeOutcome !== 'all_vms_offline_spof' ? (
                    <CheckCircle2 className="w-4 h-4 inline mr-1.5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 inline mr-1.5 text-rose-400" />
                  )}
                  <strong>Exam Takeaway:</strong> {virtRes.examTakeaway}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
