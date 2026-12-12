import {
  ExtendedDeliverableSectionResult,
  ExtendedDeliverablesSubmission,
  RubricCriterionResult,
  Scenario,
  TLevelBand,
  WrittenEvaluationResult,
} from './types';
import { getBestFitBand } from './scoring';

export type DeliverableSectionId = 'executiveSummary' | 'phasedRoadmap' | 'testingAndDr';

export interface DeliverableSectionSpec {
  id: DeliverableSectionId;
  title: string;
  subtitle: string;
  targetWords: number;
  maxPoints: number;
  prompt: string;
  placeholder: string;
  modelAnswer: string;
}

export const DELIVERABLE_SPECS: DeliverableSectionSpec[] = [
  {
    id: 'executiveSummary',
    title: 'Section 1 · Executive Summary & Risk Prioritisation',
    subtitle: 'Board-level strategic brief (PO2 · PO3)',
    targetWords: 80,
    maxPoints: 30,
    prompt:
      'Summarise the organisation’s biggest policy-vs-reality security gaps, explain why the Critical risks must be prioritised first (CIA Triad & clinical/operational impact), and link the investment to UK legal/regulatory obligations.',
    placeholder:
      'Write a concise executive summary for the Board (aim for 80–150 words covering top Critical risks, policy contradictions, CIA impact, UK GDPR / NHS DSPT / ISO 27001, and total proportionate spend)...',
    modelAnswer:
      'Following Meridian Diagnostics’ expansion to 120 hybrid staff, our audit uncovered critical gaps contradicting InfoSec Policy v1.2 — most urgently an unpatched SSL VPN (CVE-2025-21904) with an 18-user MFA bypass, exploitable IDOR/SQLi on the Patient Portal, and writable SMB backups with no immutable copy. Prioritising these Critical Confidentiality and Availability risks protects 65,000 Special Category patient records and our 4-hour NHS clinical SLA (£35k/day penalty), demonstrating proportionate UK GDPR Art. 32, NHS DSPT, and ISO 27001 compliance within our £42,000 ceiling.',
  },
  {
    id: 'phasedRoadmap',
    title: 'Section 2 · Phased Implementation Roadmap (Technical · Admin · Physical)',
    subtitle: '3-stage rollout across control categories (PO1 · PO2)',
    targetWords: 80,
    maxPoints: 30,
    prompt:
      'Sequence your remediations into Immediate (0–7 days), Short-Term (2–4 weeks), and Ongoing/Long-Term phases covering Technical, Administrative (staff training / JML / policy review), and Physical controls within the client budget.',
    placeholder:
      'Outline Phase 1 (Immediate emergency fixes), Phase 2 (Short-Term architecture & MDM/VLAN rollout), and Phase 3 (Ongoing Admin/Physical governance & training) while staying inside the budget...',
    modelAnswer:
      'Phase 1 (Immediate, Days 1–7): Emergency-patch the SSL VPN, retire the Exec MFA bypass using offline TOTP/FIDO2 keys, patch the Patient Portal IDOR/SQLi flaw with a managed WAF, and revoke writable SMB backup permissions. Phase 2 (Short-Term, Weeks 2–4): Deploy 802.1Q VLAN isolation for Pathology Lab OT/Guest Wi-Fi, enforce Intune MDM BitLocker & standard user accounts across 34 hybrid laptops, and repair the HQ Comms Room maglock, rack locks, and CCTV (Physical). Phase 3 (Ongoing, Weeks 4–6): Implement AD Tier-0 RBAC, formal Joiners-Movers-Leavers offboarding, individual visitor badges, and staff security training (Administrative) — all within £38,300 of the £42,000 budget.',
  },
  {
    id: 'testingAndDr',
    title: 'Section 3 · Testing, Rollback & Disaster Recovery / BCP Plan',
    subtitle: 'Verification, safe change control & RTO/RPO resilience (PO1 · PO3)',
    targetWords: 80,
    maxPoints: 30,
    prompt:
      'Explain how you will test controls before/after deployment (UAT, vulnerability re-scan, rollback plan to avoid clinic downtime) and how your 3-2-1 immutable backup & quarterly DR restore drills guarantee the 4-hour RTO / 1-hour RPO.',
    placeholder:
      'Detail your change-control testing (staging/UAT, out-of-hours cutover, rollback plan), post-deployment verification scan, and 3-2-1 immutable backup + quarterly restore drills meeting RTO/RPO...',
    modelAnswer:
      'All changes follow formal change control scheduled during weekend low-activity windows with documented configuration snapshots and rollback steps so clinical operations remain uninterrupted. Before sign-off, we will run UAT with clinicians (validating offline TOTP VPN logins and segmented Lab analyser communication) plus an authenticated vulnerability re-scan and penetration re-test of the Patient Portal. For Disaster Recovery and Business Continuity, nightly backups will replicate to non-domain cloud WORM Object Lock (3-2-1-1-0) with quarterly timed bare-metal restore drills proving we meet the 4-hour RTO and 1-hour RPO, followed by post-incident lessons-learned reviews.',
  },
];

function containsAny(lower: string, keywords: string[]): boolean {
  return keywords.some((kw) => lower.includes(kw));
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function evaluateDeliverableSection(params: {
  sectionId: DeliverableSectionId;
  text: string;
  scenario: Scenario;
}): WrittenEvaluationResult {
  const { sectionId, text, scenario } = params;
  const lower = text.toLowerCase();
  const words = countWords(text);

  let criteria: RubricCriterionResult[];

  if (sectionId === 'executiveSummary') {
    criteria = [
      {
        id: 'es-risks',
        label: 'Top Critical Risks & Policy Gaps',
        met: containsAny(lower, [
          'vpn',
          'mfa',
          'idor',
          'sql',
          'backup',
          'policy',
          'contradict',
          'critical',
          'vlan',
          'bitlocker',
          'rdp',
          'active directory',
          'admin',
        ]),
        hint: 'Name at least 2–3 high/critical findings or Policy v1.2 contradictions.',
      },
      {
        id: 'es-cia',
        label: 'CIA Triad & Business Impact',
        met: containsAny(lower, [
          'confidentiality',
          'integrity',
          'availability',
          'patient',
          'clinical',
          'downtime',
          'sla',
          'rto',
          '35k',
          '35,000',
          '4-hour',
          '4 hour',
          'record',
        ]),
        hint: 'Link risks to CIA pillars and operational/clinical SLA impact.',
      },
      {
        id: 'es-law',
        label: 'UK Regulatory & Standards Drivers',
        met: containsAny(lower, [
          'gdpr',
          'ico',
          'dspt',
          'nhs',
          'iso',
          '27001',
          'ncsc',
          'cyber essentials',
          'dpa',
          'fca',
          'pci',
        ]),
        hint: 'Cite UK GDPR Art. 9/32, NHS DSPT, ISO 27001, or NCSC Cyber Essentials.',
      },
      {
        id: 'es-depth',
        label: 'Executive Depth & Budget Framing (45+ words)',
        met:
          words >= 45 &&
          containsAny(lower, [
            'budget',
            'proportionate',
            'cost',
            '42,000',
            '42k',
            '38,300',
            'invest',
            'priorit',
            String(scenario.budgetGbp),
          ]),
        hint: 'Write at least 45 words and anchor prioritisation to budget proportionality.',
      },
    ];
  } else if (sectionId === 'phasedRoadmap') {
    criteria = [
      {
        id: 'pr-phases',
        label: 'Time-Phased Rollout (Immediate / Short / Ongoing)',
        met:
          containsAny(lower, ['phase 1', 'immediate', 'day', 'emergency', 'urgent', 'first']) &&
          containsAny(lower, ['phase 2', 'short', 'week', 'phase 3', 'long', 'ongoing', 'next']),
        hint: 'Sequence work into clear Immediate, Short-Term, and Ongoing phases.',
      },
      {
        id: 'pr-tech',
        label: 'Technical Controls Named',
        met: containsAny(lower, [
          'mfa',
          'patch',
          'vlan',
          'waf',
          'parameter',
          'bitlocker',
          'intune',
          'mdm',
          'worm',
          'immutable',
          'rbac',
          'kerberos',
        ]),
        hint: 'Name concrete technical controls (MFA, patching, VLANs, MDM, immutable backup).',
      },
      {
        id: 'pr-admin-phys',
        label: 'Administrative & Physical Controls Included',
        met:
          containsAny(lower, ['policy', 'training', 'jml', 'leaver', 'governance', 'escort', 'admin']) &&
          containsAny(lower, ['physical', 'maglock', 'rfid', 'badge', 'cctv', 'rack', 'door', 'comms']),
        hint: 'Cover BOTH Administrative (JML/training/policy) AND Physical (locks/CCTV/badges).',
      },
      {
        id: 'pr-budget',
        label: 'Budget & Operational Proportionality (45+ words)',
        met:
          words >= 45 &&
          containsAny(lower, ['budget', '£', 'cost', 'proportionate', 'ceiling', '42', '38', 'spend']),
        hint: 'Write 45+ words showing how the roadmap stays inside the £ budget ceiling.',
      },
    ];
  } else {
    criteria = [
      {
        id: 'td-testing',
        label: 'Pre/Post Testing & UAT Verification',
        met: containsAny(lower, [
          'uat',
          'test',
          'staging',
          'scan',
          'pentest',
          'penetration',
          'verify',
          'validation',
          'pilot',
        ]),
        hint: 'Describe UAT, pilot testing, and post-deployment vulnerability re-scans.',
      },
      {
        id: 'td-rollback',
        label: 'Change Control & Rollback Plan',
        met: containsAny(lower, [
          'rollback',
          'roll back',
          'revert',
          'snapshot',
          'change control',
          'maintenance window',
          'out-of-hours',
          'weekend',
          'downtime',
        ]),
        hint: 'Include out-of-hours maintenance windows, snapshots, and a rollback plan.',
      },
      {
        id: 'td-dr',
        label: 'Immutable Backup & RTO / RPO Targets',
        met: containsAny(lower, [
          'rto',
          'rpo',
          '3-2-1',
          'immutable',
          'worm',
          'object lock',
          'restore drill',
          '4-hour',
          '4 hour',
          '1-hour',
          'bcp',
          'disaster recovery',
        ]),
        hint: 'Link 3-2-1 immutable backups & restore drills to the 4-hour RTO / 1-hour RPO.',
      },
      {
        id: 'td-depth',
        label: 'Post-Incident Review & Exam Depth (45+ words)',
        met:
          words >= 45 &&
          containsAny(lower, ['drill', 'quarter', 'review', 'lessons', 'audit', 'monitor', 'siem', 'sign-off']),
        hint: 'Write 45+ words including quarterly drills, monitoring, or post-implementation review.',
      },
    ];
  }

  const matchedCount = criteria.filter((c) => c.met).length;
  const totalCount = criteria.length;

  let band: 1 | 2 | 3 = 1;
  if (matchedCount === 4 && words >= 55) band = 3;
  else if (matchedCount >= 2 && words >= 25) band = 2;

  const missing = criteria.filter((c) => !c.met).map((c) => c.label);
  const summaryFeedback =
    band === 3
      ? 'Band 3 (Distinction): Thorough, exam-ready deliverable covering every T-Level rubric strand.'
      : band === 2
      ? `Band 2 (Merit): Solid draft — strengthen to Band 3 by adding: ${missing.join(', ')}.`
      : `Band 1 (Pass/Basic): Expand your depth (aim for 55+ words) and cover: ${missing.join(', ')}.`;

  return {
    band,
    criteria,
    matchedCount,
    totalCount,
    summaryFeedback,
  };
}

export function buildExtendedDeliverablesSubmission(params: {
  scenario: Scenario;
  drafts: {
    executiveSummary: string;
    phasedRoadmap: string;
    testingAndDr: string;
  };
}): ExtendedDeliverablesSubmission {
  const { scenario, drafts } = params;

  const scoreSection = (
    spec: DeliverableSectionSpec,
    text: string
  ): ExtendedDeliverableSectionResult => {
    const trimmed = text.trim();
    const evalRes = evaluateDeliverableSection({
      sectionId: spec.id,
      text: trimmed,
      scenario,
    });
    const pointsEarned =
      evalRes.band === 3 ? spec.maxPoints : evalRes.band === 2 ? Math.round(spec.maxPoints * 0.7) : trimmed.length > 0 ? Math.round(spec.maxPoints * 0.35) : 0;

    return {
      id: spec.id,
      title: spec.title,
      text: trimmed,
      wordCount: countWords(trimmed),
      band: evalRes.band,
      pointsEarned,
      maxPoints: spec.maxPoints,
      feedback: evalRes.summaryFeedback,
    };
  };

  const executiveSummary = scoreSection(DELIVERABLE_SPECS[0], drafts.executiveSummary);
  const phasedRoadmap = scoreSection(DELIVERABLE_SPECS[1], drafts.phasedRoadmap);
  const testingAndDr = scoreSection(DELIVERABLE_SPECS[2], drafts.testingAndDr);

  const totalPoints =
    executiveSummary.pointsEarned + phasedRoadmap.pointsEarned + testingAndDr.pointsEarned;
  const maxPoints =
    executiveSummary.maxPoints + phasedRoadmap.maxPoints + testingAndDr.maxPoints;
  const pct = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
  const overallBand: TLevelBand = getBestFitBand(pct);

  return {
    executiveSummary,
    phasedRoadmap,
    testingAndDr,
    totalPoints,
    maxPoints,
    overallBand,
  };
}
