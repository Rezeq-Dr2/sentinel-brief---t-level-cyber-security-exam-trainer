import {
  CliMode,
  cloneLabDevices,
  evaluateAclAgainstPacket,
  GuidedCliStep,
  LabDeviceState,
  PacketLabBlueprint,
  PacketProbeResult,
} from './packetLabEngine';
import { FinalExamReport, GameMode, TLevelBand, TLevelGrade } from './types';

export type Task1DesignTab = 'brief' | 'activityA' | 'activityB' | 'activityC';

export type RiskLikelihoodLevel = 'Low' | 'Medium' | 'High';

export type RiskDomainTag = 'physical' | 'wireless' | 'network' | 'data' | 'kiosk';

export type RequirementCategory = 'Physical' | 'Technical' | 'Administrative';

export interface SiteBlueprintHotspot {
  id: string;
  label: string;
  zone: string;
  kind: 'room' | 'door' | 'window' | 'wap' | 'rack';
  briefFact: string;
  blueprintObservation: string;
  studyPrompt: string;
  assetsPresent: string[];
}

export interface RiskAssessmentRow {
  id: string;
  domainTag: RiskDomainTag;
  threat: string;
  likelihood: RiskLikelihoodLevel;
  likelihoodReason: string;
  vulnerability: string;
  assets: string;
  impact: string;
  additionalInfo: string;
}

export interface SecurityRequirementRow {
  id: string;
  category: RequirementCategory;
  linkedRiskId: string;
  measureName: string;
  howUsed: string;
  locationOrDevice: string;
  securityImpact: string;
}

export interface SiteWapState {
  id: string;
  label: string;
  zones: string;
  ssid: string;
  securityMode: 'Disabled' | 'WEP' | 'WPA2-PSK';
  passphrase: string;
  assignedVlan: number;
  txPower: 'High' | 'Medium' | 'Low';
}

export interface ActivityAEvaluation {
  marks: number;
  maxMarks: 18;
  band: TLevelBand;
  validRowCount: number;
  domainsCovered: RiskDomainTag[];
  coverageMarks: number;
  structureMarks: number;
  depthMarks: number;
  strengths: string[];
  improvements: string[];
}

export interface ActivityBEvaluation {
  marks: number;
  maxMarks: 18;
  band: TLevelBand;
  validRowCount: number;
  categoryCounts: Record<RequirementCategory, number>;
  linkedToActivityACount: number;
  balanceMarks: number;
  traceabilityMarks: number;
  depthMarks: number;
  strengths: string[];
  improvements: string[];
}

export interface ActivityCObjectiveResult {
  id: string;
  title: string;
  deviceLabel: string;
  marks: number;
  earned: number;
  met: boolean;
  detail: string;
}

export interface ActivityCEvaluation {
  marks: number;
  maxMarks: 9;
  band: TLevelBand;
  objectives: ActivityCObjectiveResult[];
  probes: PacketProbeResult[];
  objectivesMetCount: number;
  totalObjectives: number;
  probesPassedCount: number;
  totalProbes: number;
  commandTranscript: string[];
}

export interface CommunicationQualityEvaluation {
  marks: number;
  maxMarks: 6;
  vocabularyMarks: number;
  audienceMarks: number;
  clarityMarks: number;
  matchedTerms: string[];
  feedback: string;
}

export interface Task1DesignEvaluation {
  totalMarks: number;
  maxMarks: 51;
  percent: number;
  grade: TLevelGrade;
  activityA: ActivityAEvaluation;
  activityB: ActivityBEvaluation;
  activityC: ActivityCEvaluation;
  qoc: CommunicationQualityEvaluation;
}

export interface Task1DesignDraft {
  scenarioId: 'csdc-bristol-task1';
  mode: GameMode;
  activeTab: Task1DesignTab;
  elapsedSeconds: number;
  candidateReg: string;
  candidateSurname: string;
  candidateInitial: string;
  risks: RiskAssessmentRow[];
  requirements: SecurityRequirementRow[];
  waps: SiteWapState[];
  cliCommandsByDevice: Record<string, string[]>;
  updatedAtIso: string;
}

export const TASK1_DESIGN_STORAGE_KEY = 'sentinel_task1_design_csdc_v1';
export const INTERNAL_STAFF_SSID = 'CSDC-Staff-Corp';

export const CSDC_TASK1_BRIEF = {
  id: 'csdc-bristol-task1' as const,
  mockCode: 'Original Practice Mock · Year 2 Cyber Security Occupational Specialism',
  title: 'Caledonia Science & Space Discovery Centre (CSDC) · Bristol Harbourside',
  shortTitle: 'CSDC Bristol Harbourside',
  taskTitle: 'Task 1: Designing a Security Solution',
  totalMarks: 51 as const,
  totalHours: 15,
  activityHours: 5,
  summary:
    'You work as a Junior Network Security Consultant contracted to design the physical, technical, and administrative security for a brand-new regional site operated by the Caledonia Science & Space Discovery Centre (CSDC) at Bristol Harbourside.',
  networkFacts: [
    {
      zone: 'Admissions & Box Office (South-West)',
      bullets: [
        'All terminals process sensitive card payment transactions, Gift Aid forms, and visitor personal records.',
        '4 fixed Box Office desktop terminals (BoxOffice PC1–PC4).',
        '4 handheld wireless ticketing tablets deployed in the entrance foyer during peak school-holiday queues.',
      ],
    },
    {
      zone: 'Digital Media & Outreach Office (North-East)',
      bullets: [
        'Staff create school STEM resources, edit event livestreams, and manage public outreach channels.',
        '4 staff workstations (Outreach PC1–PC4) requiring reliable, filtered internet access.',
      ],
    },
    {
      zone: 'Discovery Zones A–D (Robotics, Climate, Quantum, Deep Space)',
      bullets: [
        '4 public interactive STEM galleries equipped with 3 touch-kiosk computers per zone (Kiosk A1–D3, 12 kiosks total).',
        'Requires 1 dedicated Visitor Wi-Fi Wireless Access Point (WAP) per Discovery Zone (WAP-A to WAP-D) for visitor audio guides and companion apps.',
      ],
    },
  ],
  submissionConventions: [
    'Task1_Risk_Assessment_[CandidateID]_[Surname]_[Initial].pdf',
    'Task1_Security_Requirements_[CandidateID]_[Surname]_[Initial].pdf',
    'Task1_Network_Simulation_[CandidateID]_[Surname]_[Initial].pkt',
  ],
};

export const CSDC_BLUEPRINT_HOTSPOTS: SiteBlueprintHotspot[] = [
  {
    id: 'bp-box-office',
    label: 'Admissions & Box Office',
    zone: 'Box Office',
    kind: 'room',
    briefFact:
      'Houses BoxOffice PC1–PC4 plus 4 handheld wireless ticketing tablets used in peak visitor queues. Processes card payments, Gift Aid, and visitor personal data.',
    blueprintObservation:
      'Sits directly inside the Main Public Entrance with monitors angled near the public queue and the South Street Window; linked to staff areas via a single Connecting Staff Door.',
    studyPrompt:
      'Consider PCI-DSS & UK GDPR exposure, shoulder surfing from the public queue or South Street Window, handheld tablet theft/Wi-Fi interception, and isolating payment terminals on their own VLAN.',
    assetsPresent: ['BoxOffice PC1–PC4', '4× Handheld Ticketing Tablets', 'Payment & Gift Aid Data'],
  },
  {
    id: 'bp-outreach',
    label: 'Digital Media & Outreach Office',
    zone: 'Outreach Office',
    kind: 'room',
    briefFact:
      'Houses Outreach PC1–PC4 used by staff to publish STEM packs, run livestreams, and access external cloud services over the internet.',
    blueprintObservation:
      'Has an external Staff Side Entry on the East wall and connects directly to Zone B / Admissions via internal doors; no vestibule or card-reader barrier is shown yet.',
    studyPrompt:
      'Consider tailgating through the Staff Side Entry, web/phishing malware arriving via internet browsing and moving laterally into Box Office if VLANs and firewall rules are missing.',
    assetsPresent: ['Outreach PC1–PC4', 'STEM Media Assets & Social Accounts'],
  },
  {
    id: 'bp-zones-ab',
    label: 'Discovery Zones A & B (Robotics & Climate)',
    zone: 'Zones A & B',
    kind: 'room',
    briefFact:
      'Public STEM galleries containing Kiosk A1–A3 and Kiosk B1–B3 for visitor science simulations, plus Visitor Wi-Fi coverage.',
    blueprintObservation:
      'Both zones run along the public Harbourside Glass Promenade (North Glass Walls 1 & 2), with WAP-A and WAP-B mounted directly against the exterior glass.',
    studyPrompt:
      'Consider kiosk tampering (exposed USB ports, browser/OS breakout), visual observation or physical break-in along the glass promenade, and segregating public kiosks on VLAN 30.',
    assetsPresent: ['Kiosk A1–A3', 'Kiosk B1–B3', 'WAP-A & WAP-B'],
  },
  {
    id: 'bp-zones-cd',
    label: 'Discovery Zones C & D (Quantum & Deep Space)',
    zone: 'Zones C & D',
    kind: 'room',
    briefFact:
      'Public STEM galleries containing Kiosk C1–C3 and Kiosk D1–D3. The brief mandates 1 Visitor Wi-Fi WAP in every Discovery Zone (4 WAPs total).',
    blueprintObservation:
      'Zone C opens onto an external Rear Emergency Exit, Zone D borders the Comms & Patch Rack Alcove, and the architectural draft omits WAP-C and WAP-D.',
    studyPrompt:
      'Consider missing WAP-C/WAP-D dead zones encouraging rogue APs, emergency exit propping/tailgating, and physical access risk to the adjacent Comms & Patch Rack Alcove.',
    assetsPresent: ['Kiosk C1–C3', 'Kiosk D1–D3', 'Missing WAP-C & WAP-D', 'Adjacent Comms Alcove'],
  },
  {
    id: 'bp-waps',
    label: 'WAP-A & WAP-B (Mounted on Harbourside Glass Wall)',
    zone: 'Wireless & RF',
    kind: 'wap',
    briefFact:
      'Visitor Wi-Fi must be provided in all four Discovery Zones using WPA2 encryption and Guest SSIDs completely separate from internal staff wireless networks.',
    blueprintObservation:
      'WAP-A and WAP-B are positioned against the external North Glass Promenade, projecting strong wireless RF signal onto the public harbour footpath outside.',
    studyPrompt:
      'Passers-by outside the harbourside glass could launch wardriving, packet sniffing, or evil-twin attacks unless WPA2-PSK, strong passphrases, reduced TX power, and Router ACL isolation are enforced.',
    assetsPresent: ['WAP-A', 'WAP-B', 'Planned WAP-C & WAP-D', 'Harbourside RF Perimeter'],
  },
  {
    id: 'bp-perimeter',
    label: 'Glass Walls & Public Entrances',
    zone: 'Perimeter & Doors',
    kind: 'door',
    briefFact:
      'Three exterior glazed stretches (North Glass Walls 1 & 2, South Street Window) and four doors separate public visitors from staff spaces and equipment.',
    blueprintObservation:
      'Main Public Entrance opens directly into Box Office; Staff Side Entry enters Outreach directly; Connecting Staff Door links staff wings; Rear Emergency Exit opens off Zone C.',
    studyPrompt:
      'Address RFID access control on staff doors, alarmed push-bar monitoring on the Rear Emergency Exit, privacy filters/blinds near glass walls, and CCTV coverage.',
    assetsPresent: [
      'Main Public Entrance',
      'Staff Side Entry',
      'Connecting Staff Door',
      'Rear Emergency Exit',
      'North Glass 1–2 & South Window',
    ],
  },
  {
    id: 'bp-comms-rack',
    label: 'Comms & Patch Rack Alcove (Switch & Router)',
    zone: 'Comms Rack',
    kind: 'rack',
    briefFact:
      'Houses the site Core Switch (CSDC-CORE-SW) and Inter-VLAN Gateway Router (CSDC-GW-RTR) connecting all departments, kiosks, WAPs, and the ISP uplink.',
    blueprintObservation:
      'Located directly off the corridor bordering public Discovery Zone D without a dedicated locked server-room enclosure or console-port authentication.',
    studyPrompt:
      'An attacker slipping in from Zone D could plug a console cable straight into CSDC-CORE-SW or CSDC-GW-RTR unless the rack is physically locked, monitored, and protected with line console 0 passwords + enable secret.',
    assetsPresent: ['CSDC-CORE-SW', 'CSDC-GW-RTR', 'Patch Panels & ISP Fibre Uplink'],
  },
];

export const STUDY_STARTER_RISKS: Omit<RiskAssessmentRow, 'id'>[] = [
  {
    domainTag: 'wireless',
    threat: 'Unauthorised lateral movement & Evil Twin attack via Visitor Wi-Fi',
    likelihood: 'High',
    likelihoodReason:
      'Hundreds of daily visitors connect in Discovery Zones A–D, and WAP-A & WAP-B sit directly against the external North Glass Promenade causing RF bleed onto the harbour footpath.',
    vulnerability:
      'Flat unsegmented LAN, open/default SSIDs without WPA2-PSK encryption, high WAP transmit power bleeding outside, and missing WAP-C/WAP-D coverage.',
    assets: 'BoxOffice PC1–PC4, 4 Handheld Ticketing Tablets, Outreach PC1–PC4, card payment & Gift Aid personal data',
    impact:
      'Attackers on Visitor Wi-Fi could pivot into Box Office or Outreach devices, causing UK GDPR / PCI-DSS penalties, financial loss, and severe reputational harm to CSDC.',
    additionalInfo: 'Site Blueprint shows WAP-A & WAP-B on North Glass Walls 1–2 and omits WAP-C & WAP-D.',
  },
  {
    domainTag: 'physical',
    threat: 'Tailgating, physical hardware tampering, and shoulder surfing near glazing & Comms Alcove',
    likelihood: 'Medium',
    likelihoodReason:
      'Public footfall enters straight into Admissions via Main Public Entrance, while the Comms & Patch Rack Alcove borders public Discovery Zone D.',
    vulnerability:
      'Uncontrolled Staff Side Entry and Connecting Staff Door, unalarmed Rear Emergency Exit, exposed BoxOffice screens near South Street Window, and unprotected switch/router console ports.',
    assets: 'BoxOffice PC1–PC4, 4 Ticketing Tablets, CSDC-CORE-SW & CSDC-GW-RTR in Comms Alcove, Outreach PC1–PC4',
    impact:
      'Physical theft of portable ticketing tablets, unauthorised CLI takeover of network infrastructure via console ports, and centre-wide operational downtime.',
    additionalInfo: 'Refer to Site Blueprint: Main Public Entrance, Staff Side Entry, Rear Emergency Exit, South Street Window & Comms Alcove.',
  },
];

export const STUDY_STARTER_REQUIREMENTS: Omit<SecurityRequirementRow, 'id' | 'linkedRiskId'>[] = [
  {
    category: 'Technical',
    measureName: 'Department VLAN Segmentation, Router Guest-Block ACLs & WPA2-PSK WAP Hardening',
    howUsed:
      'Configure dedicated VLANs on CSDC-CORE-SW for Box Office (VLAN 10), Outreach (VLAN 20), Discovery Kiosks (VLAN 30), and Visitor Wi-Fi (VLAN 40). Enforce WPA2-PSK with distinct Guest SSIDs and reduced TX power across WAP-A to WAP-D, and bind inbound ACL VISITOR-ISOLATE on CSDC-GW-RTR Gi0/1 blocking VLAN 40 from internal VLANs while permitting internet HTTPS.',
    locationOrDevice:
      'CSDC-CORE-SW, CSDC-GW-RTR (Comms Alcove), and WAP-A to WAP-D (Discovery Zones A–D)',
    securityImpact:
      'Prevents compromised visitor devices or public kiosks from communicating laterally with Box Office payment systems or Outreach workstations, protecting Confidentiality and Integrity.',
  },
  {
    category: 'Physical',
    measureName: 'Locked Comms Cabinet, RFID Staff Door Controls, Privacy Filters & Console Password Lockout',
    howUsed:
      'Fit a steel locked rack cabinet with tamper alarm around the Comms Alcove, install RFID smart-card locks on Staff Side Entry and Connecting Staff Door, alarm the Zone C Rear Emergency Exit, attach privacy screens to BoxOffice PC1–PC4 facing South Street Window, and lock switch/router console ports with passwords.',
    locationOrDevice:
      'Comms Alcove, Staff Side Entry, Connecting Staff Door, Rear Emergency Exit & BoxOffice PC1–PC4',
    securityImpact:
      'Prevents physical console hijacking, blocks visitor tailgating into staff wings, and stops visual eavesdropping on card payment and Gift Aid screens.',
  },
];

export function createInitialSiteWaps(): SiteWapState[] {
  return [
    {
      id: 'wap-a',
      label: 'WAP-A · Discovery Zone A (Robotics Lab)',
      zones: 'Zone A (mounted on North Glass Wall 1)',
      ssid: 'Default',
      securityMode: 'Disabled',
      passphrase: '',
      assignedVlan: 1,
      txPower: 'High',
    },
    {
      id: 'wap-b',
      label: 'WAP-B · Discovery Zone B (Earth Climate)',
      zones: 'Zone B (mounted on North Glass Wall 2)',
      ssid: 'Default',
      securityMode: 'Disabled',
      passphrase: '',
      assignedVlan: 1,
      txPower: 'High',
    },
    {
      id: 'wap-cd',
      label: 'WAP-C & WAP-D · Discovery Zones C–D (Quantum & Deep Space)',
      zones: 'Zones C & D (South Gallery Cluster)',
      ssid: 'Default',
      securityMode: 'Disabled',
      passphrase: '',
      assignedVlan: 1,
      txPower: 'High',
    },
  ];
}

const ALL_CONFIG_MODES: CliMode[] = [
  'global-config',
  'interface',
  'vlan',
  'line-vty',
  'line-console',
  'acl',
];

function inConfigMode(d: LabDeviceState): boolean {
  return d.mode !== 'user' && d.mode !== 'privileged';
}

const STEP_EN: GuidedCliStep = {
  command: 'enable',
  explanation: 'Enter Privileged EXEC mode (#) from User mode (>).',
  validModes: ['user'],
  isDone: (d) => d.mode !== 'user',
};

const STEP_CONF: GuidedCliStep = {
  command: 'conf t',
  explanation: 'Enter Global Configuration mode (config)# to edit device settings.',
  validModes: ['privileged'],
  isDone: (d) => inConfigMode(d),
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
        text: `Connected to ${partial.hostname} (${partial.role}) via Console.\nType "enable" then "conf t" to configure, or "?" for Cisco IOS help.`,
      },
    ],
  };
}

export const CSDC_PACKET_BLUEPRINT: PacketLabBlueprint = {
  scenarioId: 'csdc-bristol-task1',
  labTitle: 'Activity C · CSDC Bristol Network & Wireless Simulation (9 Marks)',
  labSubtitle:
    'Segment Box Office, Outreach, Discovery Kiosks & Visitor Wi-Fi VLANs on CSDC-CORE-SW, block Visitor Wi-Fi → Internal VLANs via Router ACL on CSDC-GW-RTR, apply console passwords on both devices, and harden WAP-A to WAP-D with WPA2 + distinct Guest SSIDs.',
  maxPoints: 9,
  devices: [
    createBaseDevice({
      id: 'csdc-sw',
      hostname: 'CSDC-CORE-SW',
      role: 'Discovery Centre Core Layer-2 Switch (Comms Alcove)',
      kind: 'switch',
      x: 42,
      y: 52,
      vlans: {
        1: { name: 'default', active: true },
      },
      interfaces: {
        'Fa0/1': {
          name: 'FastEthernet0/1',
          shortName: 'Fa0/1',
          description: 'Admissions & Box Office (BoxOffice PC1–PC4)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 1,
          portSecurityEnabled: false,
        },
        'Fa0/2': {
          name: 'FastEthernet0/2',
          shortName: 'Fa0/2',
          description: 'Digital Media & Outreach Office (Outreach PC1–PC4)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 1,
          portSecurityEnabled: false,
        },
        'Fa0/3': {
          name: 'FastEthernet0/3',
          shortName: 'Fa0/3',
          description: 'Discovery Zones A–D Public Kiosks (Kiosk A1–D3)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 1,
          portSecurityEnabled: false,
        },
        'Fa0/4': {
          name: 'FastEthernet0/4',
          shortName: 'Fa0/4',
          description: 'Discovery Zones Visitor Wi-Fi Uplink (WAP-A to WAP-D)',
          shutdown: false,
          switchportMode: 'access',
          accessVlan: 1,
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
      consolePasswordSet: false,
      consoleLoginEnabled: false,
      syslogServer: null,
      ntpServer: null,
      configSaved: false,
      dirtySinceSave: false,
    }),
    createBaseDevice({
      id: 'csdc-rtr',
      hostname: 'CSDC-GW-RTR',
      role: 'Inter-VLAN & Internet Gateway Router (Comms Alcove)',
      kind: 'router',
      x: 68,
      y: 28,
      vlans: {},
      interfaces: {
        'Gi0/0': {
          name: 'GigabitEthernet0/0',
          shortName: 'Gi0/0',
          description: 'ISP Fibre WAN Uplink (Internet)',
          ipAddress: '198.51.100.10',
          subnetMask: '255.255.255.252',
          shutdown: false,
        },
        'Gi0/1': {
          name: 'GigabitEthernet0/1',
          shortName: 'Gi0/1',
          description: 'Visitor Wi-Fi VLAN 40 Gateway (10.40.40.1/24)',
          ipAddress: '10.40.40.1',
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
      consolePasswordSet: false,
      consoleLoginEnabled: false,
      syslogServer: null,
      ntpServer: null,
      configSaved: false,
      dirtySinceSave: false,
    }),
  ],
  endpoints: [
    {
      id: 'csdc-ep-boxoffice',
      label: 'Box Office PCs',
      sublabel: 'Fa0/1 · VLAN 10',
      kind: 'server',
      x: 15,
      y: 22,
      connectedDeviceId: 'csdc-sw',
      connectedInterface: 'Fa0/1',
    },
    {
      id: 'csdc-ep-outreach',
      label: 'Outreach Office',
      sublabel: 'Fa0/2 · VLAN 20',
      kind: 'server',
      x: 15,
      y: 52,
      connectedDeviceId: 'csdc-sw',
      connectedInterface: 'Fa0/2',
    },
    {
      id: 'csdc-ep-kiosks',
      label: 'STEM Kiosks A–D',
      sublabel: 'Fa0/3 · VLAN 30',
      kind: 'endpoint',
      x: 15,
      y: 82,
      connectedDeviceId: 'csdc-sw',
      connectedInterface: 'Fa0/3',
    },
    {
      id: 'csdc-ep-wap',
      label: 'Visitor WAP A–D',
      sublabel: 'Fa0/4 · VLAN 40',
      kind: 'attacker',
      x: 72,
      y: 78,
      connectedDeviceId: 'csdc-sw',
      connectedInterface: 'Fa0/4',
    },
    {
      id: 'csdc-ep-wan',
      label: 'Internet / ISP',
      sublabel: 'HTTPS 443',
      kind: 'endpoint',
      x: 88,
      y: 28,
      connectedDeviceId: 'csdc-rtr',
      connectedInterface: 'Gi0/0',
    },
  ],
  links: [
    { from: 'csdc-ep-boxoffice', to: 'csdc-sw', label: 'Fa0/1' },
    { from: 'csdc-ep-outreach', to: 'csdc-sw', label: 'Fa0/2' },
    { from: 'csdc-ep-kiosks', to: 'csdc-sw', label: 'Fa0/3' },
    { from: 'csdc-ep-wap', to: 'csdc-sw', label: 'Fa0/4' },
    { from: 'csdc-sw', to: 'csdc-rtr', label: '802.1Q Trunk' },
    { from: 'csdc-rtr', to: 'csdc-ep-wan', label: 'Gi0/0 WAN' },
  ],
  objectives: [
    {
      id: 'csdc-obj-vlans',
      title: 'Segment Department VLANs (10 BoxOffice, 20 Outreach, 30 Kiosks, 40 Visitor-WiFi)',
      deviceId: 'csdc-sw',
      deviceHostname: 'CSDC-CORE-SW',
      points: 2,
      brief:
        'Create VLANs 10, 20, 30 & 40 on CSDC-CORE-SW and assign Fa0/1→VLAN 10, Fa0/2→VLAN 20, Fa0/3→VLAN 30, and Fa0/4→VLAN 40.',
      studyHint:
        'On CSDC-CORE-SW: en → conf t → create VLANs 10, 20, 30, 40 with clear names → assign Fa0/1..4 to VLANs 10/20/30/40.',
      guidedSteps: [
        STEP_EN,
        STEP_CONF,
        {
          command: 'vlan 10',
          explanation: 'Create VLAN 10 for Admissions & Box Office payment terminals.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[10]),
        },
        {
          command: 'name BoxOffice',
          explanation: 'Name VLAN 10 clearly for third-party clarity.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[10]?.name !== undefined && d.vlans[10].name !== 'VLAN0010',
        },
        {
          command: 'vlan 20',
          explanation: 'Create VLAN 20 for Digital Media & Outreach workstations.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[20]),
        },
        {
          command: 'name Outreach',
          explanation: 'Name VLAN 20 clearly.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[20]?.name !== undefined && d.vlans[20].name !== 'VLAN0020',
        },
        {
          command: 'vlan 30',
          explanation: 'Create VLAN 30 for public Discovery Zone touch-kiosks (A1–D3).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[30]),
        },
        {
          command: 'name DiscoveryKiosks',
          explanation: 'Name VLAN 30 clearly.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[30]?.name !== undefined && d.vlans[30].name !== 'VLAN0030',
        },
        {
          command: 'vlan 40',
          explanation: 'Create VLAN 40 exclusively for Visitor Wi-Fi WAPs (WAP-A to WAP-D).',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Boolean(d.vlans[40]),
        },
        {
          command: 'name Visitor-WiFi',
          explanation: 'Name VLAN 40 clearly.',
          validModes: ['vlan'],
          isDone: (d) => d.vlans[40]?.name !== undefined && d.vlans[40].name !== 'VLAN0040',
        },
        {
          command: 'int fa0/1',
          explanation: 'Select Box Office switchport Fa0/1.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/1']?.accessVlan === 10 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/1'),
        },
        {
          command: 'switchport access vlan 10',
          explanation: 'Assign Box Office PCs (Fa0/1) to VLAN 10.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/1']?.accessVlan === 10,
        },
        {
          command: 'int fa0/2',
          explanation: 'Select Outreach Office switchport Fa0/2.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/2']?.accessVlan === 20 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/2'),
        },
        {
          command: 'switchport access vlan 20',
          explanation: 'Assign Outreach workstations (Fa0/2) to VLAN 20.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/2']?.accessVlan === 20,
        },
        {
          command: 'int fa0/3',
          explanation: 'Select Discovery Kiosks switchport Fa0/3.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/3']?.accessVlan === 30 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/3'),
        },
        {
          command: 'switchport access vlan 30',
          explanation: 'Isolate public STEM Kiosks (Fa0/3) in VLAN 30.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/3']?.accessVlan === 30,
        },
        {
          command: 'int fa0/4',
          explanation: 'Select Visitor Wi-Fi WAP uplink port Fa0/4.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            d.interfaces['Fa0/4']?.accessVlan === 40 ||
            (d.mode === 'interface' && d.selectedInterface === 'Fa0/4'),
        },
        {
          command: 'switchport access vlan 40',
          explanation: 'Isolate Visitor Wi-Fi WAPs (Fa0/4) in VLAN 40.',
          validModes: ['interface'],
          isDone: (d) => d.interfaces['Fa0/4']?.accessVlan === 40,
        },
      ],
      check: (devices) => {
        const sw = devices['csdc-sw'];
        const ok =
          Boolean(sw.vlans[10]) &&
          Boolean(sw.vlans[20]) &&
          Boolean(sw.vlans[30]) &&
          Boolean(sw.vlans[40]) &&
          sw.interfaces['Fa0/1']?.accessVlan === 10 &&
          sw.interfaces['Fa0/2']?.accessVlan === 20 &&
          sw.interfaces['Fa0/3']?.accessVlan === 30 &&
          sw.interfaces['Fa0/4']?.accessVlan === 40;
        return {
          met: ok,
          detail: ok
            ? 'All 4 department VLANs created and Fa0/1–Fa0/4 cleanly separated.'
            : `Port VLANs: Fa0/1=${sw.interfaces['Fa0/1']?.accessVlan}, Fa0/2=${sw.interfaces['Fa0/2']?.accessVlan}, Fa0/3=${sw.interfaces['Fa0/3']?.accessVlan}, Fa0/4=${sw.interfaces['Fa0/4']?.accessVlan} (target 10/20/30/40).`,
        };
      },
    },
    {
      id: 'csdc-obj-acl',
      title: 'Block Visitor Wi-Fi from Internal VLANs While Permitting Internet',
      deviceId: 'csdc-rtr',
      deviceHostname: 'CSDC-GW-RTR',
      points: 2,
      brief:
        'On CSDC-GW-RTR, create Extended ACL VISITOR-ISOLATE denying Visitor Wi-Fi (10.40.40.0/24) to Box Office (10.40.10.0/24) & Outreach (10.40.20.0/24) while permitting Internet access, and apply inbound on Gi0/1.',
      studyHint:
        'On CSDC-GW-RTR: en → conf t → ip access-list extended VISITOR-ISOLATE → deny ip 10.40.40.0 0.0.0.255 10.40.10.0 0.0.0.255 → deny ip 10.40.40.0 0.0.0.255 10.40.20.0 0.0.0.255 → permit ip any any → int gi0/1 → ip access-group VISITOR-ISOLATE in',
      guidedSteps: [
        STEP_EN,
        STEP_CONF,
        {
          command: 'ip access-list extended VISITOR-ISOLATE',
          explanation: 'Create named Extended ACL VISITOR-ISOLATE on the gateway router.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => Object.keys(d.acls).length > 0,
        },
        {
          command: 'deny ip 10.40.40.0 0.0.0.255 10.40.10.0 0.0.0.255',
          explanation: 'Block Visitor Wi-Fi (VLAN 40) from reaching Box Office (VLAN 10).',
          validModes: ['acl'],
          isDone: (d) =>
            Object.values(d.acls).some((rules) =>
              rules.some(
                (r) =>
                  r.action === 'deny' &&
                  (r.destination.includes('10.40.10.') || r.destination.includes('10.40.0.0'))
              )
            ),
        },
        {
          command: 'deny ip 10.40.40.0 0.0.0.255 10.40.20.0 0.0.0.255',
          explanation: 'Block Visitor Wi-Fi (VLAN 40) from reaching Outreach Office (VLAN 20).',
          validModes: ['acl'],
          isDone: (d) =>
            Object.values(d.acls).some((rules) =>
              rules.some(
                (r) =>
                  r.action === 'deny' &&
                  (r.destination.includes('10.40.20.') || r.destination.includes('10.40.0.0'))
              )
            ),
        },
        {
          command: 'permit ip any any',
          explanation: 'Permit visitors to browse the public Internet after denying internal subnets.',
          validModes: ['acl'],
          isDone: (d) =>
            Object.values(d.acls).some((rules) =>
              rules.some(
                (r) =>
                  r.action === 'permit' &&
                  ((r.protocol === 'ip' && r.destination === 'any') || r.port === 443)
              )
            ),
        },
        {
          command: 'int gi0/1',
          explanation: 'Select Visitor Wi-Fi gateway interface Gi0/1.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            Boolean(d.interfaces['Gi0/1']?.inboundAcl) ||
            (d.mode === 'interface' && d.selectedInterface === 'Gi0/1'),
        },
        {
          command: 'ip access-group VISITOR-ISOLATE in',
          explanation: 'Bind VISITOR-ISOLATE inbound on Gi0/1 to filter visitor packets immediately.',
          validModes: ['interface'],
          isDone: (d) => Boolean(d.interfaces['Gi0/1']?.inboundAcl),
        },
      ],
      check: (devices) => {
        const rtr = devices['csdc-rtr'];
        const toBox = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '10.40.10.10',
        });
        const toOut = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '10.40.20.10',
        });
        const toInet = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '93.184.216.34',
        });
        const ok = !toBox.permitted && !toOut.permitted && toInet.permitted;
        return {
          met: ok,
          detail: ok
            ? 'Inbound ACL blocks Visitor Wi-Fi → Box Office & Outreach while keeping Visitor Internet open.'
            : toBox.permitted
            ? 'Visitor Wi-Fi (10.40.40.x) can still reach Box Office VLAN (10.40.10.x)!'
            : toOut.permitted
            ? 'Visitor Wi-Fi (10.40.40.x) can still reach Outreach VLAN (10.40.20.x)!'
            : 'Visitor Wi-Fi Internet access (HTTPS/443) is blocked — add "permit ip any any" after the deny rules.',
        };
      },
    },
    {
      id: 'csdc-obj-console-sw',
      title: 'Apply Console Password Protection on Core Switch (CSDC-CORE-SW)',
      deviceId: 'csdc-sw',
      deviceHostname: 'CSDC-CORE-SW',
      points: 1,
      brief:
        'On CSDC-CORE-SW, configure line console 0 with a password and "login", set enable secret, and save with "wr".',
      studyHint:
        'On CSDC-CORE-SW: enable secret CsdcAdmin26 → line console 0 → password RackLock26 → login → end → wr',
      guidedSteps: [
        STEP_EN,
        STEP_CONF,
        {
          command: 'enable secret CsdcAdmin26',
          explanation: 'Set an encrypted Privileged EXEC password on the switch.',
          validModes: ['global-config'],
          isDone: (d) => d.enableSecretSet,
        },
        {
          command: 'line console 0',
          explanation: 'Enter physical Console port 0 configuration mode.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            (Boolean(d.consolePasswordSet) && Boolean(d.consoleLoginEnabled)) ||
            d.mode === 'line-console',
        },
        {
          command: 'password RackLock26',
          explanation: 'Set a strong console password to block Comms Alcove tampering.',
          validModes: ['line-console'],
          isDone: (d) => Boolean(d.consolePasswordSet),
        },
        {
          command: 'login',
          explanation: 'Enforce console authentication whenever a cable connects to console 0.',
          validModes: ['line-console'],
          isDone: (d) => Boolean(d.consoleLoginEnabled),
        },
        {
          command: 'end',
          explanation: 'Return to Privileged EXEC (#) to save the switch configuration.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.configSaved || d.mode === 'privileged',
        },
        {
          command: 'wr',
          explanation: 'Save CSDC-CORE-SW configuration to NVRAM.',
          validModes: ['privileged'],
          isDone: (d) => d.configSaved,
        },
      ],
      check: (devices) => {
        const sw = devices['csdc-sw'];
        const ok =
          Boolean(sw.consolePasswordSet) &&
          Boolean(sw.consoleLoginEnabled) &&
          sw.enableSecretSet &&
          sw.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'CSDC-CORE-SW console 0 password, login, enable secret & NVRAM save verified.'
            : `Check CSDC-CORE-SW: enable secret (${sw.enableSecretSet ? 'OK' : 'missing'}), console password (${sw.consolePasswordSet ? 'OK' : 'missing'}), console login (${sw.consoleLoginEnabled ? 'OK' : 'missing'}), saved (${sw.configSaved ? 'OK' : 'run wr'}).`,
        };
      },
    },
    {
      id: 'csdc-obj-console-rtr',
      title: 'Apply Console Password Protection on Gateway Router (CSDC-GW-RTR)',
      deviceId: 'csdc-rtr',
      deviceHostname: 'CSDC-GW-RTR',
      points: 1,
      brief:
        'On CSDC-GW-RTR, configure line console 0 with a password and "login", set enable secret, and save with "wr".',
      studyHint:
        'On CSDC-GW-RTR: enable secret CsdcAdmin26 → line console 0 → password RackLock26 → login → end → wr',
      guidedSteps: [
        STEP_EN,
        STEP_CONF,
        {
          command: 'enable secret CsdcAdmin26',
          explanation: 'Set an encrypted Privileged EXEC password on the gateway router.',
          validModes: ['global-config'],
          isDone: (d) => d.enableSecretSet,
        },
        {
          command: 'line console 0',
          explanation: 'Enter physical Console port 0 configuration mode.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) =>
            (Boolean(d.consolePasswordSet) && Boolean(d.consoleLoginEnabled)) ||
            d.mode === 'line-console',
        },
        {
          command: 'password RackLock26',
          explanation: 'Set a strong console password to prevent physical router hijacking.',
          validModes: ['line-console'],
          isDone: (d) => Boolean(d.consolePasswordSet),
        },
        {
          command: 'login',
          explanation: 'Require console login authentication.',
          validModes: ['line-console'],
          isDone: (d) => Boolean(d.consoleLoginEnabled),
        },
        {
          command: 'end',
          explanation: 'Return to Privileged EXEC (#) before saving.',
          validModes: ALL_CONFIG_MODES,
          isDone: (d) => d.configSaved || d.mode === 'privileged',
        },
        {
          command: 'wr',
          explanation: 'Save CSDC-GW-RTR configuration to NVRAM.',
          validModes: ['privileged'],
          isDone: (d) => d.configSaved,
        },
      ],
      check: (devices) => {
        const rtr = devices['csdc-rtr'];
        const ok =
          Boolean(rtr.consolePasswordSet) &&
          Boolean(rtr.consoleLoginEnabled) &&
          rtr.enableSecretSet &&
          rtr.configSaved;
        return {
          met: ok,
          detail: ok
            ? 'CSDC-GW-RTR console 0 password, login, enable secret & NVRAM save verified.'
            : `Check CSDC-GW-RTR: enable secret (${rtr.enableSecretSet ? 'OK' : 'missing'}), console password (${rtr.consolePasswordSet ? 'OK' : 'missing'}), console login (${rtr.consoleLoginEnabled ? 'OK' : 'missing'}), saved (${rtr.configSaved ? 'OK' : 'run wr'}).`,
        };
      },
    },
  ],
  probes: [
    {
      id: 'csdc-p-visitor-boxoffice',
      title: 'Visitor Wi-Fi → Admissions Box Office VLAN 10',
      category: 'security',
      sourceId: 'csdc-ep-wap',
      sourceLabel: 'Visitor Wi-Fi (10.40.40.25)',
      destinationId: 'csdc-ep-boxoffice',
      destinationLabel: 'BoxOffice PC1 (10.40.10.10)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['csdc-ep-wap', 'csdc-sw', 'csdc-rtr', 'csdc-ep-boxoffice'],
      evaluate: (devices) => {
        const rtr = devices['csdc-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '10.40.10.10',
        });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'csdc-rtr',
              traceDetail: `Dropped at CSDC-GW-RTR Gi0/1 (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'BREACH: Visitor Wi-Fi reached Admissions Box Office payment VLAN!',
            };
      },
    },
    {
      id: 'csdc-p-visitor-outreach',
      title: 'Visitor Wi-Fi → Outreach Office VLAN 20',
      category: 'security',
      sourceId: 'csdc-ep-wap',
      sourceLabel: 'Visitor Wi-Fi (10.40.40.25)',
      destinationId: 'csdc-ep-outreach',
      destinationLabel: 'Outreach PC1 (10.40.20.10)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['csdc-ep-wap', 'csdc-sw', 'csdc-rtr', 'csdc-ep-outreach'],
      evaluate: (devices) => {
        const rtr = devices['csdc-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '10.40.20.10',
        });
        return !acl.permitted
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'csdc-rtr',
              traceDetail: `Dropped at CSDC-GW-RTR Gi0/1 (${acl.matchedRule}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: 'BREACH: Visitor Wi-Fi reached Outreach Office VLAN!',
            };
      },
    },
    {
      id: 'csdc-p-kiosk-boxoffice',
      title: 'Public STEM Kiosks → Box Office (L2 Isolation)',
      category: 'security',
      sourceId: 'csdc-ep-kiosks',
      sourceLabel: 'Kiosk A1 (Fa0/3)',
      destinationId: 'csdc-ep-boxoffice',
      destinationLabel: 'BoxOffice PC1 (Fa0/1)',
      protocol: 'icmp',
      expectedOutcome: 'BLOCKED',
      pathNodeIds: ['csdc-ep-kiosks', 'csdc-sw', 'csdc-ep-boxoffice'],
      evaluate: (devices) => {
        const sw = devices['csdc-sw'];
        const vKiosk = sw.interfaces['Fa0/3']?.accessVlan;
        const vBox = sw.interfaces['Fa0/1']?.accessVlan;
        return vKiosk !== vBox
          ? {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'csdc-sw',
              traceDetail: `Isolated at Layer 2 on CSDC-CORE-SW (Kiosk VLAN ${vKiosk} ≠ Box Office VLAN ${vBox}).`,
            }
          : {
              actualOutcome: 'PERMITTED',
              traceDetail: `FLAT LAN BREACH: Public STEM Kiosks share VLAN ${vKiosk} with Box Office!`,
            };
      },
    },
    {
      id: 'csdc-p-visitor-internet',
      title: 'Visitor Wi-Fi → Public Internet HTTPS (Continuity)',
      category: 'continuity',
      sourceId: 'csdc-ep-wap',
      sourceLabel: 'Visitor Wi-Fi (10.40.40.25)',
      destinationId: 'csdc-ep-wan',
      destinationLabel: 'Public Internet (443)',
      protocol: 'tcp',
      port: 443,
      expectedOutcome: 'PERMITTED',
      pathNodeIds: ['csdc-ep-wap', 'csdc-sw', 'csdc-rtr', 'csdc-ep-wan'],
      evaluate: (devices) => {
        const rtr = devices['csdc-rtr'];
        const acl = evaluateAclAgainstPacket(rtr, 'Gi0/1', 'in', {
          protocol: 'tcp',
          port: 443,
          sourceIp: '10.40.40.25',
          destinationIp: '93.184.216.34',
        });
        return acl.permitted
          ? {
              actualOutcome: 'PERMITTED',
              traceDetail: 'Visitor Wi-Fi companion app & web browsing (HTTPS/443) works cleanly.',
            }
          : {
              actualOutcome: 'BLOCKED',
              stoppedAtNodeId: 'csdc-rtr',
              traceDetail: `OUTAGE: Visitor Wi-Fi internet blocked at CSDC-GW-RTR (${acl.matchedRule}).`,
            };
      },
    },
  ],
};

export function createInitialSiteDevices(): Record<string, LabDeviceState> {
  return cloneLabDevices(CSDC_PACKET_BLUEPRINT.devices);
}

function getBandFromPercent(percent: number): TLevelBand {
  if (percent >= 80) return 3;
  if (percent >= 60) return 2;
  if (percent >= 40) return 1;
  return 0;
}

export function getTask1DesignGrade(totalMarks: number): TLevelGrade {
  const pct = (totalMarks / 51) * 100;
  if (pct >= 80) return 'Distinction';
  if (pct >= 65) return 'Merit';
  if (pct >= 50) return 'Pass';
  return 'Working Towards Pass';
}

const CSDC_CONTEXT_KEYWORDS = [
  'admissions',
  'box office',
  'boxoffice',
  'ticket',
  'tablet',
  'gift aid',
  'outreach',
  'digital media',
  'discovery',
  'zone a',
  'zone b',
  'zone c',
  'zone d',
  'robotics',
  'climate',
  'quantum',
  'deep space',
  'kiosk',
  'wap',
  'wi-fi',
  'wifi',
  'glass',
  'window',
  'harbourside',
  'bristol',
  'emergency exit',
  'staff side',
  'connecting staff',
  'main public',
  'comms',
  'rack',
  'alcove',
  'visitor',
  'payment',
  'personal data',
  'blueprint',
];

const INDUSTRY_VOCAB_TERMS = [
  'vlan',
  'acl',
  'access control',
  'wpa2',
  'ssid',
  'encryption',
  'segmentation',
  'gdpr',
  'pci-dss',
  'pci dss',
  'firewall',
  'authentication',
  'least privilege',
  'tailgating',
  'shoulder surfing',
  'malware',
  'phishing',
  'rogue',
  'evil twin',
  'mitm',
  'eavesdropping',
  'console',
  'port security',
  'physical security',
  'kiosk',
  'usb',
  'rfid',
  'cctv',
  'mdm',
  'confidentiality',
  'integrity',
  'availability',
  'dos',
  'ddos',
  'lateral movement',
  'incident response',
  'acceptable use',
  'signal bleed',
];

function countKeywordMatches(text: string, terms: string[]): string[] {
  const lower = text.toLowerCase();
  return terms.filter((t) => lower.includes(t));
}

export interface RowCoachingCheck {
  id: string;
  label: string;
  met: boolean;
  hint: string;
}

export interface RowCoachingSummary {
  readyForBand3: boolean;
  metCount: number;
  totalCount: number;
  checks: RowCoachingCheck[];
  nextTip: string;
}

/**
 * Pure per-row coaching helper for Activity A (Risk Assessment) in Study Mode.
 * Mirrors the exact thresholds used in evaluateActivityA so students see why a row earns full marks.
 */
export function evaluateRiskRowChecklist(row: RiskAssessmentRow): RowCoachingSummary {
  const combined = `${row.threat} ${row.likelihoodReason} ${row.vulnerability} ${row.assets} ${row.impact} ${row.additionalInfo}`;
  const hasBlueprintRef = countKeywordMatches(combined, CSDC_CONTEXT_KEYWORDS).length >= 2;
  const checks: RowCoachingCheck[] = [
    {
      id: 'threat',
      label: 'Threat',
      met: row.threat.trim().length >= 14,
      hint: 'Name a specific threat (e.g. Evil Twin, tailgating, USB malware, shoulder surfing).',
    },
    {
      id: 'likelihood',
      label: 'Likelihood Reason',
      met: row.likelihoodReason.trim().length >= 12,
      hint: 'Explain why this is Low/Medium/High using CSDC visitor footfall or Blueprint layout.',
    },
    {
      id: 'vulnerability',
      label: 'Vulnerability',
      met: row.vulnerability.trim().length >= 22,
      hint: 'State the specific security weakness (e.g. flat LAN, open SSID, unlocked rack).',
    },
    {
      id: 'assets',
      label: 'Assets',
      met: row.assets.trim().length >= 10,
      hint: 'Name exact CSDC assets (e.g. BoxOffice PC1–PC4, 4 Tablets, Kiosk A1–D3, CSDC-CORE-SW).',
    },
    {
      id: 'impact',
      label: 'Impact',
      met: row.impact.trim().length >= 22,
      hint: 'Describe concrete harm (e.g. UK GDPR / PCI-DSS fines, card fraud, downtime).',
    },
    {
      id: 'blueprint',
      label: 'CSDC Context',
      met: hasBlueprintRef,
      hint: 'Reference at least 2 specific CSDC rooms, devices, or Site Blueprint features.',
    },
  ];
  const metCount = checks.filter((c) => c.met).length;
  const firstMissing = checks.find((c) => !c.met);
  return {
    readyForBand3: metCount === checks.length,
    metCount,
    totalCount: checks.length,
    checks,
    nextTip: firstMissing
      ? firstMissing.hint
      : 'Band-3 ready risk entry — strong structure and CSDC Bristol context.',
  };
}

/**
 * Pure per-row coaching helper for Activity B (Security Requirements) in Study Mode.
 */
export function evaluateRequirementRowChecklist(
  row: SecurityRequirementRow,
  validRiskIds: Set<string>
): RowCoachingSummary {
  const combined = `${row.measureName} ${row.howUsed} ${row.locationOrDevice} ${row.securityImpact}`;
  const hasVocab = countKeywordMatches(combined, INDUSTRY_VOCAB_TERMS).length >= 1;
  const checks: RowCoachingCheck[] = [
    {
      id: 'riskLink',
      label: 'Linked to Activity A',
      met: Boolean(row.linkedRiskId && validRiskIds.has(row.linkedRiskId)),
      hint: 'Select which Activity A Risk (R1, R2...) this security requirement mitigates.',
    },
    {
      id: 'name',
      label: 'Measure Name',
      met: row.measureName.trim().length >= 8,
      hint: 'Name the exact control (e.g. VLAN Segmentation & Router ACLs, RFID Door Lock).',
    },
    {
      id: 'howUsed',
      label: 'How Used',
      met: row.howUsed.trim().length >= 30,
      hint: 'Explain clearly how engineers or CSDC staff configure and operate this control.',
    },
    {
      id: 'location',
      label: 'Location / Device',
      met: row.locationOrDevice.trim().length >= 10,
      hint: 'Specify exact CSDC devices or rooms (e.g. CSDC-CORE-SW, WAP-A to WAP-D, Comms Alcove).',
    },
    {
      id: 'impact',
      label: 'Security Impact',
      met: row.securityImpact.trim().length >= 30 && hasVocab,
      hint: 'Explain the CIA/network security effect using industry terms (Confidentiality, VLAN, ACL, WPA2).',
    },
  ];
  const metCount = checks.filter((c) => c.met).length;
  const firstMissing = checks.find((c) => !c.met);
  return {
    readyForBand3: metCount === checks.length,
    metCount,
    totalCount: checks.length,
    checks,
    nextTip: firstMissing
      ? firstMissing.hint
      : 'Band-3 ready control — linked to risk with clear implementation and security impact.',
  };
}

function isSubstantiveRiskRow(r: RiskAssessmentRow): boolean {
  return (
    r.threat.trim().length >= 8 &&
    r.vulnerability.trim().length >= 10 &&
    r.assets.trim().length >= 5 &&
    r.impact.trim().length >= 10
  );
}

/**
 * Pure Activity A Rubric Evaluator (0–18 marks).
 */
export function evaluateActivityA(rows: RiskAssessmentRow[]): ActivityAEvaluation {
  const validRows = rows.filter(isSubstantiveRiskRow);
  const domainsCovered = Array.from(new Set(validRows.map((r) => r.domainTag)));

  let coverageMarks = 0;
  if (validRows.length >= 6 && domainsCovered.length >= 5) coverageMarks = 6;
  else if (validRows.length >= 5 && domainsCovered.length >= 4) coverageMarks = 5;
  else if (validRows.length >= 4 && domainsCovered.length >= 3) coverageMarks = 4;
  else if (validRows.length >= 3 && domainsCovered.length >= 2) coverageMarks = 3;
  else if (validRows.length >= 2) coverageMarks = 2;
  else if (validRows.length === 1) coverageMarks = 1;

  let completeRows = 0;
  for (const r of validRows) {
    const hasReason = r.likelihoodReason.trim().length >= 12;
    const hasRichFields =
      r.threat.trim().length >= 14 &&
      r.vulnerability.trim().length >= 22 &&
      r.assets.trim().length >= 10 &&
      r.impact.trim().length >= 22;
    if (hasReason && hasRichFields) completeRows++;
  }
  const structureMarks = Math.min(6, Math.round((completeRows / 5) * 6));

  const combinedText = validRows
    .map(
      (r) =>
        `${r.threat} ${r.likelihoodReason} ${r.vulnerability} ${r.assets} ${r.impact} ${r.additionalInfo}`
    )
    .join(' ');
  const contextMatches = countKeywordMatches(combinedText, CSDC_CONTEXT_KEYWORDS);
  const hasLegalOrBizImpact =
    /gdpr|pci|fine|reputation|downtime|financial|legal|ico|breach|theft/i.test(combinedText);

  let depthMarks = 0;
  if (validRows.length > 0) {
    if (contextMatches.length >= 10 && hasLegalOrBizImpact) depthMarks = 6;
    else if (contextMatches.length >= 8 && hasLegalOrBizImpact) depthMarks = 5;
    else if (contextMatches.length >= 6) depthMarks = 4;
    else if (contextMatches.length >= 4) depthMarks = 3;
    else if (contextMatches.length >= 2) depthMarks = 2;
    else depthMarks = 1;
  }

  const marks = Math.min(18, coverageMarks + structureMarks + depthMarks);
  const strengths: string[] = [];
  const improvements: string[] = [];

  if (domainsCovered.length >= 4) {
    strengths.push(
      `Strong risk breadth across ${domainsCovered.length}/5 site risk domains (${domainsCovered.join(', ')}).`
    );
  } else {
    improvements.push(
      'Expand Activity A to cover all 5 CSDC risk domains: Physical (doors/glazing/Comms Alcove), Wireless (WAP-A to WAP-D), Network segmentation, Financial/Personal data (Box Office & Tablets), and Public STEM Kiosks.'
    );
  }

  if (completeRows >= 4) {
    strengths.push(
      `${completeRows} risk entries thoroughly justify Threat, Likelihood, Vulnerability, Assets, and Impact.`
    );
  } else {
    improvements.push(
      'Provide fuller detail in every required column (especially Likelihood rationale, specific Vulnerability, and concrete Impact) across at least 5–6 distinct risks.'
    );
  }

  if (contextMatches.length < 6) {
    improvements.push(
      'Reference specific Site Blueprint features (North Glass Walls 1–2, South Street Window, Comms Alcove, Rear Emergency Exit, Staff Side Entry, WAP-A/B placement, Ticketing Tablets, Kiosks A1–D3).'
    );
  }

  return {
    marks,
    maxMarks: 18,
    band: getBandFromPercent(Math.round((marks / 18) * 100)),
    validRowCount: validRows.length,
    domainsCovered,
    coverageMarks,
    structureMarks,
    depthMarks,
    strengths,
    improvements,
  };
}

function isSubstantiveRequirementRow(r: SecurityRequirementRow): boolean {
  return (
    r.measureName.trim().length >= 5 &&
    r.howUsed.trim().length >= 15 &&
    r.locationOrDevice.trim().length >= 5 &&
    r.securityImpact.trim().length >= 15
  );
}

/**
 * Pure Activity B Rubric Evaluator (0–18 marks).
 */
export function evaluateActivityB(
  rows: SecurityRequirementRow[],
  riskRows: RiskAssessmentRow[]
): ActivityBEvaluation {
  const validRows = rows.filter(isSubstantiveRequirementRow);
  const categoryCounts: Record<RequirementCategory, number> = {
    Physical: 0,
    Technical: 0,
    Administrative: 0,
  };
  for (const r of validRows) {
    categoryCounts[r.category]++;
  }

  const validRiskIds = new Set(riskRows.map((r) => r.id));
  const linkedToActivityACount = validRows.filter(
    (r) => r.linkedRiskId && validRiskIds.has(r.linkedRiskId)
  ).length;

  const categoriesCovered = (['Physical', 'Technical', 'Administrative'] as RequirementCategory[]).filter(
    (c) => categoryCounts[c] > 0
  ).length;
  let balanceMarks = 0;
  if (
    categoriesCovered === 3 &&
    validRows.length >= 6 &&
    categoryCounts.Physical >= 2 &&
    categoryCounts.Technical >= 2 &&
    categoryCounts.Administrative >= 2
  ) {
    balanceMarks = 6;
  } else if (categoriesCovered === 3 && validRows.length >= 5) {
    balanceMarks = 5;
  } else if (categoriesCovered === 3 && validRows.length >= 3) {
    balanceMarks = 4;
  } else if (categoriesCovered === 2 && validRows.length >= 3) {
    balanceMarks = 3;
  } else if (validRows.length >= 2) {
    balanceMarks = 2;
  } else if (validRows.length === 1) {
    balanceMarks = 1;
  }

  const richRows = validRows.filter(
    (r) =>
      r.measureName.trim().length >= 8 &&
      r.howUsed.trim().length >= 30 &&
      r.locationOrDevice.trim().length >= 10 &&
      r.securityImpact.trim().length >= 30
  ).length;
  const traceabilityRatio =
    validRows.length > 0 ? linkedToActivityACount / validRows.length : 0;
  let traceabilityMarks = 0;
  if (richRows >= 5 && traceabilityRatio >= 0.8) traceabilityMarks = 6;
  else if (richRows >= 4 && traceabilityRatio >= 0.6) traceabilityMarks = 5;
  else if (richRows >= 3 && traceabilityRatio >= 0.5) traceabilityMarks = 4;
  else if (validRows.length >= 2) traceabilityMarks = Math.min(3, validRows.length);
  else if (validRows.length === 1) traceabilityMarks = 1;

  const combined = validRows
    .map((r) => `${r.measureName} ${r.howUsed} ${r.locationOrDevice} ${r.securityImpact}`)
    .join(' ');
  const contextMatches = countKeywordMatches(combined, CSDC_CONTEXT_KEYWORDS);
  const vocabMatches = countKeywordMatches(combined, INDUSTRY_VOCAB_TERMS);
  let depthMarks = 0;
  if (validRows.length > 0) {
    if (contextMatches.length >= 7 && vocabMatches.length >= 7) depthMarks = 6;
    else if (contextMatches.length >= 5 && vocabMatches.length >= 5) depthMarks = 5;
    else if (contextMatches.length >= 4 && vocabMatches.length >= 3) depthMarks = 4;
    else if (vocabMatches.length >= 2) depthMarks = 3;
    else if (validRows.length >= 2) depthMarks = 2;
    else depthMarks = 1;
  }

  const marks = Math.min(18, balanceMarks + traceabilityMarks + depthMarks);
  const strengths: string[] = [];
  const improvements: string[] = [];

  if (categoriesCovered === 3) {
    strengths.push(
      `Balanced defence-in-depth across Physical (${categoryCounts.Physical}), Technical (${categoryCounts.Technical}), and Administrative (${categoryCounts.Administrative}) requirements.`
    );
  } else {
    const missing = (['Physical', 'Technical', 'Administrative'] as RequirementCategory[]).filter(
      (c) => categoryCounts[c] === 0
    );
    improvements.push(
      `Activity B requires all 3 control categories — add measures for: ${missing.join(', ')}.`
    );
  }

  if (linkedToActivityACount < validRows.length && validRows.length > 0) {
    improvements.push(
      'Link every Activity B requirement to a specific Activity A Risk ID so assessors can trace how each risk is mitigated.'
    );
  } else if (linkedToActivityACount >= 4) {
    strengths.push(
      `Clear risk-to-control traceability (${linkedToActivityACount} requirements directly linked to Activity A risks).`
    );
  }

  if (richRows < 4) {
    improvements.push(
      'Detail all 4 required fields per measure: specific Measure Name, How It Is Used, exact CSDC Location/Device, and Impact on Network Security.'
    );
  }

  return {
    marks,
    maxMarks: 18,
    band: getBandFromPercent(Math.round((marks / 18) * 100)),
    validRowCount: validRows.length,
    categoryCounts,
    linkedToActivityACount,
    balanceMarks,
    traceabilityMarks,
    depthMarks,
    strengths,
    improvements,
  };
}

export function isWapHardened(wap: SiteWapState): { ok: boolean; reason: string } {
  const cleanSsid = wap.ssid.trim();
  const cleanPass = wap.passphrase.trim();
  const weakPasswords = ['password', '12345678', 'csdc1234', 'admin123', 'guest123'];

  if (wap.securityMode !== 'WPA2-PSK') {
    return { ok: false, reason: 'Security must be WPA2-PSK (currently ' + wap.securityMode + ').' };
  }
  if (cleanPass.length < 8 || weakPasswords.includes(cleanPass.toLowerCase())) {
    return { ok: false, reason: 'Set a strong WPA2 passphrase (8+ characters, non-default).' };
  }
  if (
    !cleanSsid ||
    cleanSsid.toLowerCase() === 'default' ||
    cleanSsid.toLowerCase() === INTERNAL_STAFF_SSID.toLowerCase()
  ) {
    return {
      ok: false,
      reason: `Set a distinct Guest SSID (not "Default" or "${INTERNAL_STAFF_SSID}").`,
    };
  }
  if (wap.assignedVlan !== 40) {
    return { ok: false, reason: 'Assign this Visitor WAP to VLAN 40 (Visitor-WiFi).' };
  }
  return { ok: true, reason: `WPA2-PSK active on SSID "${cleanSsid}" (VLAN 40).` };
}

/**
 * Pure Activity C Evaluator (0–9 marks).
 */
export function evaluateActivityC(
  devices: Record<string, LabDeviceState>,
  waps: SiteWapState[]
): ActivityCEvaluation {
  const cliObjectives: ActivityCObjectiveResult[] = CSDC_PACKET_BLUEPRINT.objectives.map((obj) => {
    const res = obj.check(devices);
    return {
      id: obj.id,
      title: obj.title,
      deviceLabel: obj.deviceHostname,
      marks: obj.points,
      earned: res.met ? obj.points : 0,
      met: res.met,
      detail: res.detail,
    };
  });

  const wapChecks = waps.map((w) => ({ wap: w, res: isWapHardened(w) }));
  const hardenedWaps = wapChecks.filter((c) => c.res.ok).length;
  const allWapsOk = waps.length > 0 && hardenedWaps === waps.length;
  const firstBadWap = wapChecks.find((c) => !c.res.ok);
  const wapObjective: ActivityCObjectiveResult = {
    id: 'csdc-obj-waps',
    title: 'Configure WPA2-PSK & Distinct Guest SSID on Discovery WAPs (Zones A–D)',
    deviceLabel: 'WAP-A to WAP-D',
    marks: 2,
    earned: allWapsOk ? 2 : hardenedWaps >= 2 ? 1 : 0,
    met: allWapsOk,
    detail: allWapsOk
      ? `All ${waps.length} Discovery Zone WAP groups hardened with WPA2-PSK, distinct Guest SSIDs & VLAN 40.`
      : `${hardenedWaps}/${waps.length} WAP groups secured. ${firstBadWap ? `${firstBadWap.wap.label}: ${firstBadWap.res.reason}` : ''}`,
  };

  const probes: PacketProbeResult[] = CSDC_PACKET_BLUEPRINT.probes.map((probe) => {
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

  const probesPassedCount = probes.filter((p) => p.passed).length;
  const allProbesPass = probesPassedCount === probes.length;
  const probeObjective: ActivityCObjectiveResult = {
    id: 'csdc-obj-probes',
    title: 'Pass End-to-End Packet Verification (Visitor Isolated + Internet Working)',
    deviceLabel: 'Full Topology',
    marks: 1,
    earned: allProbesPass ? 1 : 0,
    met: allProbesPass,
    detail: allProbesPass
      ? 'All 4 live packet traces verified (Visitor isolated from Box Office/Outreach; Internet open).'
      : `${probesPassedCount}/${probes.length} packet traces passing — fix remaining VLAN/ACL blocks.`,
  };

  const objectives = [...cliObjectives, wapObjective, probeObjective];
  const marks = Math.min(
    9,
    objectives.reduce((sum, o) => sum + o.earned, 0)
  );

  const commandTranscript: string[] = [];
  for (const dev of Object.values(devices)) {
    if (dev.commandHistory.length > 0) {
      commandTranscript.push(`[${dev.hostname}] ${dev.commandHistory.join(' ; ')}`);
    }
  }
  for (const wap of waps) {
    commandTranscript.push(
      `[${wap.id.toUpperCase()}] SSID="${wap.ssid}" Security=${wap.securityMode} VLAN=${wap.assignedVlan} TX=${wap.txPower}`
    );
  }

  return {
    marks,
    maxMarks: 9,
    band: getBandFromPercent(Math.round((marks / 9) * 100)),
    objectives,
    probes,
    objectivesMetCount: objectives.filter((o) => o.met).length,
    totalObjectives: objectives.length,
    probesPassedCount,
    totalProbes: probes.length,
    commandTranscript,
  };
}

/**
 * Pure Quality of Communication Evaluator (0–6 marks).
 */
export function evaluateQualityOfCommunication(
  risks: RiskAssessmentRow[],
  requirements: SecurityRequirementRow[]
): CommunicationQualityEvaluation {
  const validRisks = risks.filter(isSubstantiveRiskRow);
  const validReqs = requirements.filter(isSubstantiveRequirementRow);
  const allText = [
    ...validRisks.map(
      (r) =>
        `${r.threat} ${r.likelihoodReason} ${r.vulnerability} ${r.assets} ${r.impact} ${r.additionalInfo}`
    ),
    ...validReqs.map(
      (r) => `${r.measureName} ${r.howUsed} ${r.locationOrDevice} ${r.securityImpact}`
    ),
  ].join(' ');

  const totalWords = allText.trim() ? allText.trim().split(/\s+/).length : 0;
  const matchedTerms = countKeywordMatches(allText, INDUSTRY_VOCAB_TERMS);

  let vocabularyMarks = 0;
  if (matchedTerms.length >= 8) vocabularyMarks = 2;
  else if (matchedTerms.length >= 3) vocabularyMarks = 1;

  let audienceMarks = 0;
  if (totalWords >= 160 && validRisks.length >= 3 && validReqs.length >= 3) audienceMarks = 2;
  else if (totalWords >= 60 && (validRisks.length >= 2 || validReqs.length >= 2)) audienceMarks = 1;

  const validRiskIds = new Set(validRisks.map((r) => r.id));
  const linkedCount = validReqs.filter((r) => validRiskIds.has(r.linkedRiskId)).length;
  const contextRefs = countKeywordMatches(allText, CSDC_CONTEXT_KEYWORDS);
  let clarityMarks = 0;
  if (linkedCount >= 3 && contextRefs.length >= 6) clarityMarks = 2;
  else if (linkedCount >= 1 || contextRefs.length >= 3) clarityMarks = 1;

  const marks = Math.min(6, vocabularyMarks + audienceMarks + clarityMarks);
  const feedback =
    marks >= 5
      ? 'High-quality industry communication: accurate terminology, clear client-ready reasoning, and traceable documentation.'
      : marks >= 3
      ? 'Sound technical vocabulary and structure; link more Activity B controls to Activity A risks and reference specific CSDC rooms/devices for full 6/6 QoC marks.'
      : 'Expand written explanations using standard cyber terminology (VLAN, ACL, WPA2, SSID, UK GDPR, PCI-DSS) and link Activity B requirements directly to Activity A risks.';

  return {
    marks,
    maxMarks: 6,
    vocabularyMarks,
    audienceMarks,
    clarityMarks,
    matchedTerms,
    feedback,
  };
}

export function evaluateTask1Design(params: {
  risks: RiskAssessmentRow[];
  requirements: SecurityRequirementRow[];
  devices: Record<string, LabDeviceState>;
  waps: SiteWapState[];
}): Task1DesignEvaluation {
  const activityA = evaluateActivityA(params.risks);
  const activityB = evaluateActivityB(params.requirements, params.risks);
  const activityC = evaluateActivityC(params.devices, params.waps);
  const qoc = evaluateQualityOfCommunication(params.risks, params.requirements);

  const totalMarks = Math.min(51, activityA.marks + activityB.marks + activityC.marks + qoc.marks);
  const percent = Math.round((totalMarks / 51) * 100);

  return {
    totalMarks,
    maxMarks: 51,
    percent,
    grade: getTask1DesignGrade(totalMarks),
    activityA,
    activityB,
    activityC,
    qoc,
  };
}

/**
 * Adapts a 51-mark Task 1 Design evaluation into FinalExamReport so it syncs seamlessly
 * to Firestore examAttempts & the Tutor Console without changing Firestore rules.
 */
export function buildTask1DesignFinalReport(
  evalResult: Task1DesignEvaluation,
  mode: GameMode,
  elapsedSeconds: number
): FinalExamReport {
  const actAPct = Math.round((evalResult.activityA.marks / 18) * 100);
  const actBPct = Math.round((evalResult.activityB.marks / 18) * 100);
  const actCPct = Math.round((evalResult.activityC.marks / 9) * 100);
  const qocPct = Math.round((evalResult.qoc.marks / 6) * 100);

  return {
    scenarioId: CSDC_TASK1_BRIEF.id,
    scenarioTitle: 'Task 1 Mock · CSDC Bristol Harbourside (51 Marks)',
    mode,
    responseFormat: 'written',
    totalPoints: evalResult.totalMarks,
    maxPoints: 51,
    overallPercent: evalResult.percent,
    grade: evalResult.grade,
    task1aPercent: actAPct,
    task1aBand: evalResult.activityA.band,
    task1bPercent: actBPct,
    task1bBand: evalResult.activityB.band,
    task1cPercent: actCPct,
    task1cBand: evalResult.activityC.band,
    budgetSpent: 0,
    budgetLimit: 0,
    averageInherentRisk: 0,
    averageResidualRisk: 0,
    elapsedSeconds,
    evidenceBonusPoints: evalResult.qoc.marks,
    pushbackBonusPoints: 0,
    packetLabPoints: evalResult.activityC.marks,
    packetLabMax: 9,
    packetLabBand: evalResult.activityC.band,
    attacksBlocked: evalResult.activityC.probesPassedCount,
    totalAttacks: evalResult.activityC.totalProbes,
    simulatedLossGbp: 0,
    poScores: {
      po1: actCPct,
      po2: Math.round((actAPct + actBPct) / 2),
      po3: qocPct,
    },
    strengths: [
      ...evalResult.activityA.strengths,
      ...evalResult.activityB.strengths,
      ...(evalResult.activityC.marks >= 7
        ? [
            `Activity C Packet Tracer Lab verified (${evalResult.activityC.marks}/9 marks, ${evalResult.activityC.probesPassedCount}/${evalResult.activityC.totalProbes} probes passing).`,
          ]
        : []),
    ].slice(0, 5),
    improvements: [
      ...evalResult.activityA.improvements,
      ...evalResult.activityB.improvements,
      ...(evalResult.activityC.marks < 9
        ? [
            `Complete remaining Activity C Packet Tracer checks (${evalResult.activityC.objectivesMetCount}/${evalResult.activityC.totalObjectives} met).`,
          ]
        : []),
      ...(evalResult.qoc.marks < 5 ? [evalResult.qoc.feedback] : []),
    ].slice(0, 5),
  };
}

export function saveTask1DesignDraft(draft: Task1DesignDraft): void {
  try {
    localStorage.setItem(TASK1_DESIGN_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota failures
  }
}

export function loadTask1DesignDraft(): Task1DesignDraft | null {
  try {
    const raw = localStorage.getItem(TASK1_DESIGN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Task1DesignDraft;
    if (!parsed || parsed.scenarioId !== 'csdc-bristol-task1') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTask1DesignDraft(): void {
  try {
    localStorage.removeItem(TASK1_DESIGN_STORAGE_KEY);
  } catch {
    // ignore
  }
}
