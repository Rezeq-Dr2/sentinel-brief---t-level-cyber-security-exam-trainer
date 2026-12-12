/**
 * Deterministic Simulation & Animation Engine for Year 1 CA7 Interactive Visual Labs.
 *
 * Models four Content Area 7 subsystems with live fault injection & diagnostic verification:
 *   1. Packet Journey & Fault Simulator (DORA -> ARP -> DNS -> NAT -> HTTPS, Spec 7.3a/7.3b)
 *   2. OSI / TCP-IP Encapsulation & CRC Frame-Drop vs TCP Recovery (Spec 7.3.7-7.3.9)
 *   3. Backup Chain & Blackout Resilience Simulator (Full/Inc/Diff + UPS/Generator/DR, Spec 7.2.2/7.6.2)
 *   4. Hypervisor vSwitch, Live Migration & Snapshot Trap Simulator (Spec 7.4.1-7.4.4)
 */

// ============================================================================
// 1. PACKET JOURNEY & FAULT SIMULATOR (Spec 7.3a / 7.3b)
// ============================================================================

export type PacketProbeCommand =
  | 'ipconfig /all'
  | 'ping 192.168.10.50'
  | 'ping 192.168.10.1'
  | 'ping 8.8.8.8'
  | 'nslookup portal.college.ac.uk'
  | 'curl https://portal.college.ac.uk';

export interface PacketJourneyConfig {
  dhcpEnabled: boolean;
  gatewayEnabled: boolean;
  dnsEnabled: boolean;
  firewallHttpsAllowed: boolean;
}

export interface PacketHopStatus {
  id: 'pc' | 'switch' | 'router' | 'dns' | 'web';
  label: string;
  reachable: boolean;
  note: string;
}

export interface PacketJourneyResult {
  assignedIp: string;
  subnetMask: string;
  defaultGateway: string;
  dnsServer: string;
  isApipa: boolean;
  localPrinterReachable: boolean;
  wanIpReachable: boolean;
  httpsReachable: boolean;
  failingStage: 'none' | 'dhcp' | 'gateway' | 'dns' | 'firewall';
  diagnosisSummary: string;
  hops: PacketHopStatus[];
}

export function evaluatePacketJourney(config: PacketJourneyConfig): PacketJourneyResult {
  const isApipa = !config.dhcpEnabled;
  const assignedIp = isApipa ? '169.254.18.47' : '192.168.10.42';
  const subnetMask = '255.255.0.0';
  const resolvedMask = isApipa ? subnetMask : '255.255.255.0';
  const defaultGateway = isApipa ? 'None (APIPA Fallback)' : '192.168.10.1';
  const dnsServer = isApipa ? 'None' : '192.168.10.5';

  // Local same-subnet communication works at Layer 2 only if PC has matching 192.168.10.x IP
  const localPrinterReachable = !isApipa;
  const wanIpReachable = !isApipa && config.gatewayEnabled;
  const dnsWorks = wanIpReachable && config.dnsEnabled;
  const httpsReachable = dnsWorks && config.firewallHttpsAllowed;

  let failingStage: PacketJourneyResult['failingStage'] = 'none';
  let diagnosisSummary =
    'Healthy end-to-end flow: DHCP DORA leased 192.168.10.42, ARP resolved printer & gateway, NAT translated LAN->WAN, DNS resolved portal.college.ac.uk, and TLS/443 connected.';

  if (isApipa) {
    failingStage = 'dhcp';
    diagnosisSummary =
      'DHCP Failure (Ticket PC-14 pattern): DORA Discover timed out, so OS fell back to 169.254.x.x APIPA. Local 192.168.10.x resources and WAN are unreachable.';
  } else if (!config.gatewayEnabled) {
    failingStage = 'gateway';
    diagnosisSummary =
      'Default Gateway Down (Ticket DESK-04 pattern): Same-subnet printer (192.168.10.50) works at Layer 2 via ARP/MAC, but off-subnet & WAN traffic cannot leave the LAN.';
  } else if (!config.dnsEnabled) {
    failingStage = 'dns';
    diagnosisSummary =
      'Layer 7 DNS Outage (Ticket PC-09 pattern): Layers 1-3 work (ping 8.8.8.8 succeeds cleanly), yet hostnames fail to resolve to an IP address.';
  } else if (!config.firewallHttpsAllowed) {
    failingStage = 'firewall';
    diagnosisSummary =
      'Firewall Port Block: Routing and DNS resolve normally, but TCP port 443 (HTTPS) is dropped by the perimeter ACL.';
  }

  const hops: PacketHopStatus[] = [
    {
      id: 'pc',
      label: `PC-04 (${assignedIp})`,
      reachable: true,
      note: isApipa ? 'APIPA fallback active' : 'DHCP lease active',
    },
    {
      id: 'switch',
      label: 'L2 Switch + Printer (.10.50)',
      reachable: localPrinterReachable,
      note: localPrinterReachable ? 'Same-subnet MAC frames OK' : 'Subnet mismatch (APIPA)',
    },
    {
      id: 'router',
      label: 'Edge Router / NAT (.10.1)',
      reachable: wanIpReachable,
      note: wanIpReachable ? 'NAT LAN->WAN active' : isApipa ? 'No gateway' : 'Gateway unreachable',
    },
    {
      id: 'dns',
      label: 'DNS Server (.10.5 / Port 53)',
      reachable: dnsWorks,
      note: dnsWorks ? 'portal.college.ac.uk -> 203.0.113.40' : 'DNS lookup timed out',
    },
    {
      id: 'web',
      label: 'Web Server (HTTPS :443)',
      reachable: httpsReachable,
      note: httpsReachable
        ? 'TLS 1.3 handshake OK'
        : dnsWorks
          ? 'Dropped on TCP/443 ACL'
          : 'Blocked upstream',
    },
  ];

  return {
    assignedIp,
    subnetMask: resolvedMask,
    defaultGateway,
    dnsServer,
    isApipa,
    localPrinterReachable,
    wanIpReachable,
    httpsReachable,
    failingStage,
    diagnosisSummary,
    hops,
  };
}

export function runPacketProbe(
  cmd: PacketProbeCommand,
  config: PacketJourneyConfig
): { ok: boolean; output: string[] } {
  const state = evaluatePacketJourney(config);

  switch (cmd) {
    case 'ipconfig /all':
      return {
        ok: !state.isApipa,
        output: [
          'Ethernet adapter Campus-LAN:',
          `   DHCP Enabled. . . . . . . . . . . : ${config.dhcpEnabled ? 'Yes' : 'Yes (No DHCP server reply)'}`,
          `   IPv4 Address. . . . . . . . . . . : ${state.assignedIp} ${state.isApipa ? '(APIPA Fallback!)' : '(Preferred)'}`,
          `   Subnet Mask . . . . . . . . . . . : ${state.subnetMask}`,
          `   Default Gateway . . . . . . . . . : ${state.defaultGateway}`,
          `   DNS Servers . . . . . . . . . . . : ${state.dnsServer}`,
        ],
      };
    case 'ping 192.168.10.50':
      return state.localPrinterReachable
        ? {
            ok: true,
            output: [
              'Pinging 192.168.10.50 (LAN Printer) with 32 bytes of data:',
              'Reply from 192.168.10.50: bytes=32 time<1ms TTL=64',
              'Layer 2 ARP + Switch MAC forwarding succeeded.',
            ],
          }
        : {
            ok: false,
            output: [
              'Pinging 192.168.10.50 with 32 bytes of data:',
              'PING: transmit failed. General failure (169.254.x.x APIPA has no route to 192.168.10.x).',
            ],
          };
    case 'ping 192.168.10.1':
      return state.wanIpReachable
        ? {
            ok: true,
            output: [
              'Pinging 192.168.10.1 (Default Gateway) with 32 bytes of data:',
              'Reply from 192.168.10.1: bytes=32 time=1ms TTL=64',
            ],
          }
        : {
            ok: false,
            output: [
              'Pinging 192.168.10.1 with 32 bytes of data:',
              state.isApipa
                ? 'Request timed out (host stuck on 169.254.x.x APIPA).'
                : 'Request timed out. Default Gateway is offline/misconfigured.',
            ],
          };
    case 'ping 8.8.8.8':
      return state.wanIpReachable
        ? {
            ok: true,
            output: [
              'Pinging 8.8.8.8 with 32 bytes of data:',
              'Reply from 8.8.8.8: bytes=32 time=14ms TTL=56',
              'Layers 1 to 3 (cabling, IP lease, gateway NAT routing) are healthy.',
            ],
          }
        : {
            ok: false,
            output: [
              'Pinging 8.8.8.8 with 32 bytes of data:',
              'Destination host unreachable — cannot route past LAN without valid DHCP IP + Gateway.',
            ],
          };
    case 'nslookup portal.college.ac.uk':
      if (!state.wanIpReachable) {
        return {
          ok: false,
          output: ['DNS request timed out: no Layer 3 path to reach the DNS resolver.'],
        };
      }
      return config.dnsEnabled
        ? {
            ok: true,
            output: [
              'Server:  dns.college.local (192.168.10.5)',
              'Name:    portal.college.ac.uk',
              'Address: 203.0.113.40',
            ],
          }
        : {
            ok: false,
            output: [
              'DNS request timed out (2 seconds) against 192.168.10.5 (UDP/TCP 53 unreachable).',
              'Raw IP pings work, confirming Layer 7 DNS name resolution is broken.',
            ],
          };
    case 'curl https://portal.college.ac.uk':
      if (state.httpsReachable) {
        return {
          ok: true,
          output: [
            '* Resolved portal.college.ac.uk -> 203.0.113.40',
            '* Connected to 203.0.113.40 port 443 (TLS 1.3)',
            '< HTTP/2 200 OK — College Portal loaded cleanly.',
          ],
        };
      }
      return {
        ok: false,
        output: [
          state.isApipa
            ? 'curl: (6) Could not connect — APIPA IP active.'
            : !state.wanIpReachable
              ? 'curl: (7) No route to host — Gateway offline.'
              : !config.dnsEnabled
                ? 'curl: (6) Could not resolve host: portal.college.ac.uk'
                : 'curl: (28) Connection timed out on TCP port 443 — blocked by firewall ACL.',
        ],
      };
  }
}

// ============================================================================
// 2. OSI ENCAPSULATION & CRC FRAME-DROP SIMULATOR (Spec 7.3.7 - 7.3.9)
// ============================================================================

export type TransportProtocol = 'TCP' | 'UDP';

export interface OsiSimulationConfig {
  protocol: TransportProtocol;
  bitFlipInjected: boolean;
  activeStep: number; // 1..6
}

export interface OsiLayerPacketView {
  osiLayer: number;
  name: string;
  pdu: string;
  headerAdded: string;
  tcpIpLayer: string;
  status: 'ok' | 'corrupted' | 'retransmitting';
}

export interface OsiSimulationResult {
  frameDroppedBySwitch: boolean;
  retransmissionTriggered: boolean;
  finalDeliveryStatus: 'delivered' | 'retransmitted_then_delivered' | 'lost_in_transit';
  expectedCrc: string;
  receivedCrc: string;
  layers: OsiLayerPacketView[];
  examTakeaway: string;
}

export function evaluateOsiEncapsulation(config: OsiSimulationConfig): OsiSimulationResult {
  const isTcp = config.protocol === 'TCP';
  const expectedCrc = '0x9F2A11C4';
  const receivedCrc = config.bitFlipInjected ? '0x9F2A88E1' : expectedCrc;
  const frameDroppedBySwitch = config.bitFlipInjected;
  const retransmissionTriggered = frameDroppedBySwitch && isTcp;

  const finalDeliveryStatus: OsiSimulationResult['finalDeliveryStatus'] = !frameDroppedBySwitch
    ? 'delivered'
    : isTcp
      ? 'retransmitted_then_delivered'
      : 'lost_in_transit';

  const layers: OsiLayerPacketView[] = [
    {
      osiLayer: 7,
      name: 'Application (+ L6 Pres / L5 Sess)',
      pdu: 'Data',
      headerAdded: isTcp ? 'HTTPS GET /grades (TLS 1.3)' : 'DNS Query portal.college.ac.uk',
      tcpIpLayer: 'Application',
      status: 'ok',
    },
    {
      osiLayer: 4,
      name: 'Transport',
      pdu: isTcp ? 'Segment' : 'Datagram',
      headerAdded: isTcp ? 'TCP Src:51422 Dst:443 Seq:101' : 'UDP Src:52010 Dst:53 (No Seq#)',
      tcpIpLayer: 'Transport',
      status: retransmissionTriggered ? 'retransmitting' : 'ok',
    },
    {
      osiLayer: 3,
      name: 'Network',
      pdu: 'Packet',
      headerAdded: 'IPv4 Src:192.168.10.42 -> Dst:203.0.113.40',
      tcpIpLayer: 'Internet',
      status: 'ok',
    },
    {
      osiLayer: 2,
      name: 'Data Link',
      pdu: 'Frame',
      headerAdded: `MAC + FCS/CRC Trailer (${receivedCrc})`,
      tcpIpLayer: 'Network Interface',
      status: frameDroppedBySwitch ? 'corrupted' : 'ok',
    },
    {
      osiLayer: 1,
      name: 'Physical',
      pdu: 'Bits',
      headerAdded: frameDroppedBySwitch
        ? 'EM noise flipped bit #412 on UTP wire'
        : 'Clean electrical/optical pulses on Cat6A',
      tcpIpLayer: 'Network Interface',
      status: frameDroppedBySwitch ? 'corrupted' : 'ok',
    },
  ];

  const examTakeaway = !frameDroppedBySwitch
    ? `CRC matched (${expectedCrc}). Receiving switch forwarded the frame up cleanly to ${config.protocol} / Application.`
    : isTcp
      ? `CRC mismatch (${receivedCrc} != ${expectedCrc}): Layer 2 switch DROPPED the bad frame (it never repairs bits like ECC RAM). Layer 4 TCP noticed missing Seq:101 ACK and retransmitted.`
      : `CRC mismatch (${receivedCrc} != ${expectedCrc}): Layer 2 switch DROPPED the corrupted frame. Because UDP has no sequence numbers or retransmission, the DNS query must be retried by the client app.`;

  return {
    frameDroppedBySwitch,
    retransmissionTriggered,
    finalDeliveryStatus,
    expectedCrc,
    receivedCrc,
    layers,
    examTakeaway,
  };
}

// ============================================================================
// 3. BACKUP CHAIN & BLACKOUT DR SIMULATOR (Spec 7.2.2 & 7.6.2)
// ============================================================================

export type BackupStrategy = 'full_only' | 'incremental' | 'differential';
export type PowerProtection = 'surge_strip' | 'online_ups' | 'ups_plus_generator';
export type DrSiteTier = 'cold' | 'warm' | 'hot';

export interface BackupPowerConfig {
  strategy: BackupStrategy;
  wednesdayCorrupted: boolean;
  onlyLocalPartitionOrSync: boolean;
  powerStack: PowerProtection;
  outageMinutes: number; // e.g., 15 vs 240
  drSite: DrSiteTier;
  targetRtoMinutes: number;
  targetRpoMinutes: number;
}

export interface BackupDayNode {
  day: 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu';
  kind: 'Full' | 'Incremental' | 'Differential';
  sizeGb: number;
  corrupted: boolean;
  usedInRestore: boolean;
}

export interface BackupPowerResult {
  days: BackupDayNode[];
  restorableUpTo: 'Thursday' | 'Tuesday' | 'None';
  setsNeeded: number;
  estimatedRestoreMinutes: number;
  weeklyStorageGb: number;
  serversStayedOnline: boolean;
  powerOutcome: string;
  drAchievedRtoMins: number;
  drAchievedRpoMins: number;
  drSlaMet: boolean;
  examTakeaway: string;
}

export function evaluateBackupAndPower(config: BackupPowerConfig): BackupPowerResult {
  const days: BackupDayNode[] = [
    { day: 'Sun', kind: 'Full', sizeGb: 500, corrupted: false, usedInRestore: !config.onlyLocalPartitionOrSync },
    {
      day: 'Mon',
      kind: config.strategy === 'full_only' ? 'Full' : config.strategy === 'incremental' ? 'Incremental' : 'Differential',
      sizeGb: config.strategy === 'full_only' ? 500 : 25,
      corrupted: false,
      usedInRestore: false,
    },
    {
      day: 'Tue',
      kind: config.strategy === 'full_only' ? 'Full' : config.strategy === 'incremental' ? 'Incremental' : 'Differential',
      sizeGb: config.strategy === 'full_only' ? 500 : config.strategy === 'incremental' ? 30 : 55,
      corrupted: false,
      usedInRestore: false,
    },
    {
      day: 'Wed',
      kind: config.strategy === 'full_only' ? 'Full' : config.strategy === 'incremental' ? 'Incremental' : 'Differential',
      sizeGb: config.strategy === 'full_only' ? 500 : config.strategy === 'incremental' ? 20 : 75,
      corrupted: config.wednesdayCorrupted,
      usedInRestore: false,
    },
    {
      day: 'Thu',
      kind: config.strategy === 'full_only' ? 'Full' : config.strategy === 'incremental' ? 'Incremental' : 'Differential',
      sizeGb: config.strategy === 'full_only' ? 500 : config.strategy === 'incremental' ? 35 : 110,
      corrupted: false,
      usedInRestore: false,
    },
  ];

  let restorableUpTo: BackupPowerResult['restorableUpTo'] = 'Thursday';
  let setsNeeded = 0;
  let estimatedRestoreMinutes = 0;

  if (config.onlyLocalPartitionOrSync) {
    restorableUpTo = 'None';
    setsNeeded = 0;
    estimatedRestoreMinutes = 0;
    days[0].usedInRestore = false;
  } else if (config.strategy === 'full_only') {
    days.forEach((d) => {
      d.usedInRestore = d.day === 'Thu';
    });
    setsNeeded = 1;
    estimatedRestoreMinutes = 55;
  } else if (config.strategy === 'differential') {
    // Differential needs ONLY Sunday Full + Thursday Differential — unaffected by Wednesday corruption!
    days[0].usedInRestore = true;
    days[4].usedInRestore = true;
    setsNeeded = 2;
    estimatedRestoreMinutes = 68;
  } else {
    // Incremental depends on sequential chain Sun -> Mon -> Tue -> Wed -> Thu
    if (config.wednesdayCorrupted) {
      restorableUpTo = 'Tuesday';
      days[0].usedInRestore = true;
      days[1].usedInRestore = true;
      days[2].usedInRestore = true;
      setsNeeded = 3;
      estimatedRestoreMinutes = 62;
    } else {
      days.forEach((d) => {
        d.usedInRestore = true;
      });
      setsNeeded = 5;
      estimatedRestoreMinutes = 74;
    }
  }

  const weeklyStorageGb = config.onlyLocalPartitionOrSync
    ? 0
    : days.reduce((sum, d) => sum + d.sizeGb, 0);

  let serversStayedOnline = false;
  let powerOutcome = '';
  if (config.powerStack === 'surge_strip') {
    serversStayedOnline = false;
    powerOutcome =
      'Instant Crash: Surge strips clamp voltage spikes only and have zero battery — all servers lost power immediately at blackout start.';
  } else if (config.powerStack === 'online_ups') {
    serversStayedOnline = config.outageMinutes <= 20;
    powerOutcome = serversStayedOnline
      ? `Graceful Survival: Online UPS carried the ${config.outageMinutes}-minute outage on battery without rebooting.`
      : `Battery Depleted after ~20 mins: Online UPS enabled clean shutdown, then servers stayed offline for the remaining ${config.outageMinutes - 20} mins without a generator.`;
  } else {
    serversStayedOnline = true;
    powerOutcome =
      'Zero Downtime: Online UPS bridged the 15-second transfer delay cleanly until the standby diesel generator assumed full load.';
  }

  const drSpecs: Record<DrSiteTier, { rto: number; rpo: number }> = {
    cold: { rto: 2880, rpo: 1440 }, // 48h ship/rack, 24h backup
    warm: { rto: 240, rpo: 240 }, // 4h boot/restore
    hot: { rto: 15, rpo: 5 }, // live mirrored
  };
  const { rto: drAchievedRtoMins, rpo: drAchievedRpoMins } = drSpecs[config.drSite];
  const drSlaMet =
    drAchievedRtoMins <= config.targetRtoMinutes && drAchievedRpoMins <= config.targetRpoMinutes;

  const examTakeaway = config.onlyLocalPartitionOrSync
    ? 'TRAP TRIGGERED: Local partitions (D:) fail when the drive fails, and unversioned cloud sync mirrors ransomware encryption. Use immutable off-site 3-2-1 backups.'
    : config.strategy === 'incremental' && config.wednesdayCorrupted
      ? 'Broken Incremental Chain: Losing Wednesday means Thursday is unrecoverable (only Tue data can be restored). Switch to Differential if you want 2-set resilience.'
      : 'Resilience requires BOTH immutable off-site 3-2-1 backups (data recovery) AND UPS/generator + correctly tiered Cold/Warm/Hot DR matching RTO/RPO.';

  return {
    days,
    restorableUpTo,
    setsNeeded,
    estimatedRestoreMinutes,
    weeklyStorageGb,
    serversStayedOnline,
    powerOutcome,
    drAchievedRtoMins,
    drAchievedRpoMins,
    drSlaMet,
    examTakeaway,
  };
}

// ============================================================================
// 4. HYPERVISOR vSWITCH, CLUSTER MIGRATION & SNAPSHOT TRAP (Spec 7.4)
// ============================================================================

export type VSwitchMode = 'bridged' | 'nat' | 'host_only';

export interface VirtualLabConfig {
  vSwitchMode: VSwitchMode;
  sharedSanCluster: boolean;
  hostAMaintenance: boolean;
  noisyNeighbourPct: number; // 0..95
  localSnapshotsOnly: boolean;
  datastoreRansomwareOrLoss: boolean;
}

export interface VirtualLabResult {
  canReachSiblingVm: boolean;
  canReachHostOs: boolean;
  canReachPhysicalLanPeers: boolean;
  canReachInternet: boolean;
  vmUptimeOutcome: 'live_migrated_zero_downtime' | 'all_vms_offline_spof' | 'normal_single_host';
  effectiveVmLatencyMs: number;
  dataSurvivesIncident: boolean;
  examTakeaway: string;
}

export function evaluateVirtualLab(config: VirtualLabConfig): VirtualLabResult {
  const canReachSiblingVm = true;
  const canReachHostOs = true;
  const canReachPhysicalLanPeers = config.vSwitchMode === 'bridged';
  const canReachInternet = config.vSwitchMode === 'bridged' || config.vSwitchMode === 'nat';

  const vmUptimeOutcome: VirtualLabResult['vmUptimeOutcome'] = !config.hostAMaintenance
    ? 'normal_single_host'
    : config.sharedSanCluster
      ? 'live_migrated_zero_downtime'
      : 'all_vms_offline_spof';

  // High noisy neighbour steals CPU scheduling slices on shared hypervisor
  const effectiveVmLatencyMs =
    config.noisyNeighbourPct >= 75 ? Math.round(12 + (config.noisyNeighbourPct - 70) * 4.5) : 12;

  const dataSurvivesIncident = config.datastoreRansomwareOrLoss ? !config.localSnapshotsOnly : true;

  let examTakeaway =
    config.vSwitchMode === 'host_only'
      ? 'Host-Only vSwitch creates a malware sandbox: VMs talk to each other/host only, with zero physical LAN or Internet exposure.'
      : config.vSwitchMode === 'nat'
        ? 'NAT mode shares the host IP for outbound Internet while hiding VMs from unsolicited inbound LAN scans.'
        : 'Bridged mode puts VMs directly onto the physical campus LAN as first-class peers with their own DHCP leases.';

  if (config.hostAMaintenance && !config.sharedSanCluster) {
    examTakeaway =
      'Single-Host SPOF: Without multi-host aggregation + shared SAN storage, taking Host A down takes every guest VM offline at once.';
  } else if (config.datastoreRansomwareOrLoss && config.localSnapshotsOnly) {
    examTakeaway =
      'Snapshot Trap Triggered: Hypervisor snapshots are delta files tied to the parent VHDX/VMDK on the same datastore — losing the datastore destroys snapshots too!';
  }

  return {
    canReachSiblingVm,
    canReachHostOs,
    canReachPhysicalLanPeers,
    canReachInternet,
    vmUptimeOutcome,
    effectiveVmLatencyMs,
    dataSurvivesIncident,
    examTakeaway,
  };
}
