import { TLevelBand } from './types';

export type CliMode =
  | 'user'
  | 'privileged'
  | 'global-config'
  | 'interface'
  | 'vlan'
  | 'line-vty'
  | 'line-console'
  | 'acl';

export type LabDeviceKind = 'router' | 'firewall' | 'switch' | 'endpoint' | 'attacker' | 'server';

export interface AclRule {
  action: 'permit' | 'deny';
  protocol: 'tcp' | 'udp' | 'ip' | 'icmp';
  source: string;
  destination: string;
  port?: number;
  hits: number;
}

export interface InterfaceConfig {
  name: string;
  shortName: string;
  description: string;
  ipAddress?: string;
  subnetMask?: string;
  shutdown: boolean;
  switchportMode?: 'access' | 'trunk';
  accessVlan?: number;
  portSecurityEnabled?: boolean;
  portSecurityMax?: number;
  portSecurityViolation?: 'shutdown' | 'restrict' | 'protect';
  portSecuritySticky?: boolean;
  inboundAcl?: string;
  outboundAcl?: string;
}

export interface LabDeviceState {
  id: string;
  hostname: string;
  role: string;
  kind: 'router' | 'firewall' | 'switch';
  x: number;
  y: number;
  mode: CliMode;
  selectedInterface: string | null;
  selectedVlan: number | null;
  selectedAcl: string | null;
  vlans: Record<number, { name: string; active: boolean }>;
  interfaces: Record<string, InterfaceConfig>;
  acls: Record<string, AclRule[]>;
  domainName: string | null;
  rsaKeyGenerated: boolean;
  sshVersion: 1 | 2 | null;
  vtyTransport: 'telnet' | 'ssh' | 'telnet ssh';
  vtyLoginLocal: boolean;
  servicePasswordEncryption: boolean;
  enableSecretSet: boolean;
  consolePasswordSet?: boolean;
  consoleLoginEnabled?: boolean;
  syslogServer: string | null;
  ntpServer: string | null;
  configSaved: boolean;
  dirtySinceSave: boolean;
  commandHistory: string[];
  terminalLines: { kind: 'prompt' | 'output' | 'error' | 'success' | 'info'; text: string }[];
}

export interface LabTopologyEndpoint {
  id: string;
  label: string;
  sublabel: string;
  kind: 'endpoint' | 'attacker' | 'server';
  x: number;
  y: number;
  connectedDeviceId: string;
  connectedInterface?: string;
}

export interface LabTopologyLink {
  from: string;
  to: string;
  label?: string;
}

export interface PacketProbeSpec {
  id: string;
  title: string;
  category: 'security' | 'continuity';
  sourceId: string;
  sourceLabel: string;
  destinationId: string;
  destinationLabel: string;
  protocol: 'tcp' | 'udp' | 'icmp';
  port?: number;
  expectedOutcome: 'BLOCKED' | 'PERMITTED';
  pathNodeIds: string[];
  evaluate: (devices: Record<string, LabDeviceState>) => {
    actualOutcome: 'BLOCKED' | 'PERMITTED';
    stoppedAtNodeId?: string;
    traceDetail: string;
  };
}

export interface PacketProbeResult {
  probeId: string;
  title: string;
  category: 'security' | 'continuity';
  sourceLabel: string;
  destinationLabel: string;
  protocol: 'tcp' | 'udp' | 'icmp';
  port?: number;
  expectedOutcome: 'BLOCKED' | 'PERMITTED';
  actualOutcome: 'BLOCKED' | 'PERMITTED';
  passed: boolean;
  pathNodeIds: string[];
  stoppedAtNodeId?: string;
  traceDetail: string;
}

export interface GuidedCliStep {
  command: string;
  explanation: string;
  /** Optional modes where this command can be executed directly (used to warn if student is in a different sub-mode). */
  validModes?: CliMode[];
  /** Pure predicate checking whether this step's effect is already satisfied on the device. */
  isDone: (device: LabDeviceState) => boolean;
}

export interface EvaluatedGuidedStep {
  index: number;
  command: string;
  explanation: string;
  status: 'done' | 'next' | 'upcoming';
}

export interface ObjectiveGuidedProgress {
  steps: EvaluatedGuidedStep[];
  completedCount: number;
  totalCount: number;
  nextStep: EvaluatedGuidedStep | null;
  /** If the device is currently in the wrong IOS mode for `nextStep`, suggest the single command to get there. */
  modeFixHint: { command: string; reason: string } | null;
}

export interface LabObjectiveSpec {
  id: string;
  title: string;
  deviceId: string;
  deviceHostname: string;
  points: number;
  brief: string;
  studyHint: string;
  guidedSteps?: GuidedCliStep[];
  check: (devices: Record<string, LabDeviceState>) => {
    met: boolean;
    detail: string;
  };
}

export interface LabObjectiveResult {
  id: string;
  title: string;
  deviceId: string;
  deviceHostname: string;
  points: number;
  earned: number;
  met: boolean;
  detail: string;
}

export interface PacketLabBlueprint {
  scenarioId: string;
  labTitle: string;
  labSubtitle: string;
  maxPoints: number;
  devices: LabDeviceState[];
  endpoints: LabTopologyEndpoint[];
  links: LabTopologyLink[];
  objectives: LabObjectiveSpec[];
  probes: PacketProbeSpec[];
}

export interface PacketLabEvaluation {
  objectives: LabObjectiveResult[];
  probes: PacketProbeResult[];
  objectivesMetCount: number;
  totalObjectives: number;
  probesPassedCount: number;
  totalProbes: number;
  pointsEarned: number;
  maxPoints: number;
  percent: number;
  band: TLevelBand;
  totalCommandsRun: number;
  commandTranscript: string[];
}

const NAMED_PORTS: Record<string, number> = {
  telnet: 23,
  ssh: 22,
  http: 80,
  www: 80,
  https: 443,
  smb: 445,
  rdp: 3389,
  dns: 53,
  domain: 53,
  syslog: 514,
  ntp: 123,
};

export function cloneLabDevices(devices: LabDeviceState[]): Record<string, LabDeviceState> {
  const map: Record<string, LabDeviceState> = {};
  for (const d of devices) {
    map[d.id] = JSON.parse(JSON.stringify(d)) as LabDeviceState;
  }
  return map;
}

export function getCliPrompt(device: LabDeviceState): string {
  switch (device.mode) {
    case 'user':
      return `${device.hostname}>`;
    case 'privileged':
      return `${device.hostname}#`;
    case 'global-config':
      return `${device.hostname}(config)#`;
    case 'interface':
      return `${device.hostname}(config-if)#`;
    case 'vlan':
      return `${device.hostname}(config-vlan)#`;
    case 'line-vty':
    case 'line-console':
      return `${device.hostname}(config-line)#`;
    case 'acl':
      return `${device.hostname}(config-ext-nacl)#`;
  }
}

export function getCliModeHelperLabel(device: LabDeviceState): string {
  switch (device.mode) {
    case 'user':
      return 'User EXEC (>) · Read-only — type "enable" to configure';
    case 'privileged':
      return 'Privileged EXEC (#) · Type "conf t" / "config t" to edit or "wr" to save';
    case 'global-config':
      return 'Global Config (config)# · Ready for VLANs, ACLs, SSH, console & interfaces';
    case 'interface':
      return `Interface ${device.selectedInterface ?? ''} · Switchport, ACL binding & shutdown`;
    case 'vlan':
      return `VLAN ${device.selectedVlan ?? ''} Config · Type "name <label>" or "exit"`;
    case 'line-vty':
      return 'VTY Lines 0–4 · Remote login settings ("transport input ssh")';
    case 'line-console':
      return 'Console Line 0 · Physical port security ("password <pass>" then "login")';
    case 'acl':
      return `Extended ACL ${device.selectedAcl ?? ''} · Add deny/permit rules`;
  }
}

export function evaluateObjectiveGuidedSteps(
  objective: LabObjectiveSpec,
  device: LabDeviceState,
  objectiveAlreadyMet: boolean
): ObjectiveGuidedProgress {
  const rawSteps = objective.guidedSteps ?? [];
  if (rawSteps.length === 0) {
    return { steps: [], completedCount: 0, totalCount: 0, nextStep: null, modeFixHint: null };
  }

  if (objectiveAlreadyMet) {
    const doneSteps: EvaluatedGuidedStep[] = rawSteps.map((s, idx) => ({
      index: idx,
      command: s.command,
      explanation: s.explanation,
      status: 'done',
    }));
    return {
      steps: doneSteps,
      completedCount: doneSteps.length,
      totalCount: doneSteps.length,
      nextStep: null,
      modeFixHint: null,
    };
  }

  // Determine raw completion flags for each step
  const rawDone = rawSteps.map((s) => s.isDone(device));

  // If a `conf t` step sits before `end` / `wr`, once all config-mode steps after it are
  // complete (so only privileged-mode save steps remain), keep `conf t` marked done even
  // after the student runs `end` to return to Privileged EXEC (#).
  for (let i = 0; i < rawSteps.length; i++) {
    if (rawSteps[i].command.toLowerCase() === 'conf t' && !rawDone[i]) {
      const hasPendingConfigStep = rawSteps.some(
        (later, j) =>
          j > i &&
          !rawDone[j] &&
          later.command.toLowerCase() !== 'end' &&
          !(later.validModes?.length === 1 && later.validModes[0] === 'privileged')
      );
      if (!hasPendingConfigStep && device.mode !== 'user') {
        rawDone[i] = true;
      }
    }
  }

  // Find the first incomplete step (sequential progression so prerequisites surface first)
  let firstPendingIdx = rawDone.findIndex((done) => !done);
  if (firstPendingIdx === -1) {
    firstPendingIdx = rawSteps.length - 1;
  }

  const steps: EvaluatedGuidedStep[] = rawSteps.map((s, idx) => {
    if (idx < firstPendingIdx || rawDone[idx]) {
      return {
        index: idx,
        command: s.command,
        explanation: s.explanation,
        status: idx < firstPendingIdx ? 'done' : rawDone[idx] ? 'done' : 'upcoming',
      };
    }
    if (idx === firstPendingIdx) {
      return {
        index: idx,
        command: s.command,
        explanation: s.explanation,
        status: 'next',
      };
    }
    return {
      index: idx,
      command: s.command,
      explanation: s.explanation,
      status: 'upcoming',
    };
  });

  const nextSpec = rawSteps[firstPendingIdx];
  const nextStep = steps[firstPendingIdx] ?? null;

  let modeFixHint: { command: string; reason: string } | null = null;
  if (nextSpec?.validModes && !nextSpec.validModes.includes(device.mode)) {
    if (device.mode === 'user') {
      modeFixHint = {
        command: 'enable',
        reason: 'You are in User EXEC (>). Run "enable" first.',
      };
    } else if (device.mode === 'privileged' && nextSpec.validModes.includes('global-config')) {
      modeFixHint = {
        command: 'conf t',
        reason: 'You are in Privileged EXEC (#). Enter Global Config with "conf t".',
      };
    } else if (
      (device.mode === 'interface' ||
        device.mode === 'vlan' ||
        device.mode === 'line-vty' ||
        device.mode === 'line-console' ||
        device.mode === 'acl') &&
      nextSpec.validModes.includes('global-config')
    ) {
      modeFixHint = {
        command: 'exit',
        reason: `You are inside ${getCliPrompt(device)}. Type "exit" to return to Global Config first.`,
      };
    } else if (
      (device.mode === 'global-config' ||
        device.mode === 'interface' ||
        device.mode === 'vlan' ||
        device.mode === 'line-vty' ||
        device.mode === 'line-console' ||
        device.mode === 'acl') &&
      nextSpec.validModes.includes('privileged')
    ) {
      modeFixHint = {
        command: 'end',
        reason: 'Return to Privileged EXEC (#) with "end" before saving.',
      };
    }
  }

  return {
    steps,
    completedCount: steps.filter((s) => s.status === 'done').length,
    totalCount: steps.length,
    nextStep,
    modeFixHint,
  };
}

export function resolveInterfaceKey(device: LabDeviceState, rawName: string): string | null {
  const clean = rawName.trim().toLowerCase().replace(/\s+/g, '');
  for (const key of Object.keys(device.interfaces)) {
    const iface = device.interfaces[key];
    const full = iface.name.toLowerCase().replace(/\s+/g, '');
    const short = iface.shortName.toLowerCase().replace(/\s+/g, '');
    if (clean === key.toLowerCase() || clean === full || clean === short) {
      return key;
    }
    // Support common Cisco shorthand like g0/0 -> gi0/0, f0/1 -> fa0/1
    const normalizedClean = clean
      .replace(/^gigabitethernet/, 'gi')
      .replace(/^gig/, 'gi')
      .replace(/^g(?=\d)/, 'gi')
      .replace(/^fastethernet/, 'fa')
      .replace(/^fast/, 'fa')
      .replace(/^f(?=\d)/, 'fa');
    const normalizedShort = short
      .replace(/^gigabitethernet/, 'gi')
      .replace(/^fastethernet/, 'fa');
    if (normalizedClean === normalizedShort) {
      return key;
    }
  }
  return null;
}

export function parsePortToken(token: string | undefined): number | undefined {
  if (!token) return undefined;
  const lower = token.toLowerCase();
  if (lower in NAMED_PORTS) return NAMED_PORTS[lower];
  const n = Number(token);
  if (Number.isInteger(n) && n >= 1 && n <= 65535) return n;
  return undefined;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = (value * 256) + n;
  }
  return value >>> 0;
}

function matchesCiscoAddressSpec(spec: string, ip?: string): boolean {
  const clean = spec.trim().toLowerCase();
  if (clean === 'any') return true;
  if (!ip) return false;
  if (clean.startsWith('host ')) {
    return clean.slice(5).trim() === ip.trim();
  }
  const parts = clean.split(/\s+/);
  if (parts.length === 2) {
    const netInt = ipv4ToInt(parts[0]);
    const wildInt = ipv4ToInt(parts[1]);
    const ipInt = ipv4ToInt(ip);
    if (netInt !== null && wildInt !== null && ipInt !== null) {
      const mask = (~wildInt) >>> 0;
      return ((ipInt & mask) >>> 0) === ((netInt & mask) >>> 0);
    }
  }
  return clean === ip.trim() || clean.includes(ip.trim());
}

export function evaluateAclAgainstPacket(
  device: LabDeviceState,
  interfaceKey: string,
  direction: 'in' | 'out',
  packet: {
    protocol: 'tcp' | 'udp' | 'icmp';
    port?: number;
    sourceIp?: string;
    destinationIp?: string;
  }
): { permitted: boolean; matchedRule?: string; aclName?: string } {
  const iface = device.interfaces[interfaceKey];
  if (!iface) return { permitted: true };
  if (iface.shutdown) {
    return {
      permitted: false,
      matchedRule: `Interface ${iface.shortName} is administratively down (shutdown)`,
    };
  }
  const aclName = direction === 'in' ? iface.inboundAcl : iface.outboundAcl;
  if (!aclName) return { permitted: true };

  const rules = device.acls[aclName];
  if (!rules || rules.length === 0) return { permitted: true, aclName };

  for (const rule of rules) {
    const protoMatch = rule.protocol === 'ip' || rule.protocol === packet.protocol;
    if (!protoMatch) continue;

    const srcMatch = matchesCiscoAddressSpec(rule.source, packet.sourceIp);
    if (!srcMatch) continue;

    const destMatch = matchesCiscoAddressSpec(rule.destination, packet.destinationIp);
    if (!destMatch) continue;

    const portMatch =
      rule.port === undefined || (packet.port !== undefined && rule.port === packet.port);
    if (!portMatch) continue;

    const ruleSummary = `${rule.action} ${rule.protocol} ${rule.source} ${rule.destination}${
      rule.port ? ` eq ${rule.port}` : ''
    }`;
    return {
      permitted: rule.action === 'permit',
      matchedRule: ruleSummary,
      aclName,
    };
  }

  // Cisco Extended ACLs end with an implicit deny ip any any!
  return {
    permitted: false,
    matchedRule: 'implicit deny ip any any',
    aclName,
  };
}

function renderShowRunningConfig(device: LabDeviceState): string {
  const lines: string[] = [
    'Building configuration...',
    '!',
    `hostname ${device.hostname}`,
    '!',
    device.servicePasswordEncryption
      ? 'service password-encryption'
      : 'no service password-encryption',
    device.enableSecretSet ? 'enable secret 5 $1$mERr$SecuredHash' : '! enable secret not set',
    device.domainName ? `ip domain-name ${device.domainName}` : '! ip domain-name not set',
    device.sshVersion === 2
      ? 'ip ssh version 2'
      : device.sshVersion === 1
      ? 'ip ssh version 1  ! WARNING: legacy SSHv1'
      : '! ip ssh not configured',
    device.syslogServer ? `logging host ${device.syslogServer}` : '! logging host not configured',
    device.ntpServer ? `ntp server ${device.ntpServer}` : '! ntp server not configured',
    '!',
  ];

  const vlanIds = Object.keys(device.vlans)
    .map(Number)
    .sort((a, b) => a - b);
  if (vlanIds.length > 0 && device.kind === 'switch') {
    for (const vid of vlanIds) {
      lines.push(`vlan ${vid}`);
      lines.push(` name ${device.vlans[vid].name}`);
    }
    lines.push('!');
  }

  for (const iface of Object.values(device.interfaces)) {
    lines.push(`interface ${iface.name}`);
    if (iface.description) lines.push(` description ${iface.description}`);
    if (iface.ipAddress) lines.push(` ip address ${iface.ipAddress} ${iface.subnetMask ?? '255.255.255.0'}`);
    if (iface.inboundAcl) lines.push(` ip access-group ${iface.inboundAcl} in`);
    if (iface.outboundAcl) lines.push(` ip access-group ${iface.outboundAcl} out`);
    if (iface.switchportMode) lines.push(` switchport mode ${iface.switchportMode}`);
    if (iface.accessVlan !== undefined) lines.push(` switchport access vlan ${iface.accessVlan}`);
    if (iface.portSecurityEnabled) {
      lines.push(' switchport port-security');
      if (iface.portSecurityMax) lines.push(` switchport port-security maximum ${iface.portSecurityMax}`);
      if (iface.portSecurityViolation)
        lines.push(` switchport port-security violation ${iface.portSecurityViolation}`);
      if (iface.portSecuritySticky) lines.push(' switchport port-security mac-address sticky');
    }
    lines.push(iface.shutdown ? ' shutdown' : ' no shutdown');
    lines.push('!');
  }

  for (const [aclName, rules] of Object.entries(device.acls)) {
    lines.push(`ip access-list extended ${aclName}`);
    for (const r of rules) {
      lines.push(
        ` ${r.action} ${r.protocol} ${r.source} ${r.destination}${r.port ? ` eq ${r.port}` : ''}`
      );
    }
    lines.push('!');
  }

  lines.push('line console 0');
  lines.push(device.consolePasswordSet ? ' password 7 094F471A1A0A' : ' ! no console password set');
  lines.push(device.consoleLoginEnabled ? ' login' : ' no login');
  lines.push('line vty 0 4');
  lines.push(` transport input ${device.vtyTransport}`);
  lines.push(device.vtyLoginLocal ? ' login local' : ' login');
  lines.push('!');
  lines.push('end');
  return lines.join('\n');
}

function renderShowVlanBrief(device: LabDeviceState): string {
  const header = 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------';
  const rows: string[] = [header];
  const vlanIds = Object.keys(device.vlans)
    .map(Number)
    .sort((a, b) => a - b);
  for (const vid of vlanIds) {
    const v = device.vlans[vid];
    const ports = Object.values(device.interfaces)
      .filter((i) => i.accessVlan === vid)
      .map((i) => `${i.shortName}${i.shutdown ? '(shut)' : ''}`)
      .join(', ');
    rows.push(
      `${String(vid).padEnd(4)} ${v.name.padEnd(32)} ${(v.active ? 'active' : 'suspend').padEnd(9)} ${ports}`
    );
  }
  return rows.join('\n');
}

function renderShowIpIntBrief(device: LabDeviceState): string {
  const rows = [
    'Interface              IP-Address      Status                ACL-In          Description',
    '---------------------- --------------- --------------------- --------------- ------------------------',
  ];
  for (const iface of Object.values(device.interfaces)) {
    rows.push(
      `${iface.shortName.padEnd(22)} ${(iface.ipAddress ?? 'unassigned').padEnd(15)} ${(iface.shutdown ? 'admin down' : 'up/up').padEnd(21)} ${(iface.inboundAcl ?? '-').padEnd(15)} ${iface.description}`
    );
  }
  return rows.join('\n');
}

function renderShowAccessLists(device: LabDeviceState): string {
  const entries = Object.entries(device.acls);
  if (entries.length === 0) {
    return '% No IP access lists configured on this device.';
  }
  const lines: string[] = [];
  for (const [name, rules] of entries) {
    lines.push(`Extended IP access list ${name}`);
    rules.forEach((r, idx) => {
      lines.push(
        `    ${(idx + 1) * 10} ${r.action} ${r.protocol} ${r.source} ${r.destination}${
          r.port ? ` eq ${r.port}` : ''
        }`
      );
    });
    lines.push('    (implicit deny ip any any)');
  }
  return lines.join('\n');
}

function renderShowPortSecurity(device: LabDeviceState): string {
  const rows = [
    'Port        Status      VLAN  Port-Security  MaxAddr  Violation   Sticky',
    '----------- ----------- ----- -------------- -------- ----------- ------',
  ];
  for (const iface of Object.values(device.interfaces)) {
    rows.push(
      `${iface.shortName.padEnd(11)} ${(iface.shutdown ? 'admin down' : 'up').padEnd(11)} ${String(iface.accessVlan ?? '-').padEnd(5)} ${(iface.portSecurityEnabled ? 'Enabled' : 'Disabled').padEnd(14)} ${String(iface.portSecurityMax ?? '-').padEnd(8)} ${(iface.portSecurityViolation ?? '-').padEnd(11)} ${iface.portSecuritySticky ? 'Yes' : 'No'}`
    );
  }
  return rows.join('\n');
}

function renderShowSsh(device: LabDeviceState): string {
  return [
    `SSH Status: ${device.sshVersion ? `Enabled - version ${device.sshVersion}.0` : 'Disabled'}`,
    `Domain Name: ${device.domainName ?? 'Not configured'}`,
    `RSA Keypair: ${device.rsaKeyGenerated ? 'Generated (2048-bit)' : 'Missing'}`,
    `VTY 0-4 Transport Input: ${device.vtyTransport}`,
    `VTY Login Method: ${device.vtyLoginLocal ? 'login local' : 'line password (weak)'}`,
    `Password Encryption: ${device.servicePasswordEncryption ? 'Enabled' : 'Disabled'}`,
  ].join('\n');
}

function renderContextHelp(mode: CliMode): string {
  switch (mode) {
    case 'user':
      return 'Exec commands:\n  enable                     Enter privileged EXEC mode (#)\n  show ip interface brief    Display interface status\n  show vlan brief            Display VLAN assignments\n  ping <ip>                  Test IP reachability\n  ? / help                   Display available commands';
    case 'privileged':
      return 'Privileged EXEC commands:\n  configure terminal (conf t)   Enter global configuration mode\n  show running-config (sh run)  View active device configuration\n  show ip interface brief       View interface status & ACL bindings\n  show vlan brief               View VLANs and port memberships\n  show access-lists             View configured Extended ACLs\n  show port-security            View switchport security settings\n  show ip ssh                   View SSHv2 & VTY transport status\n  copy running-config startup-config (or wr)  Save configuration\n  ping <ip>                     Test IP reachability';
    case 'global-config':
      return 'Global config commands:\n  interface <name>              Configure an interface (e.g. int gi0/0, int fa0/1)\n  vlan <id>                     Create or edit a VLAN (e.g. vlan 20)\n  ip access-list extended <NAME>  Create/edit an Extended IP ACL\n  line vty 0 4                  Configure VTY remote management lines\n  ip domain-name <domain>       Set DNS domain for SSH keys\n  crypto key generate rsa       Generate RSA keypair for SSH\n  ip ssh version 2              Enforce SSH version 2\n  service password-encryption   Encrypt plaintext config passwords\n  enable secret <password>      Set hashed privileged EXEC secret\n  logging host <ip>             Forward syslog events to SIEM\n  ntp server <ip>               Synchronise forensic log clocks\n  do show <...>                 Run a show command from config mode\n  exit / end                    Leave configuration mode';
    case 'interface':
      return 'Interface config commands:\n  switchport mode access        Set switchport to access mode\n  switchport access vlan <id>   Assign port to a specific VLAN\n  switchport port-security      Enable MAC port security on port\n  switchport port-security maximum <n>\n  switchport port-security violation <shutdown|restrict|protect>\n  switchport port-security mac-address sticky\n  ip access-group <ACL> <in|out>  Bind ACL to interface direction\n  shutdown / no shutdown        Administratively disable or enable port\n  exit / end                    Return to previous mode';
    case 'vlan':
      return 'VLAN config commands:\n  name <vlan-name>              Assign descriptive VLAN name\n  exit / end                    Return to global configuration mode';
    case 'line-vty':
      return 'Line VTY config commands:\n  transport input ssh           Disable Telnet and allow SSH only\n  transport input telnet        Allow legacy Telnet (insecure)\n  login local                   Authenticate against local user database\n  exit / end                    Return to global configuration mode';
    case 'line-console':
      return 'Line Console 0 config commands:\n  password <secret>             Set console port password\n  login                         Require console password at login\n  exit / end                    Return to global configuration mode';
    case 'acl':
      return 'Extended ACL config commands:\n  deny <tcp|udp|ip|icmp> <src> <dst> [eq <port|rdp|smb|telnet|https>]\n  permit <tcp|udp|ip|icmp> <src> <dst> [eq <port|https|ssh>]\n  no <rule>                     Remove a matching rule\n  exit / end                    Return to global configuration mode';
  }
}

function matchesIosPrefix(
  token: string | undefined,
  fullWord: string,
  minLength: number
): boolean {
  if (!token) return false;
  const lower = token.toLowerCase();
  return lower.length >= minLength && fullWord.startsWith(lower);
}

function isConfigureTerminalTokens(tokens: string[]): boolean {
  const cmd = tokens[0]?.toLowerCase();
  if (!matchesIosPrefix(cmd, 'configure', 4)) return false;
  if (tokens.length === 1) return true;
  if (tokens.length === 2 && matchesIosPrefix(tokens[1], 'terminal', 1)) return true;
  return false;
}

function isSaveConfigCommand(tokens: string[]): boolean {
  const cmd = tokens[0]?.toLowerCase();
  if (matchesIosPrefix(cmd, 'write', 2)) {
    return (
      tokens.length === 1 ||
      matchesIosPrefix(tokens[1], 'memory', 1)
    );
  }
  if (cmd === 'copy') {
    return (
      matchesIosPrefix(tokens[1], 'running-config', 3) &&
      matchesIosPrefix(tokens[2], 'startup-config', 2)
    );
  }
  return false;
}

function handleShowCommand(device: LabDeviceState, tokens: string[]): { output: string; isError?: boolean } {
  const sub = tokens.slice(1).join(' ').toLowerCase();
  if (!sub) {
    return {
      output:
        '% Incomplete command. Try: "show running-config" (sh run), "show vlan brief", "show ip interface brief", "show access-lists", "show port-security", or "show ip ssh".',
      isError: true,
    };
  }
  if (sub === 'run' || sub.startsWith('running')) {
    return { output: renderShowRunningConfig(device) };
  }
  if (sub.startsWith('vlan')) {
    return { output: renderShowVlanBrief(device) };
  }
  if (sub.startsWith('ip int') || sub.startsWith('int')) {
    return { output: renderShowIpIntBrief(device) };
  }
  if (sub.startsWith('access') || sub.startsWith('ip access')) {
    return { output: renderShowAccessLists(device) };
  }
  if (sub.startsWith('port-sec') || sub.startsWith('port sec')) {
    return { output: renderShowPortSecurity(device) };
  }
  if (sub.startsWith('ip ssh') || sub.startsWith('ssh') || sub.startsWith('line')) {
    return { output: renderShowSsh(device) };
  }
  return {
    output: `% Unknown show option "${sub}". Try: show running-config, show ip interface brief, show vlan brief, show access-lists, show port-security, or show ip ssh.`,
    isError: true,
  };
}

function parseAclRuleTokens(tokens: string[]): AclRule | null {
  // Expected: <permit|deny> <tcp|udp|ip|icmp> <src> <dst> [eq <port>]
  // Supports "host <ip>" for src or dst as well as "any" or raw IP/CIDR
  const action = tokens[0]?.toLowerCase();
  if (action !== 'permit' && action !== 'deny') return null;

  const protocol = tokens[1]?.toLowerCase();
  if (protocol !== 'tcp' && protocol !== 'udp' && protocol !== 'ip' && protocol !== 'icmp') {
    return null;
  }

  let idx = 2;
  let source = tokens[idx];
  if (!source) return null;
  if (source.toLowerCase() === 'host' && tokens[idx + 1]) {
    source = `host ${tokens[idx + 1]}`;
    idx += 2;
  } else {
    source = source.toLowerCase();
    idx += 1;
    // Consume optional wildcard mask like 10.20.10.0 0.0.0.255
    if (tokens[idx] && /^0\.\d+\.\d+\.\d+$/.test(tokens[idx])) {
      source = `${source} ${tokens[idx]}`;
      idx += 1;
    }
  }

  let destination = tokens[idx];
  if (!destination) return null;
  if (destination.toLowerCase() === 'host' && tokens[idx + 1]) {
    destination = `host ${tokens[idx + 1]}`;
    idx += 2;
  } else {
    destination = destination.toLowerCase();
    idx += 1;
    if (tokens[idx] && /^0\.\d+\.\d+\.\d+$/.test(tokens[idx])) {
      destination = `${destination} ${tokens[idx]}`;
      idx += 1;
    }
  }

  let port: number | undefined;
  if (tokens[idx]?.toLowerCase() === 'eq' && tokens[idx + 1]) {
    port = parsePortToken(tokens[idx + 1]);
    if (port === undefined) return null;
  }

  return {
    action,
    protocol,
    source,
    destination,
    port,
    hits: 0,
  };
}

/**
 * Pure deterministic Cisco IOS command executor.
 * Returns a brand-new immutable LabDeviceState so React state & unit tests stay pure.
 */
export function executeCliCommand(
  current: LabDeviceState,
  rawInput: string
): LabDeviceState {
  const next: LabDeviceState = JSON.parse(JSON.stringify(current)) as LabDeviceState;
  const trimmed = rawInput.trim();
  const prompt = getCliPrompt(current);

  if (!trimmed) {
    next.terminalLines.push({ kind: 'prompt', text: prompt });
    return next;
  }

  next.terminalLines.push({ kind: 'prompt', text: `${prompt} ${trimmed}` });
  next.commandHistory.push(trimmed);

  const tokens = trimmed.split(/\s+/);
  const cmd = tokens[0].toLowerCase();
  const isShowCmd = matchesIosPrefix(cmd, 'show', 2);
  const isSaveCmd = isSaveConfigCommand(tokens);
  const isConfCmd = matchesIosPrefix(cmd, 'configure', 4);

  // Context-sensitive help works in any mode
  if (cmd === '?' || cmd === 'help') {
    next.terminalLines.push({ kind: 'info', text: renderContextHelp(next.mode) });
    return next;
  }

  // Clear terminal convenience
  if (cmd === 'clear' || cmd === 'cls') {
    next.terminalLines = [{ kind: 'info', text: `Terminal cleared on ${next.hostname}.` }];
    return next;
  }

  // `do <exec-cmd>` inside any configuration mode
  if (cmd === 'do' && next.mode !== 'user' && next.mode !== 'privileged') {
    const innerTokens = tokens.slice(1);
    const innerCmd = innerTokens[0]?.toLowerCase() ?? '';
    if (matchesIosPrefix(innerCmd, 'show', 2)) {
      const res = handleShowCommand(next, innerTokens);
      next.terminalLines.push({ kind: res.isError ? 'error' : 'output', text: res.output });
      return next;
    }
    if (isSaveConfigCommand(innerTokens)) {
      next.configSaved = true;
      next.dirtySinceSave = false;
      next.terminalLines.push({
        kind: 'success',
        text: 'Building configuration...\n[OK] Startup configuration saved to NVRAM.',
      });
      return next;
    }
    next.terminalLines.push({
      kind: 'error',
      text: '% Invalid "do" command. Try "do show run", "do show vlan brief", "do show access-lists", or "do wr".',
    });
    return next;
  }

  // Navigation: end / exit
  if (cmd === 'end') {
    if (next.mode !== 'user' && next.mode !== 'privileged') {
      next.mode = 'privileged';
      next.selectedInterface = null;
      next.selectedVlan = null;
      next.selectedAcl = null;
      next.terminalLines.push({
        kind: 'info',
        text: `%SYS-5-CONFIG_I: Configured from console by console — returned to Privileged EXEC (${getCliPrompt(next)}).`,
      });
    } else {
      next.terminalLines.push({
        kind: 'info',
        text: `Already in ${next.mode === 'user' ? 'User' : 'Privileged'} EXEC mode (${getCliPrompt(next)}).`,
      });
    }
    return next;
  }

  if (cmd === 'exit') {
    if (
      next.mode === 'interface' ||
      next.mode === 'vlan' ||
      next.mode === 'line-vty' ||
      next.mode === 'line-console' ||
      next.mode === 'acl'
    ) {
      next.mode = 'global-config';
      next.selectedInterface = null;
      next.selectedVlan = null;
      next.selectedAcl = null;
      next.terminalLines.push({
        kind: 'info',
        text: `Exited sub-mode — now in Global Config (${getCliPrompt(next)}).`,
      });
    } else if (next.mode === 'global-config') {
      next.mode = 'privileged';
      next.terminalLines.push({
        kind: 'info',
        text: `%SYS-5-CONFIG_I: Exited Global Config — now in Privileged EXEC (${getCliPrompt(next)}).`,
      });
    } else if (next.mode === 'privileged') {
      next.mode = 'user';
      next.terminalLines.push({
        kind: 'info',
        text: `Returned to User EXEC mode (${getCliPrompt(next)}).`,
      });
    } else {
      next.terminalLines.push({
        kind: 'info',
        text: `Already in User EXEC mode (${getCliPrompt(next)}). Type "enable" to enter Privileged EXEC.`,
      });
    }
    return next;
  }

  // User EXEC mode
  if (next.mode === 'user') {
    if (matchesIosPrefix(cmd, 'enable', 2)) {
      next.mode = 'privileged';
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Entered Privileged EXEC mode (${getCliPrompt(next)}). Type "configure terminal" (or "conf t" / "config t") to configure, or "show run" to inspect.`,
      });
      return next;
    }
    if (isShowCmd) {
      const res = handleShowCommand(next, tokens);
      next.terminalLines.push({ kind: res.isError ? 'error' : 'output', text: res.output });
      return next;
    }
    if (cmd === 'ping') {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a target IP address, e.g. "ping 10.40.10.1".',
        });
        return next;
      }
      next.terminalLines.push({
        kind: 'info',
        text: `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${tokens[1]}, timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5). Run "Run Packet Verification" for full ACL & VLAN path trace.`,
      });
      return next;
    }
    const looksLikeConfigCmd =
      isConfCmd ||
      isSaveCmd ||
      matchesIosPrefix(cmd, 'interface', 3) ||
      matchesIosPrefix(cmd, 'switchport', 2) ||
      matchesIosPrefix(cmd, 'shutdown', 3) ||
      matchesIosPrefix(cmd, 'service', 4) ||
      matchesIosPrefix(cmd, 'transport', 4) ||
      [
        'vlan',
        'ip',
        'line',
        'logging',
        'ntp',
        'deny',
        'permit',
        'name',
        'password',
        'login',
        'hostname',
        'crypto',
        'copy',
      ].includes(cmd);
    next.terminalLines.push({
      kind: 'error',
      text: looksLikeConfigCmd
        ? `% Coach Tip: "${trimmed}" needs a higher mode. You are in User EXEC (>). Type "enable" first, then "conf t" (or "config t").`
        : `% Invalid command "${trimmed}" in User EXEC mode (>). Type "enable" to enter Privileged EXEC (#), "show run" to inspect, or "?" for help.`,
    });
    return next;
  }

  // Privileged EXEC mode
  if (next.mode === 'privileged') {
    if (matchesIosPrefix(cmd, 'enable', 2) && tokens.length === 1) {
      next.terminalLines.push({
        kind: 'info',
        text: `Already in Privileged EXEC mode (${getCliPrompt(next)}). Type "configure terminal" (or "conf t" / "config t") to configure.`,
      });
      return next;
    }
    if (matchesIosPrefix(cmd, 'enable', 2) && tokens[1]?.toLowerCase() === 'secret') {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: You are in Privileged EXEC (#). Type "conf t" first to enter Global Config mode before running "${trimmed}".`,
      });
      return next;
    }
    if (isConfigureTerminalTokens(tokens)) {
      next.mode = 'global-config';
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Enter configuration commands, one per line. Now in Global Config mode (${getCliPrompt(next)}). End with "end" or "exit".`,
      });
      return next;
    }
    if (isConfCmd) {
      next.terminalLines.push({
        kind: 'error',
        text: `% Invalid configure option "${tokens.slice(1).join(' ')}". Use "configure terminal" (or "conf t" / "config t").`,
      });
      return next;
    }
    if (matchesIosPrefix(cmd, 'disable', 3)) {
      next.mode = 'user';
      next.terminalLines.push({
        kind: 'info',
        text: `Returned to User EXEC mode (${getCliPrompt(next)}).`,
      });
      return next;
    }
    if (isShowCmd) {
      const res = handleShowCommand(next, tokens);
      next.terminalLines.push({ kind: res.isError ? 'error' : 'output', text: res.output });
      return next;
    }
    if (isSaveCmd) {
      next.configSaved = true;
      next.dirtySinceSave = false;
      next.terminalLines.push({
        kind: 'success',
        text: 'Building configuration...\n[OK] Startup configuration saved to NVRAM.',
      });
      return next;
    }
    if (cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Incomplete/invalid copy command. Use "copy running-config startup-config" (or "copy run start" / "wr").',
      });
      return next;
    }
    if (cmd === 'ping') {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a target IP address, e.g. "ping 10.40.10.1".',
        });
        return next;
      }
      next.terminalLines.push({
        kind: 'info',
        text: `Sending 5, 100-byte ICMP Echos to ${tokens[1]}:\n!!!!!\nSuccess rate is 100 percent (5/5). Click "Run Packet Verification" to test cross-VLAN & firewall ACL paths.`,
      });
      return next;
    }
    const looksLikeGlobalOrSubCmd =
      matchesIosPrefix(cmd, 'interface', 3) ||
      matchesIosPrefix(cmd, 'switchport', 2) ||
      matchesIosPrefix(cmd, 'shutdown', 3) ||
      matchesIosPrefix(cmd, 'service', 4) ||
      matchesIosPrefix(cmd, 'transport', 4) ||
      [
        'vlan',
        'ip',
        'line',
        'logging',
        'ntp',
        'deny',
        'permit',
        'name',
        'password',
        'login',
        'hostname',
        'crypto',
      ].includes(cmd);
    next.terminalLines.push({
      kind: 'error',
      text: looksLikeGlobalOrSubCmd
        ? `% Coach Tip: You are in Privileged EXEC (#). Type "conf t" first to enter Global Config mode before running "${trimmed}".`
        : `% Unknown command "${trimmed}" in Privileged EXEC (#). Valid commands: "configure terminal" (conf t / config t), "show run", "show vlan brief", "wr", or "?" for help.`,
    });
    return next;
  }

  // Helper to mark dirty config on successful mutation
  const markDirty = () => {
    next.dirtySinceSave = true;
    next.configSaved = false;
  };

  // Global Config mode (and allow jumping directly to another sub-mode as real IOS does!)
  const tryEnterSubmode = (): boolean => {
    if (matchesIosPrefix(cmd, 'interface', 3)) {
      const available = Object.values(next.interfaces)
        .map((i) => i.shortName)
        .join(', ');
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: `% Incomplete command. Specify an interface name (e.g. "int ${Object.values(next.interfaces)[0]?.shortName ?? 'fa0/1'}"). Available: ${available}`,
        });
        return true;
      }
      const targetRaw = tokens.slice(1).join('');
      const resolved = resolveInterfaceKey(next, targetRaw);
      if (!resolved) {
        next.terminalLines.push({
          kind: 'error',
          text: `% Invalid interface "${tokens.slice(1).join(' ')}". Available interfaces on ${next.hostname}: ${available}`,
        });
        return true;
      }
      next.mode = 'interface';
      next.selectedInterface = resolved;
      next.selectedVlan = null;
      next.selectedAcl = null;
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Entered Interface Config for ${next.interfaces[resolved].shortName} (${getCliPrompt(next)}).`,
      });
      return true;
    }

    if (cmd === 'vlan') {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a VLAN ID (1–4094), e.g. "vlan 10".',
        });
        return true;
      }
      const vid = Number(tokens[1]);
      if (!Number.isInteger(vid) || vid < 1 || vid > 4094) {
        next.terminalLines.push({
          kind: 'error',
          text: `% Invalid VLAN ID "${tokens[1]}" (must be a whole number from 1 to 4094).`,
        });
        return true;
      }
      const existed = Boolean(next.vlans[vid]);
      if (!existed) {
        next.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}`, active: true };
        markDirty();
      }
      next.mode = 'vlan';
      next.selectedVlan = vid;
      next.selectedInterface = null;
      next.selectedAcl = null;
      next.terminalLines.push({
        kind: existed ? 'info' : 'success',
        text: existed
          ? `Selected VLAN ${vid} (${next.vlans[vid].name}) — now in VLAN Config (${getCliPrompt(next)}). Type "name <label>" to rename or "exit".`
          : `✓ Created VLAN ${vid} — now in VLAN Config (${getCliPrompt(next)}). Type "name <label>" to name it, or "exit".`,
      });
      return true;
    }

    if (cmd === 'line') {
      const target = tokens[1]?.toLowerCase();
      if (target === 'vty') {
        next.mode = 'line-vty';
        next.selectedInterface = null;
        next.selectedVlan = null;
        next.selectedAcl = null;
        next.terminalLines.push({
          kind: 'success',
          text: `✓ Entered VTY Line Config (${getCliPrompt(next)}). Type "transport input ssh" or "login local".`,
        });
        return true;
      }
      if (matchesIosPrefix(target, 'console', 3)) {
        next.mode = 'line-console';
        next.selectedInterface = null;
        next.selectedVlan = null;
        next.selectedAcl = null;
        next.terminalLines.push({
          kind: 'success',
          text: `✓ Entered Console Line 0 Config (${getCliPrompt(next)}). Type "password <secret>" then "login".`,
        });
        return true;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Incomplete or invalid line command. Use "line console 0" (physical console) or "line vty 0 4" (SSH/Telnet).',
      });
      return true;
    }

    if (cmd === 'ip' && matchesIosPrefix(tokens[1], 'access-list', 3)) {
      if (!matchesIosPrefix(tokens[2], 'extended', 3) || !tokens[3]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Use: ip access-list extended <NAME> (e.g. "ip access-list extended VISITOR-ISOLATE").',
        });
        return true;
      }
      const aclName = tokens[3];
      const existed = Boolean(next.acls[aclName]);
      if (!existed) {
        next.acls[aclName] = [];
        markDirty();
      }
      next.mode = 'acl';
      next.selectedAcl = aclName;
      next.selectedInterface = null;
      next.selectedVlan = null;
      next.terminalLines.push({
        kind: existed ? 'info' : 'success',
        text: existed
          ? `Opened Extended ACL "${aclName}" (${getCliPrompt(next)}). Add "deny" or "permit" rules, or "exit".`
          : `✓ Created Extended ACL "${aclName}" (${getCliPrompt(next)}). Add "deny" or "permit" rules now.`,
      });
      return true;
    }

    return false;
  };

  // Helpful cross-mode coaching inside any configuration mode for common mistakes
  if (isConfigureTerminalTokens(tokens) || isConfCmd) {
    next.terminalLines.push({
      kind: 'info',
      text:
        next.mode === 'global-config'
          ? `Already in Global Config mode (${getCliPrompt(next)}). Enter a configuration command directly (or type "?" for help).`
          : `Already in configuration sub-mode (${getCliPrompt(next)}). Type "exit" to return to Global Config (${next.hostname}(config)#).`,
    });
    return next;
  }

  if (isShowCmd) {
    next.terminalLines.push({
      kind: 'error',
      text: `% Coach Tip: Inside config mode (${getCliPrompt(next)}), prefix show commands with "do" — e.g. "do ${trimmed}".`,
    });
    return next;
  }

  if (next.mode === 'global-config') {
    if (tryEnterSubmode()) return next;

    if (cmd === 'no' && tokens[1]?.toLowerCase() === 'ip' && matchesIosPrefix(tokens[2], 'access-list', 3)) {
      const aclName = tokens[4] ?? tokens[3];
      if (aclName && next.acls[aclName]) {
        delete next.acls[aclName];
        markDirty();
        next.terminalLines.push({ kind: 'info', text: `Removed access-list ${aclName}.` });
      } else {
        next.terminalLines.push({ kind: 'error', text: `% Access-list "${aclName ?? ''}" not found.` });
      }
      return next;
    }

    if (cmd === 'hostname') {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a hostname, e.g. "hostname CSDC-CORE-SW".',
        });
        return next;
      }
      next.hostname = tokens[1];
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Hostname updated to "${next.hostname}".`,
      });
      return next;
    }

    if (matchesIosPrefix(cmd, 'service', 4) && matchesIosPrefix(tokens[1], 'password-encryption', 8)) {
      next.servicePasswordEncryption = true;
      markDirty();
      next.terminalLines.push({ kind: 'success', text: '✓ Password encryption enabled.' });
      return next;
    }

    if (matchesIosPrefix(cmd, 'enable', 2)) {
      if (tokens[1]?.toLowerCase() === 'secret' && tokens[2]) {
        next.enableSecretSet = true;
        markDirty();
        next.terminalLines.push({ kind: 'success', text: '✓ Privileged enable secret configured.' });
        return next;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Incomplete command. In Global Config mode, set the privileged password with: enable secret <password>',
      });
      return next;
    }

    if (cmd === 'ip' && tokens[1]?.toLowerCase() === 'domain-name') {
      if (!tokens[2]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a domain name, e.g. "ip domain-name csdc.local".',
        });
        return next;
      }
      next.domainName = tokens[2];
      markDirty();
      next.terminalLines.push({ kind: 'success', text: `✓ Domain name set to ${tokens[2]}.` });
      return next;
    }

    if (cmd === 'crypto' && tokens[1]?.toLowerCase() === 'key' && tokens[2]?.toLowerCase() === 'generate') {
      next.rsaKeyGenerated = true;
      if (!next.sshVersion) next.sshVersion = 2;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: 'Generating 2048 bit RSA keys, keys will be non-exportable...\n[OK] SSH RSA keypair generated.',
      });
      return next;
    }

    if (cmd === 'ip' && tokens[1]?.toLowerCase() === 'ssh' && tokens[2]?.toLowerCase() === 'version') {
      const ver = Number(tokens[3]);
      if (ver === 2 || ver === 1) {
        next.sshVersion = ver;
        next.rsaKeyGenerated = true;
        markDirty();
        next.terminalLines.push({
          kind: ver === 2 ? 'success' : 'info',
          text: `✓ SSH version ${ver} configured.`,
        });
        return next;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Invalid SSH version. Use "ip ssh version 2".',
      });
      return next;
    }

    if (cmd === 'logging' && (tokens[1]?.toLowerCase() === 'host' || /^\d+\.\d+\.\d+\.\d+$/.test(tokens[1] ?? ''))) {
      const hostIp = tokens[1]?.toLowerCase() === 'host' ? tokens[2] : tokens[1];
      if (hostIp && /^\d+\.\d+\.\d+\.\d+$/.test(hostIp)) {
        next.syslogServer = hostIp;
        markDirty();
        next.terminalLines.push({
          kind: 'success',
          text: `✓ Syslog forwarding configured -> ${hostIp} (UDP/514).`,
        });
        return next;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Incomplete/invalid syslog IP. Example: "logging host 10.40.1.30".',
      });
      return next;
    }

    if (cmd === 'ntp' && tokens[1]?.toLowerCase() === 'server') {
      if (!tokens[2]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify an NTP server IP, e.g. "ntp server 10.40.1.30".',
        });
        return next;
      }
      next.ntpServer = tokens[2];
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ NTP clock synchronisation configured -> ${tokens[2]}.`,
      });
      return next;
    }

    // Support numbered Extended ACL syntax: access-list 100 deny tcp any any eq 3389
    if (cmd === 'access-list' && tokens[1] && /^\d+$/.test(tokens[1])) {
      const aclName = tokens[1];
      const rule = parseAclRuleTokens(tokens.slice(2));
      if (!rule) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Invalid ACL syntax. Example: access-list 100 deny tcp any any eq 3389',
        });
        return next;
      }
      if (!next.acls[aclName]) next.acls[aclName] = [];
      next.acls[aclName].push(rule);
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Added rule to ACL ${aclName}: ${rule.action} ${rule.protocol} ${rule.source} ${rule.destination}${
          rule.port ? ` eq ${rule.port}` : ''
        }`,
      });
      return next;
    }

    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from config mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }
    if (
      matchesIosPrefix(cmd, 'switchport', 2) ||
      matchesIosPrefix(cmd, 'shutdown', 3) ||
      (cmd === 'ip' && matchesIosPrefix(tokens[1], 'access-group', 8))
    ) {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: "${trimmed}" is an interface command. Enter an interface first (e.g. "int gi0/0" or "int fa0/1").`,
      });
      return next;
    }
    if (cmd === 'name') {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: "${trimmed}" is a VLAN command. Enter a VLAN first (e.g. "vlan 10"), then run "${trimmed}".`,
      });
      return next;
    }
    if (matchesIosPrefix(cmd, 'password', 4)) {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: Enter Console Line mode first with "line console 0", then run "${trimmed}". (Or use "enable secret <pass>" for privileged password.)`,
      });
      return next;
    }
    if (matchesIosPrefix(cmd, 'transport', 4) || cmd === 'login') {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: Enter line mode first ("line vty 0 4" for SSH, or "line console 0" for console), then run "${trimmed}".`,
      });
      return next;
    }
    if (cmd === 'deny' || cmd === 'permit') {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: Open an Extended ACL first (e.g. "ip access-list extended WAN-IN"), then add "${trimmed}".`,
      });
      return next;
    }

    next.terminalLines.push({
      kind: 'error',
      text: `% Unrecognised global config command "${trimmed}". Type "?" to see valid commands in ${getCliPrompt(next)}.`,
    });
    return next;
  }

  // VLAN Config Mode
  if (next.mode === 'vlan' && next.selectedVlan !== null) {
    if (tryEnterSubmode()) return next;
    if (cmd === 'name') {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify a VLAN label, e.g. "name BoxOffice".',
        });
        return next;
      }
      next.vlans[next.selectedVlan].name = tokens.slice(1).join('-');
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ VLAN ${next.selectedVlan} named "${next.vlans[next.selectedVlan].name}".`,
      });
      return next;
    }
    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from VLAN mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }
    next.terminalLines.push({
      kind: 'error',
      text: `% Invalid command "${trimmed}" in VLAN ${next.selectedVlan} mode. Use "name <label>", jump to another "vlan <id>" / "int <port>", or type "exit".`,
    });
    return next;
  }

  // Line VTY Mode
  if (next.mode === 'line-vty') {
    if (tryEnterSubmode()) return next;
    if (matchesIosPrefix(cmd, 'transport', 4) && matchesIosPrefix(tokens[1], 'input', 2)) {
      const arg = tokens.slice(2).join(' ').toLowerCase();
      if (arg === 'ssh') {
        next.vtyTransport = 'ssh';
        markDirty();
        next.terminalLines.push({
          kind: 'success',
          text: '✓ VTY 0-4 transport restricted to SSH only (Telnet disabled).',
        });
        return next;
      }
      if (arg === 'telnet') {
        next.vtyTransport = 'telnet';
        markDirty();
        next.terminalLines.push({ kind: 'info', text: 'VTY 0-4 transport set to Telnet.' });
        return next;
      }
      if (arg === 'all' || arg === 'telnet ssh' || arg === 'ssh telnet') {
        next.vtyTransport = 'telnet ssh';
        markDirty();
        next.terminalLines.push({ kind: 'info', text: 'VTY 0-4 transport set to Telnet + SSH.' });
        return next;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Invalid transport input value. Use "transport input ssh" (recommended), "telnet", or "all".',
      });
      return next;
    }
    if (cmd === 'login' && tokens[1]?.toLowerCase() === 'local') {
      next.vtyLoginLocal = true;
      markDirty();
      next.terminalLines.push({ kind: 'success', text: '✓ VTY local credential authentication enabled.' });
      return next;
    }
    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from line-vty mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }
    next.terminalLines.push({
      kind: 'error',
      text: `% Invalid command "${trimmed}" in line-vty mode. Use "transport input ssh", "login local", or "exit".`,
    });
    return next;
  }

  // Line Console 0 Mode
  if (next.mode === 'line-console') {
    if (tryEnterSubmode()) return next;
    if (matchesIosPrefix(cmd, 'password', 4)) {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Provide a console password, e.g. "password RackLock26".',
        });
        return next;
      }
      next.consolePasswordSet = true;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: '✓ Console 0 password configured. Now run "login" to enforce the password prompt on console access.',
      });
      return next;
    }
    if (cmd === 'login') {
      next.consoleLoginEnabled = true;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: '✓ Console 0 login authentication enabled.',
      });
      return next;
    }
    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from console line mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }
    next.terminalLines.push({
      kind: 'error',
      text: `% Invalid command "${trimmed}" in line console 0 mode. Use "password <secret>", "login", or "exit".`,
    });
    return next;
  }

  // Extended Named ACL Mode
  if (next.mode === 'acl' && next.selectedAcl) {
    if (tryEnterSubmode()) return next;
    if (cmd === 'no') {
      const ruleToRemove = parseAclRuleTokens(tokens.slice(1));
      if (ruleToRemove) {
        const before = next.acls[next.selectedAcl].length;
        next.acls[next.selectedAcl] = next.acls[next.selectedAcl].filter(
          (r) =>
            !(
              r.action === ruleToRemove.action &&
              r.protocol === ruleToRemove.protocol &&
              r.source === ruleToRemove.source &&
              r.destination === ruleToRemove.destination &&
              r.port === ruleToRemove.port
            )
        );
        if (next.acls[next.selectedAcl].length < before) {
          markDirty();
          next.terminalLines.push({ kind: 'info', text: 'Matching ACL rule removed.' });
          return next;
        }
      }
      next.terminalLines.push({ kind: 'error', text: '% No matching ACL rule found to remove.' });
      return next;
    }

    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from ACL mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }

    const rule = parseAclRuleTokens(tokens);
    if (rule) {
      next.acls[next.selectedAcl].push(rule);
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ ACL ${next.selectedAcl}: added "${rule.action} ${rule.protocol} ${rule.source} ${rule.destination}${
          rule.port ? ` eq ${rule.port}` : ''
        }"`,
      });
      return next;
    }
    next.terminalLines.push({
      kind: 'error',
      text: `% Invalid ACL rule "${trimmed}". Examples: "deny ip 10.40.40.0 0.0.0.255 10.40.10.0 0.0.0.255", "deny tcp any any eq 3389", or "permit ip any any".`,
    });
    return next;
  }

  // Interface Config Mode
  if (next.mode === 'interface' && next.selectedInterface) {
    if (tryEnterSubmode()) return next;
    const iface = next.interfaces[next.selectedInterface];

    if (matchesIosPrefix(cmd, 'shutdown', 3)) {
      iface.shutdown = true;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `%LINK-5-CHANGED: Interface ${iface.shortName}, changed state to administratively down.`,
      });
      return next;
    }

    if (cmd === 'no' && matchesIosPrefix(tokens[1], 'shutdown', 3)) {
      iface.shutdown = false;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `%LINK-3-UPDOWN: Interface ${iface.shortName}, changed state to up.`,
      });
      return next;
    }

    if (matchesIosPrefix(cmd, 'description', 4)) {
      if (!tokens[1]) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Provide a description, e.g. "description Box Office Uplink".',
        });
        return next;
      }
      iface.description = tokens.slice(1).join(' ');
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ ${iface.shortName} description updated to "${iface.description}".`,
      });
      return next;
    }

    if (matchesIosPrefix(cmd, 'switchport', 2)) {
      const sub = tokens[1]?.toLowerCase();
      if (matchesIosPrefix(sub, 'mode', 2)) {
        const modeVal = tokens[2]?.toLowerCase();
        if (matchesIosPrefix(modeVal, 'access', 3) || matchesIosPrefix(modeVal, 'trunk', 2)) {
          iface.switchportMode = matchesIosPrefix(modeVal, 'trunk', 2) ? 'trunk' : 'access';
          markDirty();
          next.terminalLines.push({
            kind: 'success',
            text: `✓ ${iface.shortName} set to switchport mode ${iface.switchportMode}.`,
          });
          return next;
        }
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete/invalid switchport mode. Use "switchport mode access" or "switchport mode trunk".',
        });
        return next;
      }
      if (matchesIosPrefix(sub, 'access', 3) && matchesIosPrefix(tokens[2], 'vlan', 2)) {
        if (!tokens[3]) {
          next.terminalLines.push({
            kind: 'error',
            text: '% Incomplete command. Specify a VLAN ID, e.g. "switchport access vlan 10".',
          });
          return next;
        }
        const vid = Number(tokens[3]);
        if (!Number.isInteger(vid) || vid < 1 || vid > 4094) {
          next.terminalLines.push({ kind: 'error', text: '% Invalid VLAN ID (must be 1–4094).' });
          return next;
        }
        if (!next.vlans[vid]) {
          next.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}`, active: true };
        }
        iface.switchportMode = 'access';
        iface.accessVlan = vid;
        markDirty();
        next.terminalLines.push({
          kind: 'success',
          text: `✓ ${iface.shortName} assigned to access VLAN ${vid} (${next.vlans[vid].name}).`,
        });
        return next;
      }
      if (matchesIosPrefix(sub, 'port-security', 6)) {
        iface.portSecurityEnabled = true;
        if (!iface.portSecurityMax) iface.portSecurityMax = 1;
        if (!iface.portSecurityViolation) iface.portSecurityViolation = 'shutdown';
        const opt = tokens[2]?.toLowerCase();
        if (matchesIosPrefix(opt, 'maximum', 3) && tokens[3]) {
          const max = Number(tokens[3]);
          if (Number.isInteger(max) && max >= 1 && max <= 16) {
            iface.portSecurityMax = max;
          }
        } else if (matchesIosPrefix(opt, 'violation', 3) && tokens[3]) {
          const v = tokens[3].toLowerCase();
          if (v === 'shutdown' || v === 'restrict' || v === 'protect') {
            iface.portSecurityViolation = v;
          }
        } else if (matchesIosPrefix(opt, 'mac-address', 3) && matchesIosPrefix(tokens[3], 'sticky', 2)) {
          iface.portSecuritySticky = true;
        }
        markDirty();
        next.terminalLines.push({
          kind: 'success',
          text: `✓ Port-security active on ${iface.shortName} (max ${iface.portSecurityMax}, violation ${iface.portSecurityViolation}${iface.portSecuritySticky ? ', sticky MAC' : ''}).`,
        });
        return next;
      }
      next.terminalLines.push({
        kind: 'error',
        text: '% Incomplete/invalid switchport command. Try: "switchport mode access", "switchport access vlan <id>", or "switchport port-security".',
      });
      return next;
    }

    if (cmd === 'ip' && matchesIosPrefix(tokens[1], 'access-group', 8)) {
      const aclName = tokens[2];
      const dir = tokens[3]?.toLowerCase();
      if (!aclName || !dir) {
        next.terminalLines.push({
          kind: 'error',
          text: '% Incomplete command. Specify ACL name and direction: "ip access-group <ACL-NAME> <in|out>".',
        });
        return next;
      }
      if (dir !== 'in' && dir !== 'out') {
        next.terminalLines.push({ kind: 'error', text: '% Direction must be "in" or "out".' });
        return next;
      }
      if (dir === 'in') iface.inboundAcl = aclName;
      else iface.outboundAcl = aclName;
      markDirty();
      next.terminalLines.push({
        kind: 'success',
        text: `✓ Applied ACL "${aclName}" (${dir}) on ${iface.shortName}.`,
      });
      return next;
    }

    if (cmd === 'no' && tokens[1]?.toLowerCase() === 'ip' && matchesIosPrefix(tokens[2], 'access-group', 8)) {
      const dir = tokens[4]?.toLowerCase() ?? tokens[3]?.toLowerCase();
      if (dir === 'out') iface.outboundAcl = undefined;
      else iface.inboundAcl = undefined;
      markDirty();
      next.terminalLines.push({ kind: 'info', text: `Removed ACL binding from ${iface.shortName}.` });
      return next;
    }

    if (isSaveCmd || cmd === 'copy') {
      next.terminalLines.push({
        kind: 'error',
        text: '% Coach Tip: To save from interface mode, type "end" then "wr" — or run "do wr".',
      });
      return next;
    }
    if (
      (cmd === 'ip' && (tokens[1]?.toLowerCase() === 'ssh' || tokens[1]?.toLowerCase() === 'domain-name')) ||
      matchesIosPrefix(cmd, 'service', 4) ||
      matchesIosPrefix(cmd, 'enable', 2) ||
      cmd === 'logging' ||
      cmd === 'ntp'
    ) {
      next.terminalLines.push({
        kind: 'error',
        text: `% Coach Tip: "${trimmed}" is a Global Config command. Type "exit" first to leave interface mode, then run it again.`,
      });
      return next;
    }

    next.terminalLines.push({
      kind: 'error',
      text: `% Invalid interface command "${trimmed}" on ${iface.shortName}. Type "?" for valid interface commands.`,
    });
    return next;
  }

  return next;
}

export function getLabBand(percent: number): TLevelBand {
  if (percent >= 80) return 3;
  if (percent >= 60) return 2;
  if (percent >= 40) return 1;
  return 0;
}

export function evaluatePacketLab(
  blueprint: PacketLabBlueprint,
  devices: Record<string, LabDeviceState>
): PacketLabEvaluation {
  const objectives: LabObjectiveResult[] = blueprint.objectives.map((obj) => {
    const res = obj.check(devices);
    return {
      id: obj.id,
      title: obj.title,
      deviceId: obj.deviceId,
      deviceHostname: obj.deviceHostname,
      points: obj.points,
      earned: res.met ? obj.points : 0,
      met: res.met,
      detail: res.detail,
    };
  });

  const probes: PacketProbeResult[] = blueprint.probes.map((probe) => {
    const res = probe.evaluate(devices);
    return {
      probeId: probe.id,
      title: probe.title,
      category: probe.category,
      sourceLabel: probe.sourceLabel,
      destinationLabel: probe.destinationLabel,
      protocol: probe.protocol,
      port: probe.port,
      expectedOutcome: probe.expectedOutcome,
      actualOutcome: res.actualOutcome,
      passed: res.actualOutcome === probe.expectedOutcome,
      pathNodeIds: probe.pathNodeIds,
      stoppedAtNodeId: res.stoppedAtNodeId,
      traceDetail: res.traceDetail,
    };
  });

  const objectivesMetCount = objectives.filter((o) => o.met).length;
  const probesPassedCount = probes.filter((p) => p.passed).length;

  // Objective points represent full practical score (already gated by security + continuity behavior)
  const rawEarned = objectives.reduce((sum, o) => sum + o.earned, 0);
  const pointsEarned = Math.min(blueprint.maxPoints, rawEarned);
  const percent =
    blueprint.maxPoints > 0 ? Math.round((pointsEarned / blueprint.maxPoints) * 100) : 0;

  const commandTranscript: string[] = [];
  let totalCommandsRun = 0;
  for (const dev of Object.values(devices)) {
    totalCommandsRun += dev.commandHistory.length;
    if (dev.commandHistory.length > 0) {
      commandTranscript.push(`[${dev.hostname}] ${dev.commandHistory.join(' ; ')}`);
    }
  }

  return {
    objectives,
    probes,
    objectivesMetCount,
    totalObjectives: objectives.length,
    probesPassedCount,
    totalProbes: probes.length,
    pointsEarned,
    maxPoints: blueprint.maxPoints,
    percent,
    band: getLabBand(percent),
    totalCommandsRun,
    commandTranscript,
  };
}
