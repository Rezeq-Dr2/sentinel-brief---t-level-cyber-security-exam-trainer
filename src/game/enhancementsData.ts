import { JustificationOption } from './types';
import {
  EXAM_SCALE_BOARDROOM_PUSHBACK,
  EXAM_SCALE_SLEUTH_SPECS,
} from './examScaleScenario';

export interface NodeSleuthSpec {
  scanActionLabel: string;
  scanCommand: string;
  /** 0-based line indices within node.evidence.content that serve as smoking-gun proof */
  smokingGunLines: number[];
  evidenceHint: string;
}

export interface BoardroomPushbackSpec {
  scenarioId: string;
  executiveName: string;
  executiveRole: string;
  subject: string;
  challengeMessage: string;
  promptQuestion: string;
  modelRebuttal: string;
  options: JustificationOption[];
  writtenKeywords: {
    rootCause: string[];
    riskOrLaw: string[];
    costValue: string[];
  };
}

export const NODE_SLEUTH_SPECS: Record<string, NodeSleuthSpec> = {
  // Scenario 1: Pennine MedTech Clinics
  'pm-edge-fw': {
    scanActionLabel: 'Run Perimeter Port Scan & Auth Check',
    scanCommand: 'nmap -sV 203.0.113.14 && cat auth-policy.conf',
    smokingGunLines: [2, 5, 6, 7],
    evidenceHint: 'Look for exposed remote ports, active failed logins, or disabled MFA.',
  },
  'pm-ad-dc': {
    scanActionLabel: 'Dump Domain Password Policy & Groups',
    scanCommand: 'net accounts /domain && gpresult /scope:computer',
    smokingGunLines: [0, 1, 3, 4, 5],
    evidenceHint: 'Check password length, excessive Domain Admins, and shared accounts.',
  },
  'pm-clin-laptops': {
    scanActionLabel: 'Query Intune MDM Fleet Compliance',
    scanCommand: 'mdm-cli export --fleet clinician-laptops',
    smokingGunLines: [3, 4, 5],
    evidenceHint: 'Look for missing full-disk encryption and unencrypted local exports.',
  },
  'pm-ehr-db': {
    scanActionLabel: 'Inspect SQL Security Baseline',
    scanCommand: 'sqlcmd -Q "EXEC sp_security_baseline_check"',
    smokingGunLines: [],
    evidenceHint: 'Check patching, AES-256 encryption, TLS, VLAN isolation, and logging.',
  },
  'pm-server-room': {
    scanActionLabel: 'Review Physical Walkthrough Log',
    scanCommand: 'open facilities-walkthrough-corridor-b.memo',
    smokingGunLines: [1, 2, 3, 4],
    evidenceHint: 'Look for broken door locks, propped entry, unlocked racks, or missing CCTV.',
  },
  'pm-backup-nas': {
    scanActionLabel: 'Verify Backup & DR Restore Drill',
    scanCommand: 'backup-cli status --verify-immutability',
    smokingGunLines: [],
    evidenceHint: 'Verify 3-2-1 strategy, Object Lock immutability, MFA, and recent restore tests.',
  },

  // Scenario 2: Severn Logistics & Freight
  'sl-dispatch-srv': {
    scanActionLabel: 'Run OpenVAS Vulnerability Scan',
    scanCommand: 'openvas-cli --target 172.16.10.5 --report summary',
    smokingGunLines: [1, 2, 3],
    evidenceHint: 'Check whether the OS is End of Life and whether legacy protocols like SMBv1 are enabled.',
  },
  'sl-ot-scanners': {
    scanActionLabel: 'Inspect Switch VLAN & Routing Table',
    scanCommand: 'show vlan brief && show ip route',
    smokingGunLines: [0, 1, 2, 4],
    evidenceHint: 'Check whether OT scanners, guest tablets, and Finance share one flat subnet.',
  },
  'sl-backup-drive': {
    scanActionLabel: 'Audit Backup Share Permissions',
    scanCommand: 'open backup-audit-bristol.memo',
    smokingGunLines: [0, 1, 2, 3],
    evidenceHint: 'Check for writable mapped drives, missing offsite copies, or untested restores.',
  },
  'sl-finance-mail': {
    scanActionLabel: 'Query DNS SPF/DKIM/DMARC Records',
    scanCommand: 'dig TXT severnlogistics.co.uk +short',
    smokingGunLines: [0, 1, 2, 4],
    evidenceHint: 'Look for permissive SPF (+all), missing DMARC, or live invoice spoofing tickets.',
  },
  'sl-edge-fw': {
    scanActionLabel: 'Audit Perimeter Firewall Ruleset',
    scanCommand: 'fw-cli audit --policy inbound',
    smokingGunLines: [],
    evidenceHint: 'Check Default-Deny rules, firmware patching, management MFA, and HA failover.',
  },
  'sl-gatehouse': {
    scanActionLabel: 'Inspect Site Perimeter Security Report',
    scanCommand: 'open depot-physical-audit.txt',
    smokingGunLines: [],
    evidenceHint: 'Check 24/7 staffing, ANPR barriers, ID badges, locked comms cabinet, and CCTV.',
  },

  // Scenario 3: Calder FinServe Advisory
  'cf-client-portal': {
    scanActionLabel: 'Pull OWASP ZAP Web Pentest Extract',
    scanCommand: 'zap-cli report --target portal.calderfinserve.co.uk',
    smokingGunLines: [1, 2, 3],
    evidenceHint: 'Look for raw SQL concatenation, disabled WAF, or proof of database extraction.',
  },
  'cf-vpn-gw': {
    scanActionLabel: 'Check NCSC CVE Firmware Advisory',
    scanCommand: 'vpn-cli version && ncsc-advisory-check EdgeVPN-4000',
    smokingGunLines: [0, 1, 2, 3],
    evidenceHint: 'Check firmware age, active CVSS 9.6 exploitation, and unapplied vendor patches.',
  },
  'cf-advisor-laptops': {
    scanActionLabel: 'Run Proxy & Cloud DLP Traffic Check',
    scanCommand: 'proxy-audit --group advisors --window 7d',
    smokingGunLines: [0, 1, 2, 3],
    evidenceHint: 'Look for unmonitored personal cloud uploads or missing DLP / CASB blocking.',
  },
  'cf-core-siem': {
    scanActionLabel: 'Audit Central Logging & Alerting Config',
    scanCommand: 'audit-cli status --log-retention --alerting',
    smokingGunLines: [0, 1, 2, 3],
    evidenceHint: 'Check log retention duration, centralised forwarding, and real-time alert rules.',
  },
  'cf-vault-phys': {
    scanActionLabel: 'Review Leeds Office Vault Audit',
    scanCommand: 'open leeds-building-audit.txt',
    smokingGunLines: [],
    evidenceHint: 'Check dual-factor biometric/RFID entry, precision cooling, fire suppression, and tamper seals.',
  },
  'cf-ad-identity': {
    scanActionLabel: 'Inspect Entra ID Conditional Access',
    scanCommand: 'entra-cli posture --check-mfa --check-pim',
    smokingGunLines: [],
    evidenceHint: 'Check FIDO2 MFA coverage, Just-In-Time PIM approvals, and legacy protocol blocking.',
  },
  ...EXAM_SCALE_SLEUTH_SPECS,
};

export const BOARDROOM_PUSHBACKS: Record<string, BoardroomPushbackSpec> = {
  'pennine-medtech': {
    scenarioId: 'pennine-medtech',
    executiveName: 'Claire Vance',
    executiveRole: 'Finance Director · Pennine MedTech Ltd',
    subject: 'Challenge on Q2 Security Spend',
    challengeMessage:
      '"Hold on — I have just seen the draft figures. Why should we spend £4,800 on RFID smartcard locks and dedicated cooling for the Clinic HQ Comms Room when we can just remove the wooden wedge and put a £20 \'Staff Only\' sign on the door?"',
    promptQuestion:
      'Defend proportionate physical security (Defence in Depth) to the Finance Director.',
    modelRebuttal:
      'A Staff Only sign is only a weak deterrent and leaves the broken lock and overheating root cause unfixed, so staff will prop the door open again. Installing RFID access, cooling, locked racks, CCTV, and a visitor log protects clinical Availability and meets NHS DSPT & UK GDPR Art. 32 at a proportionate £4,800 compared to regulatory fines.',
    options: [
      {
        id: 'bp-pm-1',
        band: 1,
        text: 'Signs never work in clinics and hackers might walk in, so we really need to spend the £4,800 to stay completely safe.',
        examinerNote:
          'Band 1 (Basic): Does not explain the overheating root cause, Defence in Depth, or NHS DSPT / UK GDPR justification.',
      },
      {
        id: 'bp-pm-2',
        band: 2,
        text: 'A sign does not fix the broken keypad or stop tailgating. Adding RFID locks, CCTV, and cooling keeps the door closed and protects the servers from tampering.',
        examinerNote:
          'Band 2 (Merit): Good practical rebuttal addressing airflow and physical locks, but misses UK GDPR / NHS DSPT compliance and cost proportionality.',
      },
      {
        id: 'bp-pm-3',
        band: 3,
        text: 'A sign is only a deterrent and ignores why staff propped the door open (airflow) and the broken latch. Dedicated cooling, RFID access, rack locks, CCTV, and a visitor log deliver preventative + detective Defence in Depth for Availability, satisfying NHS DSPT and UK GDPR Art. 32 at £4,800 — far less than breach downtime or ICO fines.',
        examinerNote:
          'Band 3 (Distinction): Solves the operational root cause, cites preventative/detective Defence in Depth, links to NHS DSPT & UK GDPR Art. 32, and frames cost against breach impact.',
      },
    ],
    writtenKeywords: {
      rootCause: ['cool', 'airflow', 'ventilation', 'wedge', 'broken', 'latch', 'keypad', 'rfid', 'smartcard', 'cctv', 'rack', 'deterrent', 'preventative', 'defence in depth', 'defense in depth'],
      riskOrLaw: ['gdpr', 'ico', 'dspt', 'nhs', 'iso', 'availability', 'tamper', 'sabotage', 'tailgat', 'breach', 'patient', 'compliance', 'fine'],
      costValue: ['4,800', '4800', 'proportionate', 'cost', 'budget', 'fine', 'downtime', 'outage', 'cheaper', 'worth', 'value', 'sme'],
    },
  },
  'severn-logistics': {
    scenarioId: 'severn-logistics',
    executiveName: 'Graham Patel',
    executiveRole: 'Operations Director · Severn Logistics Group',
    subject: 'Hardware Refresh vs Network Segmentation',
    challengeMessage:
      '"Our warehouse supervisor says we should spend £19,500 replacing all 60 Android scanners immediately instead of reconfiguring switches for VLAN segmentation. Wouldn\'t brand-new hardware be safer?"',
    promptQuestion:
      'Explain why VLAN segmentation is the proportionate Band 3 choice over replacing all 60 scanners.',
    modelRebuttal:
      'Spending £19,500 on new scanners consumes almost the entire £22,000 budget, leaving critical risks like the EOL Server 2012 R2 dispatch host and writable backups completely exposed. 802.1Q VLAN segmentation with deny-by-default firewall ACLs isolates OT scanners and guest tablets from Finance for £3,900, protecting Integrity and preventing £45k/4h SLA disruption.',
    options: [
      {
        id: 'bp-sl-1',
        band: 1,
        text: 'New scanners are too expensive right now, so VLANs are cheaper and we can buy new scanners next year instead.',
        examinerNote:
          'Band 1 (Basic): Mentions price only, without explaining flat-network lateral movement, remaining critical risks, or SLA impact.',
      },
      {
        id: 'bp-sl-2',
        band: 2,
        text: 'Spending £19,500 on scanners leaves no budget to fix the Server 2012 dispatch host or backups. VLANs separate warehouse devices from Finance for £3,900.',
        examinerNote:
          'Band 2 (Merit): Strong budget trade-off logic, though it omits deny-by-default ACLs, guest courier isolation, and NCSC/SLA context.',
      },
      {
        id: 'bp-sl-3',
        band: 3,
        text: 'Spending £19,500 on hardware leaves no budget for our EOL dispatch server or ransomware-exposed backups — and still leaves guest tablets on a flat LAN. 802.1Q VLAN segmentation with deny-by-default ACLs contains lateral movement across OT/Finance/Guest for £3,900, meeting NCSC architecture guidance and protecting our £45k/4h SLA.',
        examinerNote:
          'Band 3 (Distinction): Exposes the budget trap, highlights flat-network root cause (including guest devices), cites 802.1Q/ACLs + NCSC, and ties to £45k/4h SLA resilience.',
      },
    ],
    writtenKeywords: {
      rootCause: ['vlan', 'segment', 'acl', 'flat', 'lateral', 'isolat', 'guest', 'firewall', '802.1q', 'network'],
      riskOrLaw: ['ncsc', 'sla', '45k', '45,000', 'integrity', 'availability', 'ransomware', 'backup', '2012', 'eol', 'dispatch', 'finance', 'iso'],
      costValue: ['19,500', '19500', '3,900', '3900', '22,000', '22000', 'budget', 'proportionate', 'cost', 'overkill', 'leave', 'remaining', 'afford'],
    },
  },
  'calder-finserve': {
    scenarioId: 'calder-finserve',
    executiveName: 'Eleanor Shaw',
    executiveRole: 'Chief Risk Officer · Calder FinServe Group',
    subject: 'Quick Fix Suggested for Mortgage Portal SQLi',
    challengeMessage:
      '"Our external web agency claims they can suppress database error messages on the Mortgage Portal in 10 minutes for free so attackers can\'t see our table names. Why are you asking for £6,400 to refactor code and deploy a WAF?"',
    promptQuestion:
      'Challenge "security through obscurity" and justify parameterised queries + WAF to the CRO.',
    modelRebuttal:
      'Hiding error messages is security through obscurity — automated blind SQL injection tools still extract client financial and NI records without visible errors. Refactoring to parameterised prepared statements removes the OWASP A03 code flaw while a WAF adds Defence in Depth, protecting Confidentiality and meeting PCI-DSS v4.0, FCA resilience, and UK GDPR Art. 32 for £6,400.',
    options: [
      {
        id: 'bp-cf-1',
        band: 1,
        text: 'Hiding errors is not enough because skilled hackers can still break into websites without seeing errors, so we need a WAF.',
        examinerNote:
          'Band 1 (Basic): Misses parameterised queries (root code fix), blind SQLi mechanics, and PCI-DSS/FCA/GDPR obligations.',
      },
      {
        id: 'bp-cf-2',
        band: 2,
        text: 'Hiding errors does not stop blind SQL injection. We need parameterised queries in the portal code and a WAF to properly block attackers from reading client records.',
        examinerNote:
          'Band 2 (Merit): Accurate technical rebuttal, but omits OWASP/PCI-DSS/UK GDPR compliance rationale and cost proportionality against £340M client exposure.',
      },
      {
        id: 'bp-cf-3',
        band: 3,
        text: 'Suppressing errors is security through obscurity — automated blind SQLi still dumps client bank and NI data. Refactoring to parameterised prepared statements fixes the OWASP A03 root flaw while a WAF adds Defence in Depth, protecting Confidentiality for PCI-DSS v4.0, UK GDPR Art. 32, and FCA scrutiny at a proportionate £6,400.',
        examinerNote:
          'Band 3 (Distinction): Calls out security through obscurity & blind SQLi, pairs root code fix + WAF, and links directly to Confidentiality, OWASP, PCI-DSS v4.0, UK GDPR, and FCA.',
      },
    ],
    writtenKeywords: {
      rootCause: ['parameter', 'prepared', 'waf', 'obscurity', 'blind', 'sanitis', 'validat', 'owasp', 'root', 'code', 'defence in depth', 'defense in depth'],
      riskOrLaw: ['pci', 'gdpr', 'fca', 'ico', 'confidentiality', 'breach', 'financial', 'client', 'ni', 'bank', 'compliance', 'fine'],
      costValue: ['6,400', '6400', '25,000', 'proportionate', 'cost', 'budget', 'fine', 'penalty', '340m', 'worth', 'value'],
    },
  },
  'meridian-healthcare': EXAM_SCALE_BOARDROOM_PUSHBACK,
};

export function getNodeSleuthSpec(nodeId: string): NodeSleuthSpec {
  return (
    NODE_SLEUTH_SPECS[nodeId] ?? {
      scanActionLabel: 'Run Asset Diagnostic Check',
      scanCommand: 'audit-cli inspect --asset',
      smokingGunLines: [0],
      evidenceHint: 'Inspect the audit output carefully for configuration gaps or active safeguards.',
    }
  );
}

export function getBoardroomPushback(scenarioId: string): BoardroomPushbackSpec {
  return BOARDROOM_PUSHBACKS[scenarioId] ?? BOARDROOM_PUSHBACKS['pennine-medtech'];
}
