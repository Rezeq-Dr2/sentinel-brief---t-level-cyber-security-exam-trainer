/**
 * Task 3 Modular Exam Simulator Engine — Incident Response, Disaster Recovery & Solution Evaluation.
 *
 * Designed as a clean data-driven engine (`TASK3_SPEC`) so individual incident stages,
 * DR assets, evaluation prompts, and mark weightings can be updated cleanly once real past papers are added.
 * 100% original CSDC Bristol Harbourside content.
 */

import { FinalExamReport, GameMode, TLevelBand, TLevelGrade } from './types';

export type Task3ActivityTab = 'brief' | 'activityA' | 'activityB' | 'activityC';
export type IncidentPhase =
  | 'Identification'
  | 'Containment'
  | 'Eradication'
  | 'Recovery'
  | 'Lessons Learned';
export type RtoOption = '< 1 hour' | '4 hours' | '24 hours' | '72 hours';
export type RpoOption = '15 mins' | '1 hour' | '24 hours' | '7 days';
export type BackupTier =
  | 'Immutable 3-2-1 Offsite + Hot Standby'
  | 'Encrypted Daily Cloud + Local NAS'
  | 'Golden OS Image Redeploy';
export type IcoDecision = 'notify_72h' | 'log_internal_only' | 'wait_for_ransom' | '';

export interface Task3IncidentActionOption {
  id: string;
  label: string;
  isOptimal: boolean;
  feedback: string;
}

export interface Task3IncidentStage {
  id: string;
  timestamp: string;
  source: string;
  alertTitle: string;
  logExcerpt: string;
  expectedPhase: IncidentPhase;
  actions: Task3IncidentActionOption[];
  studyHint: string;
}

export interface Task3DrAssetSpec {
  id: string;
  name: string;
  criticality: 'Tier 1 · Mission Critical' | 'Tier 2 · Operational' | 'Tier 3 · Public Exhibit';
  businessImpact: string;
  recommendedRto: RtoOption[];
  recommendedRpo: RpoOption[];
  recommendedBackup: BackupTier;
  studyHint: string;
}

export interface Task3IncidentResponse {
  stageId: string;
  selectedPhase: IncidentPhase | '';
  selectedActionId: string;
  rationale: string;
}

export interface Task3DrAssetPlan {
  assetId: string;
  rto: RtoOption | '';
  rpo: RpoOption | '';
  backupTier: BackupTier | '';
  recoverySteps: string;
  verificationTest: string;
}

export interface Task3EvaluationSections {
  fitnessToBrief: string;
  testingAndResidualRisk: string;
  constraintsAndLimitations: string;
  futureRecommendations: string;
}

export interface Task3CoachingCheck {
  id: string;
  label: string;
  met: boolean;
  hint: string;
}

export interface Task3CoachingSummary {
  readyForBand3: boolean;
  metCount: number;
  totalCount: number;
  checks: Task3CoachingCheck[];
  nextTip: string;
}

export interface Task3Evaluation {
  totalMarks: number;
  maxMarks: number;
  percent: number;
  grade: TLevelGrade;
  activityA: {
    marks: number;
    maxMarks: number;
    band: TLevelBand;
    correctActions: number;
    correctPhases: number;
    icoCorrect: boolean;
    totalStages: number;
    perStage: {
      stageId: string;
      alertTitle: string;
      phaseCorrect: boolean;
      actionCorrect: boolean;
      feedback: string;
    }[];
    strengths: string[];
    improvements: string[];
  };
  activityB: {
    marks: number;
    maxMarks: number;
    band: TLevelBand;
    calibratedAssets: number;
    totalAssets: number;
    perAsset: {
      assetId: string;
      name: string;
      rtoOk: boolean;
      rpoOk: boolean;
      backupOk: boolean;
      runbookSolid: boolean;
      feedback: string;
    }[];
    strengths: string[];
    improvements: string[];
  };
  activityC: {
    marks: number;
    maxMarks: number;
    band: TLevelBand;
    readySections: number;
    totalSections: number;
    strengths: string[];
    improvements: string[];
  };
  qoc: {
    marks: number;
    maxMarks: number;
    matchedTerms: string[];
    feedback: string;
  };
}

export interface Task3Draft {
  scenarioId: 'csdc-bristol-task3';
  mode: GameMode;
  elapsedSeconds: number;
  incidentResponses: Record<string, Task3IncidentResponse>;
  icoDecision: IcoDecision;
  icoJustification: string;
  drPlans: Record<string, Task3DrAssetPlan>;
  evaluationSections: Task3EvaluationSections;
  updatedAtIso: string;
}

export const TASK3_STORAGE_KEY = 'sentinel_brief_task3_csdc_draft_v1';

export const INCIDENT_PHASES: IncidentPhase[] = [
  'Identification',
  'Containment',
  'Eradication',
  'Recovery',
  'Lessons Learned',
];

export const RTO_OPTIONS: RtoOption[] = ['< 1 hour', '4 hours', '24 hours', '72 hours'];
export const RPO_OPTIONS: RpoOption[] = ['15 mins', '1 hour', '24 hours', '7 days'];
export const BACKUP_TIERS: BackupTier[] = [
  'Immutable 3-2-1 Offsite + Hot Standby',
  'Encrypted Daily Cloud + Local NAS',
  'Golden OS Image Redeploy',
];

const TASK3_VOCAB_TERMS = [
  'rto',
  'rpo',
  '3-2-1',
  'immutable',
  'containment',
  'eradication',
  'forensic',
  'chain of custody',
  'ico',
  '72 hours',
  'uk gdpr',
  'pci-dss',
  'ncsc',
  'vlan',
  'acl',
  'wpa2',
  'wpa3',
  'wap',
  'mfa',
  'siem',
  '802.1x',
  'nac',
  'tls',
  'hsts',
  'gpo',
  'phishing',
  'privacy filter',
  'penetration test',
  'cyber essentials',
  'joiners-movers-leavers',
  'least privilege',
  'residual risk',
  'lessons learned',
  'business continuity',
  'disaster recovery',
  'failover',
  'backup',
];

export const TASK3_SPEC = {
  id: 'csdc-bristol-task3' as const,
  mockCode: 'CSDC-T3-MODULAR',
  title: 'Task 3 · Incident Response, DR & Evaluation (CSDC Bristol)',
  shortTitle: 'Task 3 · CSDC Bristol',
  subtitle: 'Live Cyber Incident Containment, Disaster Recovery Planning & Solution Evaluation',
  suggestedHours: 10,
  totalMarks: 45,
  activityMarks: {
    activityA: 15,
    activityB: 15,
    activityC: 9,
    qoc: 6,
  },
  briefParagraphs: [
    'Six months after launch at Caledonia Science & Space Discovery Centre (CSDC Bristol Harbourside), a coordinated ransomware and data-exfiltration probe hits the centre during a busy weekend. You must lead the incident response without destroying forensic evidence, establish a realistic Disaster Recovery & Business Continuity Plan (DRP/BCP), and formally evaluate CSDC’s overall security solution.',
    'Complete all three activities: (A) triage the 4-stage incident timeline and make the UK GDPR / ICO 72-hour reporting decision, (B) calibrate RTO/RPO recovery tiers and write recovery runbooks for CSDC’s 4 core systems, and (C) complete the 4-part Solution Evaluation briefing for CSDC’s trustees.',
  ],
  incidentStages: [
    {
      id: 'inc-1',
      timestamp: '09:14:22 GMT',
      source: 'CSDC-SIEM-01 · EDR Alert',
      alertTitle: 'Stage 1 · Suspicious PowerShell & SMB Port Sweep from Outreach PC3',
      logExcerpt:
        'HOST=Outreach-PC3 (10.40.20.14) | PROC=powershell.exe -enc ... | EVENT=Outbound TCP/445 scan against 10.40.10.0/24 (BLOCKED by ACL) & 10.40.20.0/24',
      expectedPhase: 'Identification',
      studyHint:
        'First verify scope and preserve volatile telemetry—classify as Identification and correlate SIEM/EDR logs without tipping off the attacker or wiping memory.',
      actions: [
        {
          id: 'inc1-good',
          label: 'Declare P1 incident, correlate SIEM/EDR alerts, and preserve RAM/log evidence',
          isOptimal: true,
          feedback:
            'Optimal Identification: Confirms true-positive lateral sweep while maintaining forensic chain of custody.',
        },
        {
          id: 'inc1-bad1',
          label: 'Ignore alert because Box Office VLAN 10 traffic was blocked by the router ACL',
          isOptimal: false,
          feedback:
            'Dangerous delay: Outreach-PC3 is actively scanning its own VLAN 20 peers and requires immediate incident declaration.',
        },
        {
          id: 'inc1-bad2',
          label: 'Immediately pull the power plug and reformat Outreach-PC3',
          isOptimal: false,
          feedback:
            'Forensic loss: Hard power-off and reformatting destroys volatile RAM artifacts, malware payload, and root-cause evidence.',
        },
      ],
    },
    {
      id: 'inc-2',
      timestamp: '09:19:05 GMT',
      source: 'CSDC-GW-RTR · Firewall & Switch',
      alertTitle: 'Stage 2 · Encrypted File Burst & Outbound C2 Beacon Detected',
      logExcerpt:
        'HOST=Outreach-PC3 | FILES_MODIFIED=412 (.locked) on \\\\CSDC-MEDIA\\Projects | DNS_QUERY=exfil-drop99.bad-domain.tld (BLOCKED)',
      expectedPhase: 'Containment',
      studyHint:
        'Stop lateral spread immediately (Containment): isolate the host/port and revoke compromised user tokens while keeping forensic state intact.',
      actions: [
        {
          id: 'inc2-bad1',
          label: 'Shut down CSDC-CORE-SW completely, taking Box Office and fire-linked CCTV offline',
          isOptimal: false,
          feedback:
            'Disproportionate impact: Taking the entire site switch offline causes unnecessary operational outage when targeted port/VLAN isolation works.',
        },
        {
          id: 'inc2-good',
          label: 'Network-isolate Outreach-PC3 (EDR/switchport), revoke user sessions, block C2 domain',
          isOptimal: true,
          feedback:
            'Optimal Containment: Halts ransomware spread and C2 exfiltration immediately while preserving Box Office continuity and disk/RAM evidence.',
        },
        {
          id: 'inc2-bad2',
          label: 'Email the Outreach team asking them to close their laptops at lunchtime',
          isOptimal: false,
          feedback:
            'Too slow: Ransomware encrypts thousands of files per minute; immediate technical isolation is required.',
        },
      ],
    },
    {
      id: 'inc-3',
      timestamp: '10:05:40 GMT',
      source: 'CSDC-IR-LEAD · Forensic Triage',
      alertTitle: 'Stage 3 · Phishing Macro & Scheduled Persistence Task Confirmed',
      logExcerpt:
        'ROOT_CAUSE=Invoice_Harbour_Events.xlsm opened by user m.evans | PERSISTENCE=ScheduledTask "UpdaterSvc" + stolen session cookie',
      expectedPhase: 'Eradication',
      studyHint:
        'Remove root cause and persistence mechanisms cleanly (Eradication) after forensic imaging is complete.',
      actions: [
        {
          id: 'inc3-good',
          label: 'Capture forensic disk image, remove persistence & malware, reset compromised credentials, block sender',
          isOptimal: true,
          feedback:
            'Optimal Eradication: Eliminates root cause and persistence across AD/email while preserving court-admissible forensic images.',
        },
        {
          id: 'inc3-bad1',
          label: 'Simply delete the .xlsm file from Downloads and reconnect Outreach-PC3',
          isOptimal: false,
          feedback:
            'Incomplete eradication: Leaving ScheduledTask "UpdaterSvc" and stolen tokens lets the attacker reinfect immediately.',
        },
        {
          id: 'inc3-bad2',
          label: 'Pay the ransom note to get a decryption key quickly',
          isOptimal: false,
          feedback:
            'Against NCSC guidance: Paying ransoms does not guarantee clean decryption, funds cybercrime, and leaves persistence active.',
        },
      ],
    },
    {
      id: 'inc-4',
      timestamp: '13:30:00 GMT',
      source: 'CSDC-OPS · Post-Incident Restoration',
      alertTitle: 'Stage 4 · Clean Rebuild, Verified Backup Restore & Post-Incident Review',
      logExcerpt:
        'BACKUP_VERIFIED=CSDC-MEDIA immutable snapshot 03:00 GMT (clean scan) | 380 donor Gift Aid CSV rows found on affected share',
      expectedPhase: 'Recovery',
      studyHint:
        'Rebuild from clean golden images, verify backups before restoring, monitor closely, and feed findings into Lessons Learned.',
      actions: [
        {
          id: 'inc4-bad1',
          label: 'Restore yesterday’s backup directly over the infected workstation without rebuilding OS',
          isOptimal: false,
          feedback:
            'Reinfection risk: Restoring files onto an un-rebuilt host risks immediate re-encryption.',
        },
        {
          id: 'inc4-good',
          label: 'Reimage Outreach-PC3 from golden build, restore verified immutable backup, monitor SIEM 72h & hold Lessons Learned',
          isOptimal: true,
          feedback:
            'Optimal Recovery: Clean OS rebuild + verified immutable restore + heightened SIEM monitoring + formal Lessons Learned.',
        },
        {
          id: 'inc4-bad2',
          label: 'Keep the incident secret from trustees and donors to avoid bad publicity',
          isOptimal: false,
          feedback:
            'Regulatory breach: Concealing a personal data breach violates UK GDPR accountability and ICO 72-hour reporting duties.',
        },
      ],
    },
  ] as Task3IncidentStage[],
  drAssets: [
    {
      id: 'dr-boxoffice',
      name: 'Admissions & Box Office Ticketing (PC1–4 + Tablets)',
      criticality: 'Tier 1 · Mission Critical',
      businessImpact: 'Stops visitor entry and card payments immediately (£4,500/hr lost weekend revenue).',
      recommendedRto: ['< 1 hour', '4 hours'],
      recommendedRpo: ['15 mins', '1 hour'],
      recommendedBackup: 'Immutable 3-2-1 Offsite + Hot Standby',
      studyHint: 'Tier 1 revenue system: needs fast RTO (< 1h or 4h), tight RPO (15m or 1h), and Immutable 3-2-1 Offsite + Hot Standby.',
    },
    {
      id: 'dr-giftaid',
      name: 'Gift Aid & Visitor CRM Database (CSDC-SQL-01)',
      criticality: 'Tier 1 · Mission Critical',
      businessImpact: 'Holds UK GDPR personal & HMRC Gift Aid records; data loss triggers compliance penalties.',
      recommendedRto: ['< 1 hour', '4 hours'],
      recommendedRpo: ['15 mins', '1 hour'],
      recommendedBackup: 'Immutable 3-2-1 Offsite + Hot Standby',
      studyHint: 'Regulated UK GDPR/HMRC data: needs tight RPO (15m–1h) and Immutable 3-2-1 Offsite backups so ransomware cannot wipe archives.',
    },
    {
      id: 'dr-outreach',
      name: 'Digital Media & Outreach File Shares (PC1–4)',
      criticality: 'Tier 2 · Operational',
      businessImpact: 'Promotional videos & school workshop packs; short delay tolerable without stopping admissions.',
      recommendedRto: ['4 hours', '24 hours'],
      recommendedRpo: ['1 hour', '24 hours'],
      recommendedBackup: 'Encrypted Daily Cloud + Local NAS',
      studyHint: 'Tier 2 operational files: 4h–24h RTO and 1h–24h RPO using Encrypted Daily Cloud + Local NAS is proportionate.',
    },
    {
      id: 'dr-kiosks',
      name: 'Discovery Zone Public Touch-Kiosks (A1–D3)',
      criticality: 'Tier 3 · Public Exhibit',
      businessImpact: 'Stateless interactive exhibits with zero customer data; easily reimaged from golden master.',
      recommendedRto: ['24 hours', '72 hours'],
      recommendedRpo: ['24 hours', '7 days'],
      recommendedBackup: 'Golden OS Image Redeploy',
      studyHint: 'Stateless public kiosks hold no personal data—Golden OS Image Redeploy with 24h–72h RTO is cost-effective and proportionate.',
    },
  ] as Task3DrAssetSpec[],
  evaluationPrompts: [
    {
      key: 'fitnessToBrief' as const,
      title: '1. Fitness Against CSDC Client Requirements',
      hint: 'Evaluate how VLAN 10/20/30/40 segmentation, VISITOR-ISOLATE ACLs, WPA2 WAPs, and physical controls meet CSDC Bristol’s brief.',
    },
    {
      key: 'testingAndResidualRisk' as const,
      title: '2. Testing Evidence & Residual Risk Review',
      hint: 'Reference concrete verification tests (packet probes, TLS/GPO scans, backup restore drills) and explain what residual risk remains.',
    },
    {
      key: 'constraintsAndLimitations' as const,
      title: '3. Operational Constraints, Trade-offs & Limitations',
      hint: 'Discuss realistic trade-offs (budget, staff usability, legacy hardware, visitor Wi-Fi convenience vs security, glazed building limits).',
    },
    {
      key: 'futureRecommendations' as const,
      title: '4. Future Hardening Roadmap (Next 6–12 Months)',
      hint: 'Recommend prioritised next steps (e.g., 802.1X NAC, quarterly phishing drills, annual penetration test, Cyber Essentials Plus certification).',
    },
  ],
  exampleEvaluation: {
    fitnessToBrief:
      'The implemented security architecture directly meets CSDC Bristol Harbourside’s brief by isolating Admissions & Box Office (VLAN 10) and Outreach (VLAN 20) from Discovery Zone kiosks (VLAN 30) and Visitor Wi-Fi (VLAN 40) via CSDC-CORE-SW and the VISITOR-ISOLATE router ACL, protecting PCI-DSS payment flows and UK GDPR Gift Aid records while preserving public Wi-Fi access.',
    testingAndResidualRisk:
      'Packet verification probes confirmed that Visitor Wi-Fi cannot reach VLAN 10 or VLAN 20 while Internet HTTPS stays open; TLS 1.3/HSTS, GPO USB lockdown, and immutable 3-2-1 backup restore drills verified technical resilience. Residual risk remains from social engineering and physical tailgating, mitigated through mandatory MFA, RFID doors, and SIEM alerting.',
    constraintsAndLimitations:
      'Key limitations include harbourside perimeter glazing along North Glass Walls 1–2 and South Street Window requiring reduced WAP TX power and angled privacy filters, plus high casual staff turnover during school holidays which requires strict Joiners-Movers-Leavers enforcement and ongoing phishing awareness training.',
    futureRecommendations:
      'Over the next 6–12 months CSDC should deploy 802.1X port-based NAC on staff switchports, schedule an independent CREST penetration test ahead of Cyber Essentials Plus renewal, run bi-annual tabletop ransomware/DR failover exercises against the 4-hour RTO target, and upgrade visitor WAPs to WPA3-Personal.',
  } as Task3EvaluationSections,
};

export function createInitialTask3IncidentResponses(): Record<string, Task3IncidentResponse> {
  const map: Record<string, Task3IncidentResponse> = {};
  for (const st of TASK3_SPEC.incidentStages) {
    map[st.id] = {
      stageId: st.id,
      selectedPhase: '',
      selectedActionId: '',
      rationale: '',
    };
  }
  return map;
}

export function createInitialTask3DrPlans(): Record<string, Task3DrAssetPlan> {
  const map: Record<string, Task3DrAssetPlan> = {};
  for (const a of TASK3_SPEC.drAssets) {
    map[a.id] = {
      assetId: a.id,
      rto: '',
      rpo: '',
      backupTier: '',
      recoverySteps: '',
      verificationTest: '',
    };
  }
  return map;
}

export function createInitialTask3EvaluationSections(): Task3EvaluationSections {
  return {
    fitnessToBrief: '',
    testingAndResidualRisk: '',
    constraintsAndLimitations: '',
    futureRecommendations: '',
  };
}

function getBandFromPercent(pct: number): TLevelBand {
  if (pct >= 78) return 3;
  if (pct >= 55) return 2;
  if (pct >= 25) return 1;
  return 0;
}

export function getTask3Grade(totalMarks: number): TLevelGrade {
  const pct = Math.round((totalMarks / TASK3_SPEC.totalMarks) * 100);
  if (pct >= 80) return 'Distinction';
  if (pct >= 65) return 'Merit';
  if (pct >= 50) return 'Pass';
  return 'Working Towards Pass';
}

function countKeywordMatches(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  return keywords.filter((kw) => lower.includes(kw));
}

export function evaluateTask3EvalSectionChecklist(text: string): Task3CoachingSummary {
  const clean = text.trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const vocabHits = countKeywordMatches(clean, TASK3_VOCAB_TERMS).length;
  const hasCsdcRef = /csdc|bristol|box office|outreach|kiosk|visitor|vlan|wap|gift aid|harbour/i.test(
    clean
  );
  const checks: Task3CoachingCheck[] = [
    {
      id: 'depth',
      label: 'Detail (30+ words)',
      met: words >= 30,
      hint: 'Write at least 30 words explaining reasoning rather than a single brief sentence.',
    },
    {
      id: 'vocab',
      label: 'Industry Terms',
      met: vocabHits >= 2,
      hint: 'Include at least 2 technical/governance terms (VLAN, ACL, RTO, RPO, UK GDPR, PCI-DSS, residual risk, NCSC).',
    },
    {
      id: 'context',
      label: 'CSDC Evidence',
      met: hasCsdcRef,
      hint: 'Ground your evaluation in specific CSDC Bristol assets, controls, or test results.',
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
      : 'Band-3 ready evaluation section — clear reasoning, CSDC evidence, and industry vocabulary.',
  };
}

export function evaluateTask3(params: {
  incidentResponses: Record<string, Task3IncidentResponse>;
  icoDecision: IcoDecision;
  icoJustification: string;
  drPlans: Record<string, Task3DrAssetPlan>;
  evaluationSections: Task3EvaluationSections;
}): Task3Evaluation {
  const { incidentResponses, icoDecision, icoJustification, drPlans, evaluationSections } = params;

  // --- Activity A: Incident Response (15 Marks) ---
  let correctPhases = 0;
  let correctActions = 0;
  let rawA = 0;
  const perStage: Task3Evaluation['activityA']['perStage'] = [];

  for (const st of TASK3_SPEC.incidentStages) {
    const resp = incidentResponses[st.id];
    const phaseCorrect = resp?.selectedPhase === st.expectedPhase;
    const chosenOpt = st.actions.find((a) => a.id === resp?.selectedActionId);
    const actionCorrect = Boolean(chosenOpt?.isOptimal);
    const hasRationale = (resp?.rationale?.trim().length ?? 0) >= 18;

    if (phaseCorrect) correctPhases += 1;
    if (actionCorrect) correctActions += 1;

    // 3 marks per stage (1 phase + 1.5 action + 0.5 rationale) = 12 marks + 3 marks ICO = 15 marks
    if (phaseCorrect) rawA += 1;
    if (actionCorrect) rawA += 1.5;
    if (actionCorrect && hasRationale) rawA += 0.5;

    perStage.push({
      stageId: st.id,
      alertTitle: st.alertTitle,
      phaseCorrect,
      actionCorrect,
      feedback: chosenOpt
        ? chosenOpt.feedback
        : 'Select the NCSC incident phase and optimal response action for this stage.',
    });
  }

  const icoCorrect = icoDecision === 'notify_72h';
  if (icoCorrect) rawA += 2;
  if (icoCorrect && icoJustification.trim().length >= 25) rawA += 1;

  const actAMarks = Math.min(15, Math.round(rawA));
  const actAStrengths: string[] = [];
  const actAImprovements: string[] = [];
  if (correctActions === TASK3_SPEC.incidentStages.length && icoCorrect) {
    actAStrengths.push(
      'Handled all 4 incident stages cleanly without forensic loss and triggered the mandatory UK GDPR 72-hour ICO notification.'
    );
  } else {
    if (correctActions < TASK3_SPEC.incidentStages.length) {
      actAImprovements.push(
        `Review incident actions (${correctActions}/${TASK3_SPEC.incidentStages.length} optimal) — avoid wiping RAM or paying ransoms.`
      );
    }
    if (!icoCorrect) {
      actAImprovements.push(
        '380 donor Gift Aid records were exposed — UK GDPR Art. 33 requires notifying the ICO within 72 hours.'
      );
    }
  }

  // --- Activity B: DR & Business Continuity (15 Marks) ---
  let calibratedAssets = 0;
  let rawB = 0;
  const perAsset: Task3Evaluation['activityB']['perAsset'] = [];

  for (const spec of TASK3_SPEC.drAssets) {
    const plan = drPlans[spec.id];
    const rtoOk = Boolean(plan && plan.rto !== '' && spec.recommendedRto.includes(plan.rto));
    const rpoOk = Boolean(plan && plan.rpo !== '' && spec.recommendedRpo.includes(plan.rpo));
    const backupOk = Boolean(plan && plan.backupTier !== '' && plan.backupTier === spec.recommendedBackup);
    const runbookSolid =
      (plan?.recoverySteps?.trim().length ?? 0) >= 25 &&
      (plan?.verificationTest?.trim().length ?? 0) >= 15;

    if (rtoOk && rpoOk && backupOk) calibratedAssets += 1;

    // 3.75 marks per asset × 4 = 15 marks exact
    if (rtoOk) rawB += 1;
    if (rpoOk) rawB += 1;
    if (backupOk) rawB += 0.75;
    if (runbookSolid) rawB += 1;

    const feedback =
      rtoOk && rpoOk && backupOk && runbookSolid
        ? `Well-calibrated DR tier (${plan.rto} RTO / ${plan.rpo} RPO) with actionable recovery steps and validation test.`
        : `Adjust calibration or runbook detail — ${spec.studyHint}`;

    perAsset.push({
      assetId: spec.id,
      name: spec.name,
      rtoOk,
      rpoOk,
      backupOk,
      runbookSolid,
      feedback,
    });
  }

  const actBMarks = Math.min(15, Math.round(rawB));
  const actBStrengths =
    calibratedAssets === TASK3_SPEC.drAssets.length
      ? ['Proportionate RTO, RPO, and 3-2-1 backup tiers calibrated across all 4 CSDC systems.']
      : [];
  const actBImprovements =
    calibratedAssets < TASK3_SPEC.drAssets.length
      ? [
          `Calibrate RTO, RPO, and backup tiers accurately (${calibratedAssets}/${TASK3_SPEC.drAssets.length} aligned to business criticality).`,
        ]
      : [];

  // --- Activity C: Solution Evaluation (9 Marks) ---
  const sectionTexts = [
    evaluationSections.fitnessToBrief,
    evaluationSections.testingAndResidualRisk,
    evaluationSections.constraintsAndLimitations,
    evaluationSections.futureRecommendations,
  ];
  let readySections = 0;
  let rawC = 0;
  for (const txt of sectionTexts) {
    const check = evaluateTask3EvalSectionChecklist(txt);
    if (check.readyForBand3) {
      readySections += 1;
      rawC += 2.25;
    } else if (check.metCount >= 2) {
      rawC += 1.25;
    } else if (txt.trim().length >= 15) {
      rawC += 0.5;
    }
  }
  const actCMarks = Math.min(9, Math.round(rawC));
  const actCStrengths =
    readySections >= 3
      ? [`Thorough executive evaluation (${readySections}/4 sections at Band-3 depth).`]
      : [];
  const actCImprovements =
    readySections < 4
      ? [
          `Complete all 4 evaluation sections with CSDC evidence and industry terms (${readySections}/4 Band-3 ready).`,
        ]
      : [];

  // --- Quality of Communication (6 Marks) ---
  const allWritten = [
    ...Object.values(incidentResponses).map((r) => r.rationale),
    icoJustification,
    ...Object.values(drPlans).map((p) => `${p.recoverySteps} ${p.verificationTest}`),
    ...sectionTexts,
  ].join(' ');
  const totalWords = allWritten.trim() ? allWritten.trim().split(/\s+/).length : 0;
  const matchedTerms = countKeywordMatches(allWritten, TASK3_VOCAB_TERMS);

  let qocMarks = 0;
  if (matchedTerms.length >= 8) qocMarks += 2;
  else if (matchedTerms.length >= 3) qocMarks += 1;

  if (totalWords >= 160 && readySections >= 3) qocMarks += 2;
  else if (totalWords >= 60) qocMarks += 1;

  if (icoCorrect && calibratedAssets >= 3) qocMarks += 2;
  else if (icoCorrect || calibratedAssets >= 1) qocMarks += 1;

  const qocFeedback =
    qocMarks >= 5
      ? 'Executive-grade communication: accurate incident, DR, and compliance terminology structured clearly for CSDC trustees.'
      : qocMarks >= 3
      ? 'Clear structure; strengthen technical vocabulary (RTO/RPO, 3-2-1 immutable backups, ICO 72h, chain of custody, residual risk) across all activities.'
      : 'Expand rationales, DR runbooks, and evaluation sections using standard UK cyber terminology.';

  const totalMarks = Math.min(45, actAMarks + actBMarks + actCMarks + qocMarks);
  const percent = Math.round((totalMarks / 45) * 100);

  return {
    totalMarks,
    maxMarks: 45,
    percent,
    grade: getTask3Grade(totalMarks),
    activityA: {
      marks: actAMarks,
      maxMarks: 15,
      band: getBandFromPercent(Math.round((actAMarks / 15) * 100)),
      correctActions,
      correctPhases,
      icoCorrect,
      totalStages: TASK3_SPEC.incidentStages.length,
      perStage,
      strengths: actAStrengths,
      improvements: actAImprovements,
    },
    activityB: {
      marks: actBMarks,
      maxMarks: 15,
      band: getBandFromPercent(Math.round((actBMarks / 15) * 100)),
      calibratedAssets,
      totalAssets: TASK3_SPEC.drAssets.length,
      perAsset,
      strengths: actBStrengths,
      improvements: actBImprovements,
    },
    activityC: {
      marks: actCMarks,
      maxMarks: 9,
      band: getBandFromPercent(Math.round((actCMarks / 9) * 100)),
      readySections,
      totalSections: 4,
      strengths: actCStrengths,
      improvements: actCImprovements,
    },
    qoc: {
      marks: qocMarks,
      maxMarks: 6,
      matchedTerms,
      feedback: qocFeedback,
    },
  };
}

export function buildTask3FinalReport(
  evalResult: Task3Evaluation,
  mode: GameMode,
  elapsedSeconds: number
): FinalExamReport {
  const actAPct = Math.round((evalResult.activityA.marks / 15) * 100);
  const actBPct = Math.round((evalResult.activityB.marks / 15) * 100);
  const actCPct = Math.round((evalResult.activityC.marks / 9) * 100);
  const qocPct = Math.round((evalResult.qoc.marks / 6) * 100);

  return {
    scenarioId: TASK3_SPEC.id,
    scenarioTitle: 'Task 3 Mock · CSDC Bristol Incident, DR & Evaluation (45 Marks)',
    mode,
    responseFormat: 'written',
    totalPoints: evalResult.totalMarks,
    maxPoints: 45,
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
    attacksBlocked: evalResult.activityA.correctActions,
    totalAttacks: evalResult.activityA.totalStages,
    simulatedLossGbp: 0,
    poScores: {
      po1: actAPct,
      po2: actBPct,
      po3: Math.round((actCPct + qocPct) / 2),
    },
    strengths: [
      ...evalResult.activityA.strengths,
      ...evalResult.activityB.strengths,
      ...evalResult.activityC.strengths,
    ].slice(0, 5),
    improvements: [
      ...evalResult.activityA.improvements,
      ...evalResult.activityB.improvements,
      ...evalResult.activityC.improvements,
      ...(evalResult.qoc.marks < 5 ? [evalResult.qoc.feedback] : []),
    ].slice(0, 5),
  };
}

export function buildTask3PlainTextDossier(params: {
  incidentResponses: Record<string, Task3IncidentResponse>;
  icoDecision: IcoDecision;
  icoJustification: string;
  drPlans: Record<string, Task3DrAssetPlan>;
  evaluationSections: Task3EvaluationSections;
  evaluation: Task3Evaluation;
}): string {
  const { incidentResponses, icoDecision, icoJustification, drPlans, evaluationSections, evaluation } =
    params;
  const lines: string[] = [
    '====================================================================',
    `T-LEVEL CYBER SECURITY MOCK · ${TASK3_SPEC.title.toUpperCase()}`,
    `Reference: ${TASK3_SPEC.mockCode}`,
    '====================================================================',
    `TOTAL SCORE: ${evaluation.totalMarks} / 45 (${evaluation.percent}% · ${evaluation.grade})`,
    `  - Activity A (Incident Response):  ${evaluation.activityA.marks} / 15 (Band ${evaluation.activityA.band})`,
    `  - Activity B (DR & Continuity):    ${evaluation.activityB.marks} / 15 (Band ${evaluation.activityB.band})`,
    `  - Activity C (Solution Evaluation): ${evaluation.activityC.marks} / 9  (Band ${evaluation.activityC.band})`,
    `  - Quality of Communication:        ${evaluation.qoc.marks} / 6`,
    '',
    '--- ACTIVITY A: INCIDENT TRIAGE & CONTAINMENT ---',
  ];

  for (const st of evaluation.activityA.perStage) {
    const spec = TASK3_SPEC.incidentStages.find((s) => s.id === st.stageId)!;
    const resp = incidentResponses[st.stageId];
    const opt = spec.actions.find((a) => a.id === resp?.selectedActionId);
    lines.push(
      `• ${spec.alertTitle} | Phase: ${resp?.selectedPhase || '-'} (${st.phaseCorrect ? 'CORRECT' : `Target: ${spec.expectedPhase}`})`
    );
    lines.push(`  Action Chosen: ${opt?.label ?? 'None'} [${st.actionCorrect ? 'OPTIMAL' : 'SUBOPTIMAL'}]`);
    if (resp?.rationale?.trim()) lines.push(`  Student Rationale: ${resp.rationale.trim()}`);
    lines.push(`  Feedback Received: ${st.feedback}`);
  }
  lines.push(
    `• UK GDPR / ICO 72-Hour Reporting Decision: ${icoDecision || 'Not selected'} [${evaluation.activityA.icoCorrect ? 'COMPLIANT' : 'INCORRECT'}]`
  );
  if (icoJustification.trim()) {
    lines.push(`  Student ICO Justification: ${icoJustification.trim()}`);
  }

  lines.push('');
  lines.push('--- ACTIVITY B: DISASTER RECOVERY & BUSINESS CONTINUITY PLAN ---');
  for (const item of evaluation.activityB.perAsset) {
    const plan = drPlans[item.assetId];
    lines.push(
      `• ${item.name}: RTO=${plan?.rto} | RPO=${plan?.rpo} | Backup=${plan?.backupTier}`
    );
    lines.push(`  Recovery Runbook: ${plan?.recoverySteps?.trim() || '-'}`);
    lines.push(`  Verification Test: ${plan?.verificationTest?.trim() || '-'}`);
    lines.push(`  Feedback Received: ${item.feedback}`);
  }

  lines.push('');
  lines.push('--- ACTIVITY C: SOLUTION EVALUATION ---');
  for (const prompt of TASK3_SPEC.evaluationPrompts) {
    lines.push(`[${prompt.title}]`);
    lines.push(evaluationSections[prompt.key]?.trim() || '(No response entered)');
    lines.push('');
  }

  lines.push('--- EXAMINER FEEDBACK RECEIVED BY STUDENT ---');
  lines.push(`Quality of Communication (${evaluation.qoc.marks}/6): ${evaluation.qoc.feedback}`);
  if (evaluation.qoc.matchedTerms.length > 0) {
    lines.push(`  Industry Vocabulary Detected: ${evaluation.qoc.matchedTerms.join(', ')}`);
  }
  const strengths = [
    ...evaluation.activityA.strengths,
    ...evaluation.activityB.strengths,
    ...evaluation.activityC.strengths,
  ];
  const improvements = [
    ...evaluation.activityA.improvements,
    ...evaluation.activityB.improvements,
    ...evaluation.activityC.improvements,
  ];
  if (strengths.length > 0) {
    lines.push('Strengths:');
    strengths.forEach((s) => lines.push(`  + ${s}`));
  }
  if (improvements.length > 0) {
    lines.push('Areas to Improve:');
    improvements.forEach((imp) => lines.push(`  > ${imp}`));
  }

  return lines.join('\n');
}

export function saveTask3Draft(draft: Task3Draft): void {
  try {
    localStorage.setItem(TASK3_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota errors
  }
}

export function loadTask3Draft(): Task3Draft | null {
  try {
    const raw = localStorage.getItem(TASK3_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Task3Draft;
    if (!parsed || parsed.scenarioId !== 'csdc-bristol-task3') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTask3Draft(): void {
  try {
    localStorage.removeItem(TASK3_STORAGE_KEY);
  } catch {
    // ignore
  }
}
