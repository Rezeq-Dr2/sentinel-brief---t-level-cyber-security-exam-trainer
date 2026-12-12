import {
  CliMode,
  evaluateAclAgainstPacket,
  GuidedCliStep,
  LabDeviceState,
  PacketLabBlueprint,
} from './packetLabEngine';

const ALL_CONFIG_MODES: CliMode[] = ['global-config', 'interface', 'vlan', 'line-vty', 'acl'];

function inConfigMode(d: LabDeviceState): boolean {
  return d.mode !== 'user' && d.mode !== 'privileged';
}

function hasAnyAclRule(
  d: LabDeviceState,
  action: 'permit' | 'deny',
  protocol: 'tcp' | 'udp' | 'ip' | 'icmp',
  port?: number
): boolean {
  return Object.values(d.acls).some((rules) =>
    rules.some((r) => r.action === action && r.protocol === protocol && r.port === port)
  );
}

const STEP_ENABLE: GuidedCliStep = {
  command: 'enable',
  explanation: 'Switch from read-only User mode (>) to Privileged EXEC mode (#).',
  validModes: ['user'],
  isDone: (d) => d.mode !== 'user',
};

const STEP_CONF_T: GuidedCliStep = {
  command: 'conf t',
  explanation: 'Enter Global Configuration mode (config)# so you can change device settings.',
  validModes: ['privileged'],
  isDone: (d) => inConfigMode(d),
};

const STEP_END_FOR_SAVE: GuidedCliStep = {
  command: 'end',
  explanation: 'Exit configuration mode back to Privileged EXEC (#) so you can save.',
  validModes: ALL_CONFIG_MODES,
  isDone: (d) => d.configSaved || d.mode === 'privileged',
};

const STEP_SAVE_WR: GuidedCliStep = {
  command: 'wr',
  explanation: 'Save running-config to startup-config (NVRAM) so changes survive a reboot.',
  validModes: ['privileged'],
  isDone: (d) => d.configSaved,
};

function createBaseDevice(
  partial: Omit<
    LabDeviceState,
    'mode' | 'selectedInterface' | 'selectedVlan' | 'selectedAcl' | 'commandHistory' | 'terminalLines'
  >
): LabDeviceState {
  return {
    ...partial,
    mode: 'user',
    selectedInterface: null,
    selectedVlan: null,
    selectedAcl: null,
    commandHistory: [],
    terminalLines: [
      {
        kind: 'info',
        text: `Connected to ${partial.hostname} (${partial.role}) via Console.\nType "enable" then "conf t" to configure, or "?" for available Cisco IOS commands.`,
      },
    ],
  };
}

function hasBlockingAclAndContinuity(
  dev: LabDeviceState,
  ifaceKey: string,
  blockedPackets: { protocol: 'tcp' | 'udp' | 'icmp'; port?: number; destinationIp?: string }[],
  permittedPackets: { protocol: 'tcp' | 'udp' | 'icmp'; port?: number; destinationIp?: string }[]
): { blockedOk: boolean; continuityOk: boolean; detail: string } {
  for (const bp of blockedPackets) {
    const res = evaluateAclAgainstPacket(dev, ifaceKey, 'in', bp);
    if (res.permitted) {
      return {
        blockedOk: false,
        continuityOk: true,
        detail: `Traffic on ${bp.protocol.toUpperCase()}/${bp.port ?? '*'} is still permitted inbound on ${dev.interfaces[ifaceKey]?.shortName}.`,
      };
    }
  }
  for (const pp of permittedPackets) {
    const res = evaluateAclAgainstPacket(dev, ifaceKey, 'in', pp);
    if (!res.permitted) {
      return {
        blockedOk: true,
        continuityOk: false,
        detail: `Legitimate ${pp.protocol.toUpperCase()}/${pp.port ?? '*'} traffic is being blocked (${res.matchedRule ?? 'ACL deny'}) — add an explicit permit rule!`,
      };
    }
  }
  return {
    blockedOk: true,
    continuityOk: true,
    detail: `Inbound ACL "${dev.interfaces[ifaceKey]?.inboundAcl}" blocks attack ports while preserving business traffic.`,
  };
}

const MERIDIAN_LAB: PacketLabBlueprint = {
  scenarioId: 'meridian-healthcare',
  labTitle: 'Meridian Diagnostics · Practical Network & CLI Hardening Lab',
  labSubtitle:
    'Harden the perimeter router, segment Clinical Lab OT from Guest Wi-Fi on the switch, lock down Corridor B ports, and isolate the Backup Vault.',
  maxPoints: 60,
  devices: [
    createBaseDevice({
      id: 'mdg-rtr',
      hostname: 'MDG-EDGE-RTR',
      role: 'Edge Router & Perimeter ACL',
      kind: 'router',
      x: 38,
      y: 26,
      vlans: {},
      interfaces: {
        'Gi0/0': {
          name: 'GigabitEthernet0/0',
          shortName: 'Gi0/0',
          description: 'WAN Uplink (Internet / NHS VPN)',
          ipAddress: '198.51.100.12',
          subnetMask: '255.255.255.248',
          shutdown: false,
        },
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'Core LAN Transit',
          ipAddress: '10.20.1.1',
          subnetMask: '255.255.255.0',
          shutdown: false,
        },
      },
      acls: {},
      domainName: null,
      rsaKeyGenerated: false,
      sshVersion: null,
      vtyTransport: 'telnet',
      vtyLoginLocal: false,
      servicePasswordEncryption: false,
      enableSecretSet: false,
      syslogServer: '10.20.99.5',
      ntpServer: '10.20.99.5',
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'mdg-sw',
      hostname: 'MDG-LAB-SW1',
      role: 'Manchester Lab & Corridor Switch',
      kind: 'switch',
      x: 56,
      y: 66,
      vlans: {
        1: { name: 'default', active: true },
        10: { name: 'Corp-Flat-LAN', active: true },
      },
      interfaces: {
        'Fa0/1': {
          name: 'FastEthernet0/1',
          shortName: 'Fa0/1',
          description: 'Pathology Analyser OT Trunk',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
        'Fa0/2': {
          name: 'FastEthernet0/2',
          shortName: 'Fa0/2',
          description: 'Clinic Guest Wi-Fi AP',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
        'Fa0/24': {
          name: 'FastEthernet0/24',
          shortName: 'Fa0/24',
          description: 'Unused Patch Port (HQ Corridor B)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
      },
      acls: {},
      domainName: 'meridiandiag.local',
      rsaKeyGenerated: true,
      sshVersion: 2,
      vtyTransport: 'ssh',
      vtyLoginLocal: true,
      servicePasswordEncryption: true,
      enableSecretSet: true,
      syslogServer: '10.20.99.5',
      ntpServer: '10.20.99.5',
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'mdg-bkp',
      hostname: 'MDG-BKP-FW',
      role: 'Backup Vault Gateway',
      kind: 'firewall',
      x: 72,
      y: 26,
      vlans: {},
      interfaces: {
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'LAN Ingress to Storage VLAN 40',
          ipAddress: '10.20.40.1',
          subnetMask: '255.255.255.0',
          shutdown: false,
        },
      },
      acls: {},
      domainName: 'meridiandiag.local',
      rsaKeyGenerated: true,
      sshVersion: 2,
      vtyTransport: 'ssh',
      vtyLoginLocal: true,
      servicePasswordEncryption: true,
      enableSecretSet: true,
      syslogServer: '10.20.99.5',
      ntpServer: '10.20.99.5',
      configSaved: false,
      dirtySinceSave: false,
    }),
  ],
  endpoints: [
    {
      id: 'ep-wan',
      label: 'Internet / WAN',
      sublabel: 'TCP 23/445/443',
      kind: 'attacker',
      x: 15,
      y: 26,
      connectedDeviceId: 'mdg-rtr',
      connectedInterface: 'Gi0/0',
    },
    {
      id: 'ep-ot',
      label: 'Lab OT Analyser',
      sublabel: 'Fa0/1 · VLAN 20',
      kind: 'server',
      x: 28,
      y: 84,
      connectedDeviceId: 'mdg-sw',
      connectedInterface: 'Fa0/1',
    },
    {
      id: 'ep-guest',
      label: 'Clinic Guest Wi-Fi',
      sublabel: 'Fa0/2 · VLAN 30',
      kind: 'endpoint',
      x: 74,
      y: 84,
      connectedDeviceId: 'mdg-sw',
      connectedInterface: 'Fa0/2',
    },
    {
      id: 'ep-vault',
      label: 'Backup Vault NAS',
      sublabel: '10.20.40.15',
      kind: 'server',
      x: 84,
      y: 56,
      connectedDeviceId: 'mdg-bkp',
      connectedInterface: 'Gi0/1',
    },
  ],
  links: [
    { from: 'ep-wan', to: 'mdg-rtr', label: 'Gi0/0' },
    { from: 'mdg-rtr', to: 'mdg-sw', label: 'Core LAN' },
    { from: 'mdg-rtr', to: 'mdg-bkp', label: 'Storage Link' },
    { from: 'mdg-sw', to: 'ep-ot', label: 'Fa0/1' },
    { from: 'mdg-sw', to: 'ep-guest', label: 'Fa0/2' },
    { from: 'mdg-bkp', to: 'ep-vault', label: 'VLAN 40' },
  ],
  objectives: [
    {
      id: 'obj-mdg-vlan',
      title: 'Segment Clinical OT (VLAN 20) & Guest Wi-Fi (VLAN 30)',
      deviceId: 'mdg-sw',
      deviceHostname: 'MDG-LAB-SW1',
      points: 12,
      brief:
        'Create VLAN 20 and VLAN 30 on MDG-LAB-SW1, assign Fa0/1 (Lab OT) to access VLAN 20, and assign Fa0/2 (Guest Wi-Fi) to access VLAN 30.',
      studyHint:
        'On MDG-LAB-SW1: en → conf t → vlan 20 → name Clinical-OT → vlan 30 → name Guest-WiFi → int fa0/1 → sw mode access → sw access vlan 20 → int fa0/2 → sw mode access → sw access vlan 30',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'vlan 20',
          explanation: 'Create VLAN 20 to isolate Clinical Lab OT analysers.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[20]),
        },
        {
          command: 'name Clinical-OT',
          explanation: 'Give VLAN 20 a clear name so engineers recognise it in "show vlan brief".',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[20]?.name !== undefined && d.vlans[20].name !== 'VLAN0020',
        },
        {
          command: 'vlan 30',
          explanation: 'Create VLAN 30 for Clinic Guest Wi-Fi traffic.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[30]),
        },
        {
          command: 'name Guest-WiFi',
          explanation: 'Label VLAN 30 clearly for audit traceability.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[30]?.name !== undefined && d.vlans[30].name !== 'VLAN0030',
        },
        {
          command: 'int fa0/1',
          explanation: 'Select FastEthernet0/1 (the Pathology OT Analyser port).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/1']?.accessVlan === 20 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport access vlan 20',
          explanation: 'Assign Fa0/1 into isolated Clinical OT VLAN 20.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/1']?.accessVlan === 20,
        },
        {
          command: 'int fa0/2',
          explanation: 'Select FastEthernet0/2 (the Guest Wi-Fi Access Point port).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/2']?.accessVlan === 30 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/2'),
        },
        {
          command: 'switchport access vlan 30',
          explanation: 'Move Guest Wi-Fi into VLAN 30 so guests cannot reach Clinical OT at Layer 2.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/2']?.accessVlan === 30,
        },
      ],
      check: (devices) => {
        const sw = devices['mdg-sw'];
        const fa1 = sw.interfaces['Fa0/1'];
        const fa2 = sw.interfaces['Fa0/2'];
        const ok =
          Boolean(sw.vlans[20]) &&
          Boolean(sw.vlans[30]) &&
          fa1?.accessVlan === 20 &&
          fa2?.accessVlan === 30;
        return {
          met: ok,
          detail: ok
            ? 'Fa0/1 isolated in VLAN 20 and Fa0/2 isolated in VLAN 30.'
            : `Currently Fa0/1=VLAN ${fa1?.accessVlan ?? '?'} and Fa0/2=VLAN ${fa2?.accessVlan ?? '?'} (both must be split into VLAN 20 and VLAN 30).`,
        };
      },
    },
    {
      id: 'obj-mdg-portsec',
      title: 'Hardening Physical Ports (Port-Security + Unused Port Shutdown)',
      deviceId: 'mdg-sw',
      deviceHostname: 'MDG-LAB-SW1',
      points: 12,
      brief:
        'Enable switchport port-security on Fa0/1 AND administratively shut down the exposed Corridor B unused port Fa0/24.',
      studyHint:
        'On MDG-LAB-SW1: int fa0/1 → switchport port-security → int fa0/24 → shutdown',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'int fa0/1',
          explanation: 'Select active clinical port Fa0/1 to protect against rogue MAC spoofing.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled) ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport port-security',
          explanation: 'Lock Fa0/1 to authorised MAC addresses so unauthorised laptops are blocked.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled),
        },
        {
          command: 'int fa0/24',
          explanation: 'Select unused Corridor B wall patch port Fa0/24.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Fa0/24']?.shutdown) ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/24'),
        },
        {
          command: 'shutdown',
          explanation: 'Administratively disable Fa0/24 so nobody can plug a rogue device into it.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Fa0/24']?.shutdown),
        },
      ],
      check: (devices) => {
        const sw = devices['mdg-sw'];
        const p1 = Boolean(sw.interfaces['Fa0/1']?.portSecurityEnabled);
        const p24 = Boolean(sw.interfaces['Fa0/24']?.shutdown);
        const ok = p1 && p24;
        return {
          met: ok,
          detail: ok
            ? 'Fa0/1 port-security enabled and unused Fa0/24 shut down.'
            : `Missing: ${!p1 ? 'port-security on Fa0/1' : ''}${!p1 && !p24 ? ' & ' : ''}${!p24 ? 'shutdown on Fa0/24' : ''}.`,
        };
      },
    },
    {
      id: 'obj-mdg-ssh',
      title: 'Disable Telnet & Enforce SSHv2 Management Plane',
      deviceId: 'mdg-rtr',
      deviceHostname: 'MDG-EDGE-RTR',
      points: 12,
      brief:
        'On MDG-EDGE-RTR, enforce SSH version 2, restrict line vty 0 4 to transport input ssh, and enable service password-encryption.',
      studyHint:
        'On MDG-EDGE-RTR: en → conf t → ip ssh version 2 → service password-encryption → line vty 0 4 → transport input ssh',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip ssh version 2',
          explanation: 'Enforce encrypted SSHv2 instead of legacy/unencrypted remote admin protocols.',
          validModes: ['global-config'],
          isDone: (d) => d.sshVersion === 2,
        },
        {
          command: 'service password-encryption',
          explanation: 'Obfuscate plaintext passwords stored inside the running configuration.',
          validModes: ['global-config'],
          isDone: (d) => d.servicePasswordEncryption,
        },
        {
          command: 'line vty 0 4',
          explanation: 'Enter virtual terminal (VTY) remote login lines 0 through 4.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.vtyTransport === 'ssh' || d.mode === 'line-vty',
        },
        {
          command: 'transport input ssh',
          explanation: 'Disable cleartext Telnet completely and accept SSH connections only.',
          validModes: ['line-vty'],
          isDone: (d) => d.vtyTransport === 'ssh',
        },
      ],
      check: (devices) => {
        const rtr = devices['mdg-rtr'];
        const ok =
          rtr.sshVersion === 2 &&
          rtr.vtyTransport === 'ssh' &&
          rtr.servicePasswordEncryption;
        return {
          met: ok,
          detail: ok
            ? 'SSHv2 enforced, Telnet disabled on VTY 0-4, and password-encryption active.'
            : `Check: SSHv2 (${rtr.sshVersion === 2 ? 'OK' : 'missing'}), VTY transport (${rtr.vtyTransport}), password-encryption (${rtr.servicePasswordEncryption ? 'OK' : 'off'}).`,
        };
      },
    },
    {
      id: 'obj-mdg-wanacl',
      title: 'Apply Perimeter ACL Blocking WAN Telnet (23) & SMB (445)',
      deviceId: 'mdg-rtr',
      deviceHostname: 'MDG-EDGE-RTR',
      points: 12,
      brief:
        'Create an Extended ACL on MDG-EDGE-RTR denying TCP 23 and TCP 445 while permitting TCP 443 (HTTPS/VPN), and bind it inbound on Gi0/0.',
      studyHint:
        'On MDG-EDGE-RTR: ip access-list extended WAN-IN → deny tcp any any eq 23 → deny tcp any any eq 445 → permit tcp any any eq 443 → int gi0/0 → ip access-group WAN-IN in',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip access-list extended WAN-IN',
          explanation: 'Create a named Extended ACL called WAN-IN and enter ACL rule mode.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny tcp any any eq 23',
          explanation: 'Drop inbound WAN Telnet (TCP port 23) attacks.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 23),
        },
        {
          command: 'deny tcp any any eq 445',
          explanation: 'Drop inbound WAN SMB (TCP port 445) ransomware probes.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 445),
        },
        {
          command: 'permit tcp any any eq 443',
          explanation: 'Explicitly allow Clinician HTTPS/VPN (TCP 443) so Cisco implicit deny does not cause an outage.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'permit', 'tcp', 443),
        },
        {
          command: 'int gi0/0',
          explanation: 'Select the external Internet/WAN interface GigabitEthernet0/0.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/0']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/0'),
        },
        {
          command: 'ip access-group WAN-IN in',
          explanation: 'Activate WAN-IN on incoming ("in") traffic entering Gi0/0.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/0']?.inboundAcl),
        },
      ],
      check: (devices) => {
        const rtr = devices['mdg-rtr'];
        const res = hasBlockingAclAndContinuity(
          rtr,
          'Gi0/0',
          [
            { protocol: 'tcp', port: 23 },
            { protocol: 'tcp', port: 445 },
          ],
          [{ protocol: 'tcp', port: 443 }]
        );
        return { met: res.blockedOk && res.continuityOk, detail: res.detail };
      },
    },
    {
      id: 'obj-mdg-bkp',
      title: 'Block Writable SMB (445) to Backup Vault & Save Configs',
      deviceId: 'mdg-bkp',
      deviceHostname: 'MDG-BKP-FW',
      points: 12,
      brief:
        'On MDG-BKP-FW, bind an inbound ACL on Gi0/1 denying TCP 445 (SMB) while permitting TCP 443 (Immutable Backup Sync), and save config with "wr" on MDG-BKP-FW.',
      studyHint:
        'On MDG-BKP-FW: en → conf t → ip access-list extended BKP-IN → deny tcp any any eq 445 → permit tcp any any eq 443 → int gi0/1 → ip access-group BKP-IN in → end → wr',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip access-list extended BKP-IN',
          explanation: 'Create a named Extended ACL called BKP-IN to guard the Backup Vault.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny tcp any any eq 445',
          explanation: 'Block ransomware SMB (TCP 445) from reaching the backup storage.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 445),
        },
        {
          command: 'permit tcp any any eq 443',
          explanation: 'Permit encrypted HTTPS (TCP 443) immutable backup synchronisation.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'permit', 'tcp', 443),
        },
        {
          command: 'int gi0/1',
          explanation: 'Select Gi0/1 (the LAN ingress interface to Storage VLAN 40).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/1']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/1'),
        },
        {
          command: 'ip access-group BKP-IN in',
          explanation: 'Apply BKP-IN inbound on Gi0/1 so the rules take effect immediately.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/1']?.inboundAcl),
        },
        STEP_END_FOR_SAVE,
        STEP_SAVE_WR,
      ],
      check: (devices) => {
        const bkp = devices['mdg-bkp'];
        const res = hasBlockingAclAndContinuity(
          bkp,
          'Gi0/1',
          [{ protocol: 'tcp', port: 445, destinationIp: '10.20.40.15' }],
          [{ protocol: 'tcp', port: 443, destinationIp: '10.20.40.15' }]
        );
        const ok = res.blockedOk && res.continuityOk && bkp.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'SMB 445 blocked to Backup Vault, HTTPS sync permitted, and startup-config saved.'
            : !res.blockedOk || !res.continuityOk
            ? res.detail
            : 'ACL works, but configuration is unsaved — run "wr" or "copy run start" on MDG-BKP-FW.',
        };
      },
    },
  ],
  probes: [
    {
      id: 'p-mdg-telnet',
      title: 'Attacker WAN → Edge Router Telnet (TCP 23)',
      category: 'security',
      sourceId: 'ep-wan',
      sourceLabel: 'WAN Attacker',
      destinationId: 'mdg-rtr',
      destinationLabel: 'MDG-EDGE-RTR',
      protocol: 'tcp',
      port: 23,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['ep-wan', 'mdg-rtr'],
      evaluate: (devices) => {
        const rtr = devices['mdg-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/0', 'in', { protocol: 'tcp', port: 23 });
        if (!acl.permitted) {
          return {
            actualOutcome: 'BLOCKED',
            stoppedAtNodeId: 'mdg-rtr',
            traceDetail: `Dropped at MDG-EDGE-RTR Gi0/0 inbound ACL ${acl.aclName ?? ''} (${acl.matchedRule}).`,
          };
        }
        if (rtr.vtyTransport === 'ssh') {
          return {
            actualOutcome: 'BLOCKED',
            stoppedAtNodeId: 'mdg-rtr',
            traceDetail: 'Connection refused by MDG-EDGE-RTR VTY 0-4 (transport input ssh only).',
          };
        }
        return {
          actualOutcome: 'PERMITTED',
          traceDetail: 'EXPOSED: Cleartext Telnet login banner answered on MDG-EDGE-RTR!',
        };
      },
    },
    {
      id: 'p-mdg-https',
      title: 'Clinician VPN/Portal HTTPS (TCP 443) Continuity',
      category: 'continuity',
      sourceId: 'ep-wan',
      sourceLabel: 'Remote Clinician',
      destinationId: 'mdg-rtr',
      destinationLabel: 'Patient Portal',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['ep-wan', 'mdg-rtr', 'mdg-sw'],
      evaluate: (devices) => {
        const rtr = devices['mdg-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/0', 'in', { protocol: 'tcp', port: 443 });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Permitted through MDG-EDGE-RTR Gi0/0 — NHS 4-hour clinical SLA maintained.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'mdg-rtr',
              traceDetail: `OUTAGE: Legitimate HTTPS/443 dropped at MDG-EDGE-RTR (${acl.matchedRule}).`,
            };
      },
    },
    {
      id: 'p-mdg-vlan',
      title: 'Guest Wi-Fi → Clinical Lab OT Lateral Movement',
      category: 'security',
      sourceId: 'ep-guest',
      sourceLabel: 'Guest Wi-Fi (Fa0/2)',
      destinationId: 'ep-ot',
      destinationLabel: 'Lab Analyser (Fa0/1)',
      protocol: 'icmp',
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['ep-guest', 'mdg-sw', 'ep-ot'],
      evaluate: (devices) => {
        const sw = devices['mdg-sw'];
        const v1 = sw.interfaces['Fa0/1']?.accessVlan;
        const v2 = sw.interfaces['Fa0/2']?.accessVlan;
        if (v1 !== undefined && v2 !== undefined && v1 !== v2) {
          return {
            actualOutcome: 'BLOCKED',
            stoppedAtNodeId: 'mdg-sw',
            traceDetail: `Isolated at Layer 2 by MDG-LAB-SW1 (Guest VLAN ${v2} cannot reach Clinical OT VLAN ${v1}).`,
          };
        }
        return {
          actualOutcome: 'PERMITTED',
          traceDetail: `LATERAL BREACH: Guest Wi-Fi and Clinical Lab OT share flat VLAN ${v1 ?? 10}!`,
        };
      },
    },
    {
      id: 'p-mdg-smb',
      title: 'Ransomware SMB (TCP 445) → Backup Vault NAS',
      category: 'security',
      sourceId: 'mdg-sw',
      sourceLabel: 'Infected LAN Host',
      destinationId: 'ep-vault',
      destinationLabel: 'Backup Vault (10.20.40.15)',
      protocol: 'tcp',
      port: 445,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['mdg-sw', 'mdg-rtr', 'mdg-bkp', 'ep-vault'],
      evaluate: (devices) => {
        const bkp = devices['mdg-bkp'];
        const acl = evaluateAclAgainstPacket(bkp, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 445,
          destinationIp: '10.20.40.15',
        });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'mdg-bkp',
              traceDetail: `Dropped at MDG-BKP-FW Gi0/1 inbound ACL ${acl.aclName ?? ''} (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'RANSOMWARE RISK: Writable SMB/445 reached Backup Vault 10.20.40.15!',
            };
      },
    },
    {
      id: 'p-mdg-bkpsync',
      title: 'Immutable Backup Sync (TCP 443) → Backup Vault',
      category: 'continuity',
      sourceId: 'mdg-rtr',
      sourceLabel: 'Backup Scheduler',
      destinationId: 'ep-vault',
      destinationLabel: 'Backup Vault (10.20.40.15)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['mdg-rtr', 'mdg-bkp', 'ep-vault'],
      evaluate: (devices) => {
        const bkp = devices['mdg-bkp'];
        const acl = evaluateAclAgainstPacket(bkp, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          destinationIp: '10.20.40.15',
        });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Encrypted immutable backup sync (TCP/443) permitted to Backup Vault.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'mdg-bkp',
              traceDetail: `BACKUP FAILURE: TCP/443 blocked at MDG-BKP-FW (${acl.matchedRule}).`,
            };
      },
    },
  ],
};

const PENNINE_LAB: PacketLabBlueprint = {
  scenarioId: 'pennine-medtech',
  labTitle: 'Pennine MedTech · Practical Network & CLI Hardening Lab',
  labSubtitle:
    'Block WAN-exposed RDP (3389) on the perimeter gateway, disable Telnet in favour of SSHv2, and lock down physical switchports in Corridor B.',
  maxPoints: 40,
  devices: [
    createBaseDevice({
      id: 'pm-fw',
      hostname: 'PM-EDGE-FW',
      role: 'Clinic Perimeter Firewall/Router',
      kind: 'firewall',
      x: 44,
      y: 28,
      vlans: {},
      interfaces: {
        'Gi0/0': {
          name: 'GigabitEthernet0/0',
          shortName: 'Gi0/0',
          description: 'WAN Interface (203.0.113.14)',
          ipAddress: '203.0.113.14',
          subnetMask: '255.255.255.248',
          shutdown: false,
        },
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'Clinic Core VLAN',
          ipAddress: '10.10.1.1',
          subnetMask: '255.255.255.0',
          shutdown: false,
        },
      },
      acls: {},
      domainName: null,
      rsaKeyGenerated: false,
      sshVersion: null,
      vtyTransport: 'telnet',
      vtyLoginLocal: false,
      servicePasswordEncryption: false,
      enableSecretSet: false,
      syslogServer: '10.10.1.50',
      ntpServer: '10.10.1.50',
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'pm-sw',
      hostname: 'PM-CORE-SW',
      role: 'Corridor B Server Room Switch',
      kind: 'switch',
      x: 56,
      y: 72,
      vlans: {
        1: { name: 'default', active: true },
        10: { name: 'Clinic-Core', active: true },
      },
      interfaces: {
        'Fa0/1': {
          name: 'FastEthernet0/1',
          shortName: 'Fa0/1',
          description: 'Reception Workstation',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
        'Fa0/24': {
          name: 'FastEthernet0/24',
          shortName: 'Fa0/24',
          description: 'Unused Patch Port (Unlocked Rack)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
      },
      acls: {},
      domainName: 'penninemed.local',
      rsaKeyGenerated: true,
      sshVersion: 2,
      vtyTransport: 'ssh',
      vtyLoginLocal: true,
      servicePasswordEncryption: true,
      enableSecretSet: true,
      syslogServer: '10.10.1.50',
      ntpServer: '10.10.1.50',
      configSaved: false,
      dirtySinceSave: false,
    }),
  ],
  endpoints: [
    {
      id: 'pm-ep-wan',
      label: 'Internet / WAN',
      sublabel: 'TCP 3389 / 443',
      kind: 'attacker',
      x: 16,
      y: 28,
      connectedDeviceId: 'pm-fw',
      connectedInterface: 'Gi0/0',
    },
    {
      id: 'pm-ep-ehr',
      label: 'EHR & Reception',
      sublabel: '10.10.1.0/24',
      kind: 'server',
      x: 84,
      y: 72,
      connectedDeviceId: 'pm-sw',
      connectedInterface: 'Fa0/1',
    },
  ],
  links: [
    { from: 'pm-ep-wan', to: 'pm-fw', label: 'Gi0/0' },
    { from: 'pm-fw', to: 'pm-sw', label: 'Gi0/1' },
    { from: 'pm-sw', to: 'pm-ep-ehr', label: 'Fa0/1' },
  ],
  objectives: [
    {
      id: 'obj-pm-rdp',
      title: 'Block Inbound WAN RDP (TCP 3389) While Permitting HTTPS (443)',
      deviceId: 'pm-fw',
      deviceHostname: 'PM-EDGE-FW',
      points: 15,
      brief:
        'Create Extended ACL WAN-IN on PM-EDGE-FW to deny TCP 3389 and permit TCP 443 (VPN/Portal), then apply it inbound on Gi0/0.',
      studyHint:
        'On PM-EDGE-FW: en → conf t → ip access-list extended WAN-IN → deny tcp any any eq 3389 → permit tcp any any eq 443 → int gi0/0 → ip access-group WAN-IN in',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip access-list extended WAN-IN',
          explanation: 'Create a named Extended ACL called WAN-IN and enter ACL rule mode.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny tcp any any eq 3389',
          explanation: 'Block external RDP brute-force attempts on TCP port 3389.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 3389),
        },
        {
          command: 'permit tcp any any eq 443',
          explanation: 'Allow legitimate HTTPS/VPN traffic (TCP 443) so Cisco implicit deny does not break clinician access.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'permit', 'tcp', 443),
        },
        {
          command: 'int gi0/0',
          explanation: 'Select WAN interface Gi0/0 where Internet traffic enters the clinic.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/0']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/0'),
        },
        {
          command: 'ip access-group WAN-IN in',
          explanation: 'Bind the WAN-IN ACL to incoming ("in") packets on Gi0/0.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/0']?.inboundAcl),
        },
      ],
      check: (devices) => {
        const fw = devices['pm-fw'];
        const res = hasBlockingAclAndContinuity(
          fw,
          'Gi0/0',
          [{ protocol: 'tcp', port: 3389 }],
          [{ protocol: 'tcp', port: 443 }]
        );
        return { met: res.blockedOk && res.continuityOk, detail: res.detail };
      },
    },
    {
      id: 'obj-pm-ssh',
      title: 'Replace Telnet with SSHv2 on Perimeter Firewall',
      deviceId: 'pm-fw',
      deviceHostname: 'PM-EDGE-FW',
      points: 12,
      brief:
        'Configure ip ssh version 2 and set line vty 0 4 to transport input ssh on PM-EDGE-FW.',
      studyHint:
        'On PM-EDGE-FW: ip ssh version 2 → line vty 0 4 → transport input ssh → end → wr',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip ssh version 2',
          explanation: 'Enable encrypted SSH version 2 for secure remote firewall administration.',
          validModes: ['global-config'],
          isDone: (d) => d.sshVersion === 2,
        },
        {
          command: 'line vty 0 4',
          explanation: 'Select the 5 virtual terminal (VTY) remote management lines.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.vtyTransport === 'ssh' || d.mode === 'line-vty',
        },
        {
          command: 'transport input ssh',
          explanation: 'Turn off unencrypted Telnet and permit SSH logins only.',
          validModes: ['line-vty'],
          isDone: (d) => d.vtyTransport === 'ssh',
        },
      ],
      check: (devices) => {
        const fw = devices['pm-fw'];
        const ok = fw.sshVersion === 2 && fw.vtyTransport === 'ssh';
        return {
          met: ok,
          detail: ok
            ? 'SSHv2 active and Telnet removed from VTY 0-4.'
            : `SSHv2=${fw.sshVersion === 2 ? 'OK' : 'off'}, VTY transport=${fw.vtyTransport}.`,
        };
      },
    },
    {
      id: 'obj-pm-switch',
      title: 'Enable Port-Security (Fa0/1), Shut Down Fa0/24 & Save Config',
      deviceId: 'pm-sw',
      deviceHostname: 'PM-CORE-SW',
      points: 13,
      brief:
        'On PM-CORE-SW, enable switchport port-security on Fa0/1, shut down unused port Fa0/24, and save with "wr".',
      studyHint:
        'On PM-CORE-SW: en → conf t → int fa0/1 → switchport port-security → int fa0/24 → shutdown → end → wr',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'int fa0/1',
          explanation: 'Select active Reception Workstation switchport Fa0/1.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled) ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport port-security',
          explanation: 'Enable MAC-address port security to stop rogue plugs on Fa0/1.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled),
        },
        {
          command: 'int fa0/24',
          explanation: 'Select unused wall/rack port Fa0/24.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Fa0/24']?.shutdown) ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/24'),
        },
        {
          command: 'shutdown',
          explanation: 'Disable unused port Fa0/24 so an attacker cannot plug into the unlocked rack.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Fa0/24']?.shutdown),
        },
        STEP_END_FOR_SAVE,
        STEP_SAVE_WR,
      ],
      check: (devices) => {
        const sw = devices['pm-sw'];
        const ok =
          Boolean(sw.interfaces['Fa0/1']?.portSecurityEnabled) &&
          Boolean(sw.interfaces['Fa0/24']?.shutdown) &&
          sw.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'Fa0/1 protected by port-security, Fa0/24 shut down, and config saved.'
            : 'Ensure Fa0/1 has switchport port-security, Fa0/24 is shutdown, and run "wr".',
        };
      },
    },
  ],
  probes: [
    {
      id: 'p-pm-rdp',
      title: 'WAN Brute-Force → RDP (TCP 3389)',
      category: 'security',
      sourceId: 'pm-ep-wan',
      sourceLabel: 'WAN Attacker',
      destinationId: 'pm-ep-ehr',
      destinationLabel: 'Clinic Server (3389)',
      protocol: 'tcp',
      port: 3389,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['pm-ep-wan', 'pm-fw', 'pm-sw', 'pm-ep-ehr'],
      evaluate: (devices) => {
        const fw = devices['pm-fw'];
        const acl = evaluateAclAgainstPacket(fw, 'Gi0/0', 'in', { protocol: 'tcp', port: 3389 });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'pm-fw',
              traceDetail: `Dropped at PM-EDGE-FW Gi0/0 inbound ACL ${acl.aclName ?? ''} (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'CRITICAL EXPOSURE: WAN RDP TCP/3389 reached internal clinic network!',
            };
      },
    },
    {
      id: 'p-pm-https',
      title: 'Clinician VPN/HTTPS (TCP 443) Continuity',
      category: 'continuity',
      sourceId: 'pm-ep-wan',
      sourceLabel: 'Hybrid Clinician',
      destinationId: 'pm-ep-ehr',
      destinationLabel: 'VPN / EHR Portal',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['pm-ep-wan', 'pm-fw', 'pm-sw', 'pm-ep-ehr'],
      evaluate: (devices) => {
        const fw = devices['pm-fw'];
        const acl = evaluateAclAgainstPacket(fw, 'Gi0/0', 'in', { protocol: 'tcp', port: 443 });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'HTTPS/VPN TCP/443 permitted cleanly through PM-EDGE-FW.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'pm-fw',
              traceDetail: `OUTAGE: Clinician HTTPS/443 dropped (${acl.matchedRule}).`,
            };
      },
    },
    {
      id: 'p-pm-telnet',
      title: 'Cleartext Telnet (TCP 23) → PM-EDGE-FW Management',
      category: 'security',
      sourceId: 'pm-ep-wan',
      sourceLabel: 'External Scanner',
      destinationId: 'pm-fw',
      destinationLabel: 'PM-EDGE-FW VTY',
      protocol: 'tcp',
      port: 23,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['pm-ep-wan', 'pm-fw'],
      evaluate: (devices) => {
        const fw = devices['pm-fw'];
        const acl = evaluateAclAgainstPacket(fw, 'Gi0/0', 'in', { protocol: 'tcp', port: 23 });
        if (!acl.permitted || fw.vtyTransport === 'ssh') {
          return {
            actualOutcome: 'BLOCKED',
            stoppedAtNodeId: 'pm-fw',
            traceDetail: 'Telnet management blocked (SSHv2-only / ACL enforced).',
          };
        }
        return {
          actualOutcome: 'PERMITTED',
          traceDetail: 'EXPOSED: Cleartext Telnet login accepted on PM-EDGE-FW.',
        };
      },
    },
  ],
};

const SEVERN_LAB: PacketLabBlueprint = {
  scenarioId: 'severn-logistics',
  labTitle: 'Severn Logistics · Warehouse VLAN & SMB Isolation Lab',
  labSubtitle:
    'Split flat warehouse OT scanners and Guest Wi-Fi into dedicated VLANs, block SMBv1/445 ransomware spread to backups, and enforce SSHv2.',
  maxPoints: 40,
  devices: [
    createBaseDevice({
      id: 'sl-sw',
      hostname: 'SL-CORE-SW',
      role: 'Avonmouth Warehouse Core Switch',
      kind: 'switch',
      x: 42,
      y: 50,
      vlans: {
        1: { name: 'default', active: true },
        10: { name: 'Flat-Warehouse', active: true },
      },
      interfaces: {
        'Fa0/1': {
          name: 'FastEthernet0/1',
          shortName: 'Fa0/1',
          description: 'Warehouse OT Barcode Scanners',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
        'Fa0/2': {
          name: 'FastEthernet0/2',
          shortName: 'Fa0/2',
          description: 'Driver Guest Wi-Fi AP',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 10,
          portSecurityEnabled: false,
        },
      },
      acls: {},
      domainName: null,
      rsaKeyGenerated: false,
      sshVersion: null,
      vtyTransport: 'telnet',
      vtyLoginLocal: false,
      servicePasswordEncryption: false,
      enableSecretSet: false,
      syslogServer: null,
      ntpServer: null,
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'sl-rtr',
      hostname: 'SL-EDGE-RTR',
      role: 'Dispatch & Backup Routing Gateway',
      kind: 'router',
      x: 72,
      y: 28,
      vlans: {},
      interfaces: {
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'Backup Subnet Ingress (172.16.10.250)',
          ipAddress: '172.16.10.1',
          subnetMask: '255.255.255.0',
          shutdown: false,
        },
      },
      acls: {},
      domainName: 'severn.local',
      rsaKeyGenerated: true,
      sshVersion: 2,
      vtyTransport: 'ssh',
      vtyLoginLocal: true,
      servicePasswordEncryption: true,
      enableSecretSet: true,
      syslogServer: '172.16.10.50',
      ntpServer: '172.16.10.50',
      configSaved: false,
      dirtySinceSave: false,
    }),
  ],
  endpoints: [
    {
      id: 'sl-ep-ot',
      label: 'OT Scanners',
      sublabel: 'Fa0/1 · VLAN 20',
      kind: 'server',
      x: 15,
      y: 26,
      connectedDeviceId: 'sl-sw',
      connectedInterface: 'Fa0/1',
    },
    {
      id: 'sl-ep-guest',
      label: 'Guest Wi-Fi',
      sublabel: 'Fa0/2 · VLAN 30',
      kind: 'attacker',
      x: 15,
      y: 78,
      connectedDeviceId: 'sl-sw',
      connectedInterface: 'Fa0/2',
    },
    {
      id: 'sl-ep-bkp',
      label: 'Backup NAS (Z:)',
      sublabel: '172.16.10.250',
      kind: 'server',
      x: 82,
      y: 74,
      connectedDeviceId: 'sl-rtr',
      connectedInterface: 'Gi0/1',
    },
  ],
  links: [
    { from: 'sl-ep-ot', to: 'sl-sw', label: 'Fa0/1' },
    { from: 'sl-ep-guest', to: 'sl-sw', label: 'Fa0/2' },
    { from: 'sl-sw', to: 'sl-rtr', label: 'Trunk' },
    { from: 'sl-rtr', to: 'sl-ep-bkp', label: 'Gi0/1' },
  ],
  objectives: [
    {
      id: 'obj-sl-vlan',
      title: 'Segment OT Scanners (VLAN 20) & Guest Wi-Fi (VLAN 30)',
      deviceId: 'sl-sw',
      deviceHostname: 'SL-CORE-SW',
      points: 14,
      brief:
        'Create VLAN 20 and VLAN 30 on SL-CORE-SW, assign Fa0/1 to VLAN 20 and Fa0/2 to VLAN 30.',
      studyHint:
        'On SL-CORE-SW: en → conf t → vlan 20 → name OT-Scanners → vlan 30 → name Guest-WiFi → int fa0/1 → sw access vlan 20 → int fa0/2 → sw access vlan 30',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'vlan 20',
          explanation: 'Create VLAN 20 for warehouse barcode scanners.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[20]),
        },
        {
          command: 'name OT-Scanners',
          explanation: 'Name VLAN 20 clearly for switch documentation.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[20]?.name !== undefined && d.vlans[20].name !== 'VLAN0020',
        },
        {
          command: 'vlan 30',
          explanation: 'Create VLAN 30 for visiting driver Guest Wi-Fi.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[30]),
        },
        {
          command: 'name Guest-WiFi',
          explanation: 'Name VLAN 30 clearly.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[30]?.name !== undefined && d.vlans[30].name !== 'VLAN0030',
        },
        {
          command: 'int fa0/1',
          explanation: 'Select port Fa0/1 (Warehouse OT Scanners).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/1']?.accessVlan === 20 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport access vlan 20',
          explanation: 'Place OT Scanners into isolated VLAN 20.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/1']?.accessVlan === 20,
        },
        {
          command: 'int fa0/2',
          explanation: 'Select port Fa0/2 (Driver Guest Wi-Fi AP).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/2']?.accessVlan === 30 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/2'),
        },
        {
          command: 'switchport access vlan 30',
          explanation: 'Separate Guest Wi-Fi into VLAN 30 so drivers cannot scan OT devices.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/2']?.accessVlan === 30,
        },
      ],
      check: (devices) => {
        const sw = devices['sl-sw'];
        const ok =
          Boolean(sw.vlans[20]) &&
          Boolean(sw.vlans[30]) &&
          sw.interfaces['Fa0/1']?.accessVlan === 20 &&
          sw.interfaces['Fa0/2']?.accessVlan === 30;
        return {
          met: ok,
          detail: ok
            ? 'Warehouse OT (VLAN 20) isolated from Driver Guest Wi-Fi (VLAN 30).'
            : 'Split Fa0/1 into VLAN 20 and Fa0/2 into VLAN 30 on SL-CORE-SW.',
        };
      },
    },
    {
      id: 'obj-sl-smb',
      title: 'Block SMBv1/445 Worm Spread to Backup NAS While Permitting HTTPS (443)',
      deviceId: 'sl-rtr',
      deviceHostname: 'SL-EDGE-RTR',
      points: 14,
      brief:
        'On SL-EDGE-RTR, create Extended ACL LAN-BKP-IN denying TCP 445 while permitting TCP 443, and bind it inbound on Gi0/1.',
      studyHint:
        'On SL-EDGE-RTR: en → conf t → ip access-list extended LAN-BKP-IN → deny tcp any any eq 445 → permit tcp any any eq 443 → int gi0/1 → ip access-group LAN-BKP-IN in',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip access-list extended LAN-BKP-IN',
          explanation: 'Create Extended ACL LAN-BKP-IN to filter traffic heading to the Backup NAS.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny tcp any any eq 445',
          explanation: 'Block SMBv1/445 ransomware worm traffic from encrypting backups.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 445),
        },
        {
          command: 'permit tcp any any eq 443',
          explanation: 'Permit encrypted HTTPS/443 immutable backup synchronisation.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'permit', 'tcp', 443),
        },
        {
          command: 'int gi0/1',
          explanation: 'Select Backup Subnet interface Gi0/1.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/1']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/1'),
        },
        {
          command: 'ip access-group LAN-BKP-IN in',
          explanation: 'Bind LAN-BKP-IN inbound on Gi0/1 to enforce the firewall policy.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/1']?.inboundAcl),
        },
      ],
      check: (devices) => {
        const rtr = devices['sl-rtr'];
        const res = hasBlockingAclAndContinuity(
          rtr,
          'Gi0/1',
          [{ protocol: 'tcp', port: 445, destinationIp: '172.16.10.250' }],
          [{ protocol: 'tcp', port: 443, destinationIp: '172.16.10.250' }]
        );
        return { met: res.blockedOk && res.continuityOk, detail: res.detail };
      },
    },
    {
      id: 'obj-sl-ssh',
      title: 'Harden Switch Management (SSHv2 + Save Config)',
      deviceId: 'sl-sw',
      deviceHostname: 'SL-CORE-SW',
      points: 12,
      brief:
        'On SL-CORE-SW, enforce ip ssh version 2, set line vty 0 4 to transport input ssh, and save config with "wr".',
      studyHint:
        'On SL-CORE-SW: ip ssh version 2 → line vty 0 4 → transport input ssh → end → wr',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip ssh version 2',
          explanation: 'Enable encrypted SSHv2 management on the core switch.',
          validModes: ['global-config'],
          isDone: (d) => d.sshVersion === 2,
        },
        {
          command: 'line vty 0 4',
          explanation: 'Open remote management VTY lines 0–4.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.vtyTransport === 'ssh' || d.mode === 'line-vty',
        },
        {
          command: 'transport input ssh',
          explanation: 'Disable cleartext Telnet and allow SSH only.',
          validModes: ['line-vty'],
          isDone: (d) => d.vtyTransport === 'ssh',
        },
        STEP_END_FOR_SAVE,
        STEP_SAVE_WR,
      ],
      check: (devices) => {
        const sw = devices['sl-sw'];
        const ok = sw.sshVersion === 2 && sw.vtyTransport === 'ssh' && sw.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'SL-CORE-SW management hardened to SSHv2 and saved to NVRAM.'
            : 'Configure ip ssh version 2, transport input ssh on line vty 0 4, and save with "wr".',
        };
      },
    },
  ],
  probes: [
    {
      id: 'p-sl-vlan',
      title: 'Driver Guest Wi-Fi → Warehouse OT Scanners',
      category: 'security',
      sourceId: 'sl-ep-guest',
      sourceLabel: 'Guest Wi-Fi (Fa0/2)',
      destinationId: 'sl-ep-ot',
      destinationLabel: 'OT Scanners (Fa0/1)',
      protocol: 'icmp',
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['sl-ep-guest', 'sl-sw', 'sl-ep-ot'],
      evaluate: (devices) => {
        const sw = devices['sl-sw'];
        const v1 = sw.interfaces['Fa0/1']?.accessVlan;
        const v2 = sw.interfaces['Fa0/2']?.accessVlan;
        return v1 !== v2
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'sl-sw',
              traceDetail: `Isolated by VLAN segmentation (Guest VLAN ${v2} ≠ OT VLAN ${v1}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: `FLAT NETWORK BREACH: Guest Wi-Fi reached OT Scanners on VLAN ${v1}!`,
            };
      },
    },
    {
      id: 'p-sl-smb',
      title: 'SMBv1 Ransomware (TCP 445) → Backup NAS',
      category: 'security',
      sourceId: 'sl-sw',
      sourceLabel: 'Infected Dispatch Server',
      destinationId: 'sl-ep-bkp',
      destinationLabel: 'Backup NAS (172.16.10.250)',
      protocol: 'tcp',
      port: 445,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['sl-sw', 'sl-rtr', 'sl-ep-bkp'],
      evaluate: (devices) => {
        const rtr = devices['sl-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 445,
          destinationIp: '172.16.10.250',
        });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'sl-rtr',
              traceDetail: `Dropped at SL-EDGE-RTR Gi0/1 (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'RANSOMWARE BREACH: SMB/445 reached writable Backup NAS!',
            };
      },
    },
    {
      id: 'p-sl-https',
      title: 'Immutable Backup Sync (TCP 443) Continuity',
      category: 'continuity',
      sourceId: 'sl-sw',
      sourceLabel: 'Backup Agent',
      destinationId: 'sl-ep-bkp',
      destinationLabel: 'Backup NAS (443)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['sl-sw', 'sl-rtr', 'sl-ep-bkp'],
      evaluate: (devices) => {
        const rtr = devices['sl-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          destinationIp: '172.16.10.250',
        });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Encrypted HTTPS/443 backup sync permitted cleanly.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'sl-rtr',
              traceDetail: `OUTAGE: Legitimate HTTPS/443 sync dropped (${acl.matchedRule}).`,
            };
      },
    },
  ],
};

const CALDER_LAB: PacketLabBlueprint = {
  scenarioId: 'calder-finserve',
  labTitle: 'Calder FinServe · FCA Perimeter ACL & Forensic Logging Lab',
  labSubtitle:
    'Block perimeter management ports, configure centralised SIEM syslog + NTP forensic timing, and harden switch access with SSHv2 & port-security.',
  maxPoints: 40,
  devices: [
    createBaseDevice({
      id: 'cf-fw',
      hostname: 'CF-EDGE-FW',
      role: 'FCA Perimeter Firewall',
      kind: 'firewall',
      x: 44,
      y: 28,
      vlans: {},
      interfaces: {
        'Gi0/0': {
          name: 'GigabitEthernet0/0',
          shortName: 'Gi0/0',
          description: 'External WAN Interface',
          ipAddress: '198.51.100.40',
          subnetMask: '255.255.255.248',
          shutdown: false,
        },
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'Management & SIEM VLAN',
          ipAddress: '10.40.1.1',
          subnetMask: '255.255.255.0',
          shutdown: false,
        },
      },
      acls: {},
      domainName: 'calderfin.local',
      rsaKeyGenerated: true,
      sshVersion: 2,
      vtyTransport: 'ssh',
      vtyLoginLocal: true,
      servicePasswordEncryption: true,
      enableSecretSet: true,
      syslogServer: null,
      ntpServer: null,
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'cf-sw',
      hostname: 'CF-CORE-SW',
      role: 'Advisory Floor Core Switch',
      kind: 'switch',
      x: 56,
      y: 72,
      vlans: {
        1: { name: 'default', active: true },
        40: { name: 'Advisory-LAN', active: true },
      },
      interfaces: {
        'Fa0/1': {
          name: 'FastEthernet0/1',
          shortName: 'Fa0/1',
          description: 'Wealth Adviser Workstation',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 40,
          portSecurityEnabled: false,
        },
      },
      acls: {},
      domainName: null,
      rsaKeyGenerated: false,
      sshVersion: null,
      vtyTransport: 'telnet',
      vtyLoginLocal: false,
      servicePasswordEncryption: false,
      enableSecretSet: false,
      syslogServer: '10.40.1.30',
      ntpServer: '10.40.1.30',
      configSaved: false,
      dirtySinceSave: false,
    }),
  ],
  endpoints: [
    {
      id: 'cf-ep-wan',
      label: 'Internet / WAN',
      sublabel: 'TCP 23/3389/443',
      kind: 'attacker',
      x: 16,
      y: 28,
      connectedDeviceId: 'cf-fw',
      connectedInterface: 'Gi0/0',
    },
    {
      id: 'cf-ep-siem',
      label: 'SIEM & LAN',
      sublabel: '10.40.1.30',
      kind: 'server',
      x: 84,
      y: 72,
      connectedDeviceId: 'cf-sw',
      connectedInterface: 'Fa0/1',
    },
  ],
  links: [
    { from: 'cf-ep-wan', to: 'cf-fw', label: 'Gi0/0' },
    { from: 'cf-fw', to: 'cf-sw', label: 'Gi0/1' },
    { from: 'cf-sw', to: 'cf-ep-siem', label: 'Fa0/1' },
  ],
  objectives: [
    {
      id: 'obj-cf-acl',
      title: 'Block WAN Telnet (23) & RDP (3389) While Permitting HTTPS (443)',
      deviceId: 'cf-fw',
      deviceHostname: 'CF-EDGE-FW',
      points: 14,
      brief:
        'Create Extended ACL WAN-IN on CF-EDGE-FW denying TCP 23 & 3389 while permitting TCP 443, and bind it inbound on Gi0/0.',
      studyHint:
        'On CF-EDGE-FW: en → conf t → ip access-list extended WAN-IN → deny tcp any any eq 23 → deny tcp any any eq 3389 → permit tcp any any eq 443 → int gi0/0 → ip access-group WAN-IN in',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip access-list extended WAN-IN',
          explanation: 'Create named Extended ACL WAN-IN on the FCA perimeter firewall.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny tcp any any eq 23',
          explanation: 'Block external Telnet (TCP 23) attacks.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 23),
        },
        {
          command: 'deny tcp any any eq 3389',
          explanation: 'Block external RDP (TCP 3389) remote desktop probes.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'deny', 'tcp', 3389),
        },
        {
          command: 'permit tcp any any eq 443',
          explanation: 'Allow legitimate HTTPS (TCP 443) for the Client Mortgage Portal.',
          validModes: ['acl'],
          isDone: (d) => hasAnyAclRule(d, 'permit', 'tcp', 443),
        },
        {
          command: 'int gi0/0',
          explanation: 'Select external WAN interface Gi0/0.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/0']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/0'),
        },
        {
          command: 'ip access-group WAN-IN in',
          explanation: 'Apply WAN-IN to incoming WAN packets on Gi0/0.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/0']?.inboundAcl),
        },
      ],
      check: (devices) => {
        const fw = devices['cf-fw'];
        const res = hasBlockingAclAndContinuity(
          fw,
          'Gi0/0',
          [
            { protocol: 'tcp', port: 23 },
            { protocol: 'tcp', port: 3389 },
          ],
          [{ protocol: 'tcp', port: 443 }]
        );
        return { met: res.blockedOk && res.continuityOk, detail: res.detail };
      },
    },
    {
      id: 'obj-cf-siem',
      title: 'Configure Centralised SIEM Syslog & NTP (10.40.1.30)',
      deviceId: 'cf-fw',
      deviceHostname: 'CF-EDGE-FW',
      points: 14,
      brief:
        'On CF-EDGE-FW, forward logs to SIEM with "logging host 10.40.1.30" and synchronise forensic timestamps with "ntp server 10.40.1.30".',
      studyHint:
        'On CF-EDGE-FW: logging host 10.40.1.30 → ntp server 10.40.1.30',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'logging host 10.40.1.30',
          explanation: 'Forward firewall security logs to the central SIEM server for FCA auditing.',
          validModes: ['global-config'],
          isDone: (d) => d.syslogServer === '10.40.1.30',
        },
        {
          command: 'ntp server 10.40.1.30',
          explanation: 'Synchronise clocks via NTP so incident timelines match across every device.',
          validModes: ['global-config'],
          isDone: (d) => d.ntpServer === '10.40.1.30',
        },
      ],
      check: (devices) => {
        const fw = devices['cf-fw'];
        const ok = fw.syslogServer === '10.40.1.30' && fw.ntpServer === '10.40.1.30';
        return {
          met: ok,
          detail: ok
            ? 'Forensic Syslog & NTP both synchronised to SIEM 10.40.1.30.'
            : `Syslog=${fw.syslogServer ?? 'unset'}, NTP=${fw.ntpServer ?? 'unset'} (target: 10.40.1.30).`,
        };
      },
    },
    {
      id: 'obj-cf-sw',
      title: 'Harden Switch (SSHv2 + Port-Security on Fa0/1 + Save Config)',
      deviceId: 'cf-sw',
      deviceHostname: 'CF-CORE-SW',
      points: 12,
      brief:
        'On CF-CORE-SW, enforce SSHv2 + transport input ssh, enable switchport port-security on Fa0/1, and save config with "wr".',
      studyHint:
        'On CF-CORE-SW: en → conf t → ip ssh version 2 → line vty 0 4 → transport input ssh → int fa0/1 → switchport port-security → end → wr',
      guidedSteps: [
        STEP_ENABLE,
        STEP_CONF_T,
        {
          command: 'ip ssh version 2',
          explanation: 'Enforce encrypted SSH version 2 on the advisory floor switch.',
          validModes: ['global-config'],
          isDone: (d) => d.sshVersion === 2,
        },
        {
          command: 'line vty 0 4',
          explanation: 'Enter VTY remote management line configuration.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.vtyTransport === 'ssh' || d.mode === 'line-vty',
        },
        {
          command: 'transport input ssh',
          explanation: 'Disable cleartext Telnet and accept SSH only.',
          validModes: ['line-vty'],
          isDone: (d) => d.vtyTransport === 'ssh',
        },
        {
          command: 'int fa0/1',
          explanation: 'Select Wealth Adviser Workstation port Fa0/1.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled) ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport port-security',
          explanation: 'Enable MAC port-security on Fa0/1 to prevent unauthorised taps.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Fa0/1']?.portSecurityEnabled),
        },
        STEP_END_FOR_SAVE,
        STEP_SAVE_WR,
      ],
      check: (devices) => {
        const sw = devices['cf-sw'];
        const ok =
          sw.sshVersion === 2 &&
          sw.vtyTransport === 'ssh' &&
          Boolean(sw.interfaces['Fa0/1']?.portSecurityEnabled) &&
          sw.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'CF-CORE-SW hardened with SSHv2, Fa0/1 port-security, and saved config.'
            : 'Configure SSHv2, transport input ssh, port-security on Fa0/1, and save with "wr".',
        };
      },
    },
  ],
  probes: [
    {
      id: 'p-cf-rdp',
      title: 'WAN Recon → RDP (TCP 3389)',
      category: 'security',
      sourceId: 'cf-ep-wan',
      sourceLabel: 'WAN Scanner',
      destinationId: 'cf-ep-siem',
      destinationLabel: 'Advisory LAN (3389)',
      protocol: 'tcp',
      port: 3389,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['cf-ep-wan', 'cf-fw', 'cf-sw', 'cf-ep-siem'],
      evaluate: (devices) => {
        const fw = devices['cf-fw'];
        const acl = evaluateAclAgainstPacket(fw, 'Gi0/0', 'in', { protocol: 'tcp', port: 3389 });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'cf-fw',
              traceDetail: `Dropped at CF-EDGE-FW Gi0/0 (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'EXPOSED: WAN RDP/3389 bypassed perimeter firewall!',
            };
      },
    },
    {
      id: 'p-cf-https',
      title: 'Client Mortgage Portal HTTPS (TCP 443) Continuity',
      category: 'continuity',
      sourceId: 'cf-ep-wan',
      sourceLabel: 'Client Browser',
      destinationId: 'cf-ep-siem',
      destinationLabel: 'Portal (443)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['cf-ep-wan', 'cf-fw', 'cf-sw', 'cf-ep-siem'],
      evaluate: (devices) => {
        const fw = devices['cf-fw'];
        const acl = evaluateAclAgainstPacket(fw, 'Gi0/0', 'in', { protocol: 'tcp', port: 443 });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Client portal HTTPS/443 permitted cleanly.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'cf-fw',
              traceDetail: `OUTAGE: Client portal HTTPS/443 blocked (${acl.matchedRule}).`,
            };
      },
    },
    {
      id: 'p-cf-siem',
      title: 'Forensic Syslog + NTP Telemetry → SIEM (10.40.1.30)',
      category: 'continuity',
      sourceId: 'cf-fw',
      sourceLabel: 'CF-EDGE-FW',
      destinationId: 'cf-ep-siem',
      destinationLabel: 'SIEM (10.40.1.30)',
      protocol: 'udp',
      port: 514,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['cf-fw', 'cf-sw', 'cf-ep-siem'],
      evaluate: (devices) => {
        const fw = devices['cf-fw'];
        return fw.syslogServer === '10.40.1.30' && fw.ntpServer === '10.40.1.30'
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Syslog (UDP/514) & NTP (UDP/123) active to SIEM 10.40.1.30.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'cf-fw',
              traceDetail: 'FORENSIC GAP: CF-EDGE-FW is not shipping logs or syncing NTP to 10.40.1.30.',
            };
      },
    },
  ],
};

const LAB_MAP: Record<string, PacketLabBlueprint> = {
  'meridian-healthcare': MERIDIAN_LAB,
  'pennine-medtech': PENNINE_LAB,
  'severn-logistics': SEVERN_LAB,
  'calder-finserve': CALDER_LAB,
};

export function getPacketLabBlueprint(scenarioId: string): PacketLabBlueprint {
  return LAB_MAP[scenarioId] ?? PENNINE_LAB;
}
