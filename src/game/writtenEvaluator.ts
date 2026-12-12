import {
  NetworkNode,
  RemediationControl,
  RubricCriterionResult,
  Scenario,
  WrittenEvaluationResult,
} from './types';
import { BoardroomPushbackSpec } from './enhancementsData';

function containsAny(haystackLower: string, terms: string[]): boolean {
  return terms.some((t) => haystackLower.includes(t.toLowerCase()));
}

const CIA_TERMS_BY_PILLAR: Record<string, string[]> = {
  Confidentiality: [
    'confidentiality',
    'unauthorised access',
    'unauthorized access',
    'data leak',
    'data exposure',
    'disclosure',
    'readable',
    'exfiltrat',
    'theft',
    'steal',
    'privacy',
  ],
  Integrity: [
    'integrity',
    'tamper',
    'alter',
    'spoof',
    'accountability',
    'non-repudiation',
    'least privilege',
    'audit trail',
    'modif',
    'fraud',
    'authentic',
  ],
  Availability: [
    'availability',
    'downtime',
    'outage',
    'disrupt',
    'offline',
    'continuity',
    'restore',
    'recover',
    'resilience',
    'ransomware',
    'halt',
    'uptime',
  ],
};

const LAW_AND_STANDARD_TERMS = [
  'gdpr',
  'dpa',
  'data protection',
  'ico',
  'art. 32',
  'art 32',
  'article 32',
  'art. 9',
  'article 9',
  'art. 5',
  'article 5',
  'ncsc',
  'cyber essentials',
  'dspt',
  'nhs',
  'iso',
  '27001',
  '22301',
  'pci',
  'fca',
  'cma',
  'computer misuse',
  'owasp',
  'sla',
  'nis',
];

const COST_VALUE_TERMS = [
  '£',
  'gbp',
  'budget',
  'cost',
  'proportionate',
  'affordable',
  'sme',
  'value',
  'fine',
  'penalt',
  'cheaper',
  'spend',
  '000',
  '00',
];

function extractControlKeywords(node: NetworkNode, control?: RemediationControl): string[] {
  const base: string[] = [];
  const sourceText = `${control?.name ?? ''} ${control?.summary ?? ''} ${node.vulnerability?.shortTitle ?? ''}`.toLowerCase();

  const candidateTerms = [
    'vpn',
    'mfa',
    '3389',
    'rdp',
    'lockout',
    'rbac',
    'gpo',
    'group policy',
    'least privilege',
    'shared account',
    'password',
    'passphrase',
    'bitlocker',
    'encrypt',
    'mdm',
    'intune',
    'remote wipe',
    'rfid',
    'smartcard',
    'cooling',
    'ventilation',
    'cctv',
    'visitor log',
    'rack lock',
    'server 2022',
    'migrate',
    'smbv1',
    'patch',
    'vlan',
    '802.1q',
    'segment',
    'acl',
    '3-2-1',
    'immutable',
    'object lock',
    'offsite',
    'air-gap',
    'restore drill',
    'spf',
    'dkim',
    'dmarc',
    'phishing',
    'parameteris',
    'prepared statement',
    'waf',
    'input validation',
    'firmware',
    'cve',
    'dlp',
    'casb',
    'siem',
    'log',
    'alert',
  ];

  for (const term of candidateTerms) {
    if (sourceText.includes(term)) {
      base.push(term);
    }
  }
  return base.length > 0 ? base : ['control', 'remediat', 'fix', 'secure', 'config'];
}

/**
 * Live Examiner X-Ray evaluator for Task 1c Written Board Justifications.
 */
export function evaluateWrittenTask1cJustification(params: {
  text: string;
  node: NetworkNode;
  control?: RemediationControl;
}): WrittenEvaluationResult {
  const { text, node, control } = params;
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const vuln = node.vulnerability!;

  const controlKeywords = extractControlKeywords(node, control);
  const specificFixMet = wordCount >= 6 && containsAny(lower, controlKeywords);
  const ciaMet =
    containsAny(lower, CIA_TERMS_BY_PILLAR[vuln.ciaPillar] ?? []) ||
    containsAny(lower, ['confidentiality', 'integrity', 'availability']);
  const lawMet = containsAny(lower, LAW_AND_STANDARD_TERMS);
  const costMet = containsAny(lower, COST_VALUE_TERMS);

  const criteria: RubricCriterionResult[] = [
    {
      id: 'fix',
      label: 'Specific Fix',
      met: specificFixMet,
      hint: 'Name the exact technical, physical, or administrative control mechanism.',
    },
    {
      id: 'cia',
      label: `${vuln.ciaPillar} / CIA`,
      met: ciaMet,
      hint: `Explain how this protects ${vuln.ciaPillar} (or the CIA triad).`,
    },
    {
      id: 'law',
      label: 'UK Law / Standard',
      met: lawMet,
      hint: 'Cite a relevant standard or UK law (e.g. UK GDPR, NCSC Cyber Essentials, ISO 27001, NHS DSPT, PCI-DSS).',
    },
    {
      id: 'cost',
      label: 'Cost / Value',
      met: costMet,
      hint: 'Mention the £ cost, budget proportionality, or business/fine impact.',
    },
  ];

  const matchedCount = criteria.filter((c) => c.met).length;
  let band: 1 | 2 | 3 = 1;
  if (matchedCount >= 4 && wordCount >= 16) {
    band = 3;
  } else if (matchedCount >= 2 && wordCount >= 10) {
    band = 2;
  }

  const missingLabels = criteria.filter((c) => !c.met).map((c) => c.label);
  const summaryFeedback =
    band === 3
      ? 'Band 3 (Distinction) written justification: names the exact remediation mechanism, links to CIA impact, cites UK standards/legislation, and justifies cost proportionality.'
      : band === 2
      ? `Band 2 (Merit) written justification: solid reasoning, but strengthen for Distinction by adding ${missingLabels.join(' and ')}.`
      : `Band 1 (Pass/Basic) written justification: too brief or general — explicitly include ${missingLabels.join(', ')} to reach Band 3.`;

  return {
    band,
    criteria,
    matchedCount,
    totalCount: criteria.length,
    summaryFeedback,
  };
}

/**
 * Live Examiner X-Ray evaluator for Task 1b Written Risk Rationales.
 */
export function evaluateWrittenTask1bRationale(params: {
  text: string;
  scenario: Scenario;
  node: NetworkNode;
}): WrittenEvaluationResult {
  const { text, scenario, node } = params;
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  const likelihoodTerms = [
    'likely',
    'likelihood',
    'exposed',
    'internet',
    'wan',
    'active',
    'attempt',
    'brute',
    'already',
    'easy',
    'probab',
    'daily',
    'often',
    'past',
    'previous',
    'flat',
    'eol',
    'unpatched',
    'propped',
    'spoof',
    'cve',
    'scanner',
  ];
  const impactTerms = [
    'impact',
    'severe',
    'major',
    'breach',
    'patient',
    'records',
    'downtime',
    'outage',
    'sla',
    'fine',
    'ico',
    'loss',
    'halt',
    'fraud',
    'financial',
    'bank',
    'takeover',
    'confidentiality',
    'integrity',
    'availability',
    'compromise',
  ];
  const contextTerms = [
    ...LAW_AND_STANDARD_TERMS,
    scenario.companyName.split(' ')[0].toLowerCase(),
    node.name.split(' ')[0].toLowerCase(),
    '24,000',
    '45,000',
    '45k',
    '340m',
    'clinic',
    'dispatch',
    'portal',
    'supplier',
  ];

  const criteria: RubricCriterionResult[] = [
    {
      id: 'likelihood',
      label: 'Likelihood Evidence',
      met: wordCount >= 5 && containsAny(lower, likelihoodTerms),
      hint: 'Cite why exploitation is likely (e.g. internet-exposed, active probes, prior incident).',
    },
    {
      id: 'impact',
      label: 'Impact / Harm',
      met: wordCount >= 5 && containsAny(lower, impactTerms),
      hint: 'State the real harm (e.g. sensitive data breach, downtime, fraud, or domain takeover).',
    },
    {
      id: 'context',
      label: 'Brief / Law Link',
      met: containsAny(lower, contextTerms),
      hint: `Connect directly to ${scenario.companyName} or its UK compliance obligation.`,
    },
  ];

  const matchedCount = criteria.filter((c) => c.met).length;
  const band: 1 | 2 | 3 =
    matchedCount === 3 && wordCount >= 12 ? 3 : matchedCount >= 2 && wordCount >= 8 ? 2 : 1;

  const missing = criteria.filter((c) => !c.met).map((c) => c.label);
  const summaryFeedback =
    band === 3
      ? 'Band 3 risk rationale: clearly justifies both Likelihood and Impact using evidence from the brief.'
      : `To reach Band 3 on your written rationale, explicitly reference ${missing.join(' and ')}.`;

  return {
    band,
    criteria,
    matchedCount,
    totalCount: criteria.length,
    summaryFeedback,
  };
}

/**
 * Live Examiner X-Ray evaluator for Boardroom Pushback written rebuttals.
 */
export function evaluateWrittenPushback(
  text: string,
  spec: BoardroomPushbackSpec
): WrittenEvaluationResult {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  const criteria: RubricCriterionResult[] = [
    {
      id: 'root',
      label: 'Root-Cause Rebuttal',
      met: wordCount >= 6 && containsAny(lower, spec.writtenKeywords.rootCause),
      hint: 'Explain why the cheap shortcut fails to fix the actual technical or physical root cause.',
    },
    {
      id: 'law',
      label: 'Risk / Compliance',
      met: containsAny(lower, spec.writtenKeywords.riskOrLaw),
      hint: 'Link the consequence to CIA impact, UK law/standards, or SLA penalties.',
    },
    {
      id: 'cost',
      label: 'Cost Proportionality',
      met: containsAny(lower, spec.writtenKeywords.costValue),
      hint: 'Justify why the spend is proportionate against total budget or breach costs.',
    },
  ];

  const matchedCount = criteria.filter((c) => c.met).length;
  const band: 1 | 2 | 3 =
    matchedCount === 3 && wordCount >= 14 ? 3 : matchedCount >= 2 && wordCount >= 8 ? 2 : 1;

  const missing = criteria.filter((c) => !c.met).map((c) => c.label);
  const summaryFeedback =
    band === 3
      ? `${spec.executiveName}: "That is a thorough, commercially grounded defence — approved for the Q2 security budget."`
      : band === 2
      ? `${spec.executiveName}: "Reasonable point, though the Board will still push back unless you address ${missing.join(' and ')}."`
      : `${spec.executiveName}: "Too vague for Board sign-off — clearly explain ${missing.join(', ')}."`;

  return {
    band,
    criteria,
    matchedCount,
    totalCount: criteria.length,
    summaryFeedback,
  };
}

/**
 * Generic rubric evaluator used by "Be the Examiner" Distinction rewrite boxes.
 */
export function evaluateExaminerRewrite(
  text: string,
  requiredGroups: { id: string; label: string; keywords: string[]; hint: string }[]
): WrittenEvaluationResult {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  const criteria: RubricCriterionResult[] = requiredGroups.map((g) => ({
    id: g.id,
    label: g.label,
    met: wordCount >= 6 && containsAny(lower, g.keywords),
    hint: g.hint,
  }));

  const matchedCount = criteria.filter((c) => c.met).length;
  const totalCount = criteria.length;
  const band: 1 | 2 | 3 =
    matchedCount === totalCount && wordCount >= 14
      ? 3
      : matchedCount >= Math.ceil(totalCount / 2) && wordCount >= 8
      ? 2
      : 1;

  const missing = criteria.filter((c) => !c.met).map((c) => c.label);
  const summaryFeedback =
    band === 3
      ? 'Distinction-level rewrite! You corrected every weakness and hit every Band 3 marking criterion.'
      : `Good upgrade attempt — to hit full Band 3 Distinction, also include ${missing.join(' and ')}.`;

  return {
    band,
    criteria,
    matchedCount,
    totalCount,
    summaryFeedback,
  };
}
