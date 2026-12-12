import { TaskPhase, TLevelBand, WrittenEvaluationResult } from './types';
import { evaluateExaminerRewrite } from './writtenEvaluator';

export type ExaminerTaskTag = TaskPhase | 'task2' | 'task3';

export interface ScriptSegment {
  id: string;
  text: string;
  isFlawed: boolean;
  flawExplanation: string;
}

export interface ExaminerChallengeCase {
  id: string;
  taskPhase: ExaminerTaskTag;
  scenarioLabel: string;
  candidateName: string;
  questionPrompt: string;
  evidenceSummary: string;
  segments: ScriptSegment[];
  actualBand: TLevelBand;
  bandRationale: string;
  rewritePrompt: string;
  rewriteCriteria: {
    id: string;
    label: string;
    keywords: string[];
    hint: string;
  }[];
  modelDistinctionAnswer: string;
}

export interface ExaminerChallengeGrade {
  flawPrecisionPoints: number;
  flawMaxPoints: number;
  bandPoints: number;
  bandMaxPoints: number;
  rewritePoints: number;
  rewriteMaxPoints: number;
  totalPoints: number;
  maxPoints: number;
  rewriteEval: WrittenEvaluationResult;
  exactFlawsFound: boolean;
  exactBandMatch: boolean;
}

export const EXAMINER_CHALLENGES: ExaminerChallengeCase[] = [
  {
    id: 'ex-1a-rdp-cia',
    taskPhase: '1a',
    scenarioLabel: 'Pennine MedTech · Task 1a Scoping',
    candidateName: 'Candidate #4102',
    questionPrompt:
      'Audit Edge Firewall (203.0.113.14): Port 3389 (RDP) WAN-exposed, 1,842 failed logins in 24h, MFA disabled, account lockout = 0.',
    evidenceSummary:
      'Private healthcare clinic holding 24,000 Special Category patient records under UK GDPR & NHS DSPT.',
    segments: [
      {
        id: 's1',
        text: 'Port 3389 (RDP) is exposed directly to the public internet without MFA or account lockout.',
        isFlawed: false,
        flawExplanation: 'Accurate factual observation directly from the nmap and auth log.',
      },
      {
        id: 's2',
        text: 'This is a low-priority issue because TLS 1.3 is valid on port 443.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Valid HTTPS on port 443 does NOT protect an open RDP service (port 3389) already under 1,842 brute-force attempts.',
      },
      {
        id: 's3',
        text: 'The primary risk is to PCI-DSS cardholder records rather than patient Confidentiality.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Wrong legislation & CIA framing — Pennine MedTech holds Special Category health records (UK GDPR Art. 9 & 32 / NHS DSPT), not cardholder data.',
      },
      {
        id: 's4',
        text: 'Attackers can exploit this through credential stuffing or brute-force intrusion.',
        isFlawed: false,
        flawExplanation: 'Accurate threat vector matching the 1,842 Event 4625 failed logins.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Spots open RDP and brute-force vector, but misclassifies severity due to port 443 and cites irrelevant PCI-DSS legislation instead of UK GDPR Art. 9/32.',
    rewritePrompt:
      'Rewrite the weak middle sentences to accurately state the severity, primary CIA pillar, and correct UK health-sector legal exposure.',
    rewriteCriteria: [
      {
        id: 'severity',
        label: 'Critical / Active Threat',
        keywords: ['critical', 'high', 'active', '1,842', '1842', 'brute', 'wan', 'exposed', '3389', 'mfa'],
        hint: 'Explain why WAN-exposed RDP without MFA under active attack is Critical.',
      },
      {
        id: 'cia',
        label: 'Confidentiality',
        keywords: ['confidentiality', 'patient', 'special category', 'records', 'unauthorised'],
        hint: 'Name Confidentiality and the 24,000 Special Category patient records at risk.',
      },
      {
        id: 'law',
        label: 'UK GDPR / NHS DSPT',
        keywords: ['gdpr', 'art. 9', 'article 9', 'art. 32', 'article 32', 'dspt', 'nhs', 'ico', 'cyber essentials'],
        hint: 'Replace PCI-DSS with UK GDPR (Art. 9 & 32), NHS DSPT, or NCSC Cyber Essentials.',
      },
    ],
    modelDistinctionAnswer:
      'WAN-exposed RDP (port 3389) with no MFA or lockout is a Critical vulnerability actively targeted by 1,842 brute-force attempts. Compromise directly threatens Confidentiality of 24,000 Special Category patient records, creating severe UK GDPR Art. 9 & 32, ICO reporting, and NHS DSPT compliance exposure.',
  },
  {
    id: 'ex-1a-compliant-trap',
    taskPhase: '1a',
    scenarioLabel: 'Pennine MedTech · Task 1a Compliant Asset',
    candidateName: 'Candidate #4109',
    questionPrompt:
      'Audit Immutable Backup Appliance (10.10.99.5): 3-2-1-1-0 WORM Object Lock, separate non-domain MFA credentials, full restore drill passed 12 days ago.',
    evidenceSummary:
      'Isolated Backup VLAN protecting clinic databases with verified 1h 45m RTO.',
    segments: [
      {
        id: 's1',
        text: 'The backup appliance uses a 3-2-1-1-0 strategy with 30-day immutable Object Lock.',
        isFlawed: false,
        flawExplanation: 'Correct evidence cited from the DR report.',
      },
      {
        id: 's2',
        text: 'We must flag this server as Critical because backups are stored in an encrypted UK offsite cloud.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: False positive! Encrypted UK offsite cloud storage is a best-practice safeguard under 3-2-1 resilience and UK data residency, not a vulnerability.',
      },
      {
        id: 's3',
        text: 'Using separate non-domain credentials with hardware MFA protects Availability against ransomware.',
        isFlawed: false,
        flawExplanation: 'Accurate recognition of credential isolation against Active Directory compromise.',
      },
      {
        id: 's4',
        text: 'We should spend £4,000 replacing this backup appliance immediately to pass the audit.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Wasting client SME budget on an already compliant, recently restore-tested asset fails proportionate scoping.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Misinterprets encrypted offsite backups as a critical vulnerability and recommends unnecessary spend on a compliant asset.',
    rewritePrompt:
      'Write a concise Band 3 verification statement explaining why this asset should be marked Compliant and why no budget should be spent on it.',
    rewriteCriteria: [
      {
        id: 'verdict',
        label: 'Compliant Verdict',
        keywords: ['compliant', 'secure', 'no vulnerability', 'no action', 'hardened', 'adequate'],
        hint: 'Clearly state that the backup appliance is Compliant.',
      },
      {
        id: 'evidence',
        label: 'Safeguards Cited',
        keywords: ['3-2-1', 'immutable', 'worm', 'object lock', 'mfa', 'restore', 'encrypted', 'non-domain'],
        hint: 'Cite key controls from the log (3-2-1 immutability, separate MFA, tested restore).',
      },
      {
        id: 'budget',
        label: 'Budget / Availability Rationale',
        keywords: ['budget', 'spend', 'availability', 'ransomware', 'ncsc', 'proportionate', 'remediat'],
        hint: 'Explain how it protects Availability against ransomware and preserves budget for real flaws.',
      },
    ],
    modelDistinctionAnswer:
      'This backup appliance is Compliant and requires no remediation spend. It meets NCSC 3-2-1 ransomware guidance through 30-day immutable Object Lock, encrypted UK offsite redundancy, separate non-domain hardware MFA, and a verified restore drill, safeguarding Availability while preserving client budget for genuine risks.',
  },
  {
    id: 'ex-1b-eol-scoring',
    taskPhase: '1b',
    scenarioLabel: 'Severn Logistics · Task 1b 5×5 Risk Calibration',
    candidateName: 'Candidate #4215',
    questionPrompt:
      'Rate Inherent Risk for Legacy Dispatch Server (Windows Server 2012 R2 End-of-Life, SMBv1 enabled, 14 critical CVSS 9.8 RCE flaws, halting server stops 400 daily deliveries at £45k/4h SLA penalty).',
    evidenceSummary:
      'Regional haulage firm where dispatch uptime is mission-critical for NHS & retail deliveries.',
    segments: [
      {
        id: 's1',
        text: 'Windows Server 2012 R2 is End of Life and has SMBv1 enabled with 14 unpatched critical CVEs.',
        isFlawed: false,
        flawExplanation: 'Accurate summary of the OpenVAS scanner evidence.',
      },
      {
        id: 's2',
        text: 'I score Likelihood as 2 (Unlikely) because the dispatch server sits inside the warehouse LAN.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Severe underestimation! With SMBv1 + CVSS 9.8 RCE flaws on a flat network alongside guest courier tablets, Likelihood is 5 (Almost Certain), not 2.',
      },
      {
        id: 's3',
        text: 'I score Impact as 2 (Minor) because drivers can write paper delivery notes for a few hours.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Ignores the brief! Halting this server stops all 400 daily dispatches and triggers £45,000 per 4-hour SLA penalties — Impact is 5 (Severe).',
      },
      {
        id: 's4',
        text: 'Running unsupported operating systems fails NCSC Cyber Essentials patch management requirements.',
        isFlawed: false,
        flawExplanation: 'Correct standard linkage to NCSC Cyber Essentials Update Management.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Scores a textbook 25 (Critical) risk as 4 (Low) by ignoring SMBv1 wormability and the £45k/4h SLA outage impact explicitly given in the employer brief.',
    rewritePrompt:
      'Write a Band 3 Task 1b risk calibration explaining the true 5×5 Inherent Risk score (25 Critical) using the brief evidence.',
    rewriteCriteria: [
      {
        id: 'score',
        label: 'Score 5×5 = 25 Critical',
        keywords: ['25', '5x5', '5×5', 'likelihood 5', 'impact 5', 'critical', 'almost certain', 'severe'],
        hint: 'State Likelihood 5 × Impact 5 = 25 (Critical).',
      },
      {
        id: 'likelihood',
        label: 'EOL / SMBv1 Evidence',
        keywords: ['2012', 'eol', 'end of life', 'end-of-life', 'smbv1', 'cve', '9.8', 'ransomware', 'worm', 'unpatched'],
        hint: 'Justify Likelihood 5 using EOL Server 2012 R2, SMBv1, and unpatched CVSS 9.8 RCE flaws.',
      },
      {
        id: 'impact',
        label: '£45k SLA & Cyber Essentials',
        keywords: ['45,000', '45k', 'sla', '400', 'dispatch', 'availability', 'cyber essentials', 'ncsc', 'downtime'],
        hint: 'Justify Impact 5 using the £45k/4h SLA penalty, 400 dispatches, Availability, and NCSC Cyber Essentials.',
      },
    ],
    modelDistinctionAnswer:
      'Inherent Risk is 5 × 5 = 25 (Critical). Likelihood is 5 (Almost Certain) because unsupported End-of-Life Server 2012 R2 runs SMBv1 with 14 critical CVSS 9.8 RCE flaws prime for ransomware worms. Impact is 5 (Severe) because halting all 400 daily dispatches destroys Availability and incurs £45,000/4h SLA penalties while failing NCSC Cyber Essentials.',
  },
  {
    id: 'ex-1b-email-spoofing',
    taskPhase: '1b',
    scenarioLabel: 'Severn Logistics · Task 1b Email Spoofing Risk',
    candidateName: 'Candidate #4231',
    questionPrompt:
      'Rate Inherent Risk for Accounts Email: SPF is "+all", DKIM & DMARC are unconfigured, and Ticket #4812 shows a supplier already received a spoofed bank-change invoice.',
    evidenceSummary:
      'Finance email domain actively spoofed against suppliers; no phishing training since 2022.',
    segments: [
      {
        id: 's1',
        text: 'SPF is misconfigured as +all with no DKIM or DMARC, allowing any external server to spoof the domain.',
        isFlawed: false,
        flawExplanation: 'Correct technical reading of the DNS TXT record.',
      },
      {
        id: 's2',
        text: 'Likelihood should be 2 (Unlikely) because spoofing only happens to huge international banks.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Contradicts Ticket #4812! Domain spoofing has ALREADY happened against Severn’s supplier, making Likelihood 5 (Almost Certain).',
      },
      {
        id: 's3',
        text: 'This is purely an Availability problem because the email inbox might fill up with spam.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Misidentifies CIA impact — spoofed bank-change invoices compromise Integrity (trustworthiness/authenticity of financial communications) and drive invoice fraud.',
      },
      {
        id: 's4',
        text: 'Lack of recent phishing training increases the risk of credential harvesting.',
        isFlawed: false,
        flawExplanation: 'Valid administrative observation from the 2022 training gap.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Misses live exploitation evidence (Ticket #4812) and mislabels domain spoofing as an Availability spam issue instead of Integrity & financial fraud.',
    rewritePrompt:
      'Rewrite the risk rationale with the right Likelihood (5), CIA Integrity framing, and business/compliance impact.',
    rewriteCriteria: [
      {
        id: 'likelihood',
        label: 'Active Exploit (L5)',
        keywords: ['5', 'almost certain', 'already', '4812', 'ticket', 'active', 'critical', '20'],
        hint: 'Explain why Likelihood is 5 (Almost Certain) citing Ticket #4812 active spoofing.',
      },
      {
        id: 'cia',
        label: 'Integrity & Fraud',
        keywords: ['integrity', 'fraud', 'invoice', 'spoof', 'authenticity', 'impersonat', 'bank'],
        hint: 'Link domain spoofing to Integrity and supplier invoice fraud.',
      },
      {
        id: 'law',
        label: 'UK GDPR / Reputational Impact',
        keywords: ['gdpr', 'reputat', 'financial', 'client', 'nhs', 'trust', 'art. 32', 'article 32', 'ncsc'],
        hint: 'Reference UK GDPR Art. 32, direct financial loss, or NHS/retail client trust.',
      },
    ],
    modelDistinctionAnswer:
      'Likelihood is 5 (Almost Certain) because SPF +all is already being exploited in live invoice fraud (Ticket #4812), giving an Inherent Risk of 20 (Critical). This compromises Integrity of supplier communications, risking severe financial fraud, loss of NHS/retail client trust, and UK GDPR Art. 32 compliance failure.',
  },
  {
    id: 'ex-1c-eol-antivirus',
    taskPhase: '1c',
    scenarioLabel: 'Severn Logistics · Task 1c Remediation',
    candidateName: 'Candidate #4288',
    questionPrompt:
      'Recommend proportionate remediation for the End-of-Life Windows Server 2012 R2 Dispatch Server within Severn Logistics’ £22,000 budget.',
    evidenceSummary:
      'Budget must cover 4 vulnerabilities. Migrating to Server 2022 + disabling SMBv1 costs £6,800; basic signature antivirus costs £800.',
    segments: [
      {
        id: 's1',
        text: 'The dispatch server runs unsupported Windows Server 2012 R2 with SMBv1 enabled.',
        isFlawed: false,
        flawExplanation: 'Accurate problem statement.',
      },
      {
        id: 's2',
        text: 'Install £800 basic signature antivirus on Server 2012 R2 so we save money and keep the OS safely.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Antivirus CANNOT patch kernel/OS vulnerabilities on an End-of-Life platform and still fails NCSC Cyber Essentials.',
      },
      {
        id: 's3',
        text: 'This detective software completely removes the need to disable SMBv1 or upgrade the operating system.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Leaves the root protocol flaw (SMBv1) and 14 CVSS 9.8 RCE flaws wide open to zero-day/fileless ransomware.',
      },
      {
        id: 's4',
        text: 'Keeping the dispatch server running avoids £45,000 per 4-hour SLA downtime penalties.',
        isFlawed: false,
        flawExplanation: 'Good recognition of the business SLA penalty.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Chooses an ineffective £800 workaround that leaves an End-of-Life OS and SMBv1 unpatched, failing NCSC Cyber Essentials and leaving ransomware risk Critical.',
    rewritePrompt:
      'Write a Band 3 Distinction Task 1c justification recommending the proper technical migration (£6,800) with CIA, NCSC Cyber Essentials, and SLA cost rationale.',
    rewriteCriteria: [
      {
        id: 'control',
        label: 'Server 2022 + Disable SMBv1',
        keywords: ['2022', 'migrat', 'upgrade', 'smbv1', 'patch', '14-day', '14 day', 'supported'],
        hint: 'Name migrating to supported Server 2022, disabling SMBv1, and automated patching.',
      },
      {
        id: 'cia',
        label: 'Availability',
        keywords: ['availability', 'downtime', 'ransomware', 'uptime', 'dispatch'],
        hint: 'Link to Availability and stopping ransomware disruption to dispatch.',
      },
      {
        id: 'law',
        label: 'NCSC Cyber Essentials',
        keywords: ['cyber essentials', 'ncsc', 'update management', 'patch management'],
        hint: 'Cite NCSC Cyber Essentials Update Management.',
      },
      {
        id: 'cost',
        label: '£6,800 vs £45k SLA',
        keywords: ['6,800', '6800', '45,000', '45k', 'budget', '22,000', 'proportionate', 'cost'],
        hint: 'Justify £6,800 as proportionate inside the £22,000 budget vs £45k/4h SLA penalties.',
      },
    ],
    modelDistinctionAnswer:
      'Migrating dispatch to supported Windows Server 2022, disabling SMBv1, and enforcing automated 14-day patching eliminates the EOL root cause and satisfies NCSC Cyber Essentials Update Management. At £6,800 within the £22,000 budget, this preventative control protects core fleet Availability and prevents £45,000/4h SLA downtime penalties.',
  },
  {
    id: 'ex-1c-sqli-obscurity',
    taskPhase: '1c',
    scenarioLabel: 'Calder FinServe · Task 1c Web Portal SQLi',
    candidateName: 'Candidate #4304',
    questionPrompt:
      'Recommend remediation for SQL Injection on the public Mortgage Web Portal (processes deposit fees and stores client bank/NI data) within a £25,000 budget.',
    evidenceSummary:
      'Parameterised SQL Refactor + Managed WAF costs £6,400; disabling error pages costs £400; bespoke red-team retainer costs £21,000.',
    segments: [
      {
        id: 's1',
        text: 'The public mortgage portal concatenates raw user input into SQL queries with WAF disabled.',
        isFlawed: false,
        flawExplanation: 'Accurate root-cause diagnosis from the OWASP ZAP extract.',
      },
      {
        id: 's2',
        text: 'We should spend £400 hiding database error pages so attackers cannot perform SQL injection anymore.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Security through obscurity — blind/time-based SQL injection still dumps client records even when HTTP 500 error pages are hidden.',
      },
      {
        id: 's3',
        text: 'Then spend £21,000 on a bespoke red-team retainer so we know if our website gets hacked.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Massive budget overkill trap! Spending £21,000 leaves no budget to fix the CVSS 9.6 VPN, Shadow IT DLP, or SIEM logging.',
      },
      {
        id: 's4',
        text: 'Client mortgage deposit fees and bank/NI details are in scope for PCI-DSS v4.0 and UK GDPR.',
        isFlawed: false,
        flawExplanation: 'Accurate regulatory context for Calder FinServe.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Relies on security through obscurity for SQLi and falls for the £21,000 overkill trap instead of deploying proportionate root-cause controls.',
    rewritePrompt:
      'Write a Band 3 Distinction recommendation fixing the SQLi root cause + Defence in Depth at £6,400 with OWASP, CIA, and PCI-DSS/UK GDPR linkage.',
    rewriteCriteria: [
      {
        id: 'control',
        label: 'Parameterised SQL + WAF',
        keywords: ['parameter', 'prepared', 'waf', 'validation', 'owasp', 'refactor'],
        hint: 'Specify parameterised prepared statements, input validation, and a managed WAF.',
      },
      {
        id: 'cia',
        label: 'Confidentiality',
        keywords: ['confidentiality', 'client', 'bank', 'ni', 'data', 'breach', 'extraction'],
        hint: 'Link to protecting client Confidentiality against database extraction.',
      },
      {
        id: 'law',
        label: 'PCI-DSS / UK GDPR / FCA',
        keywords: ['pci', 'gdpr', 'fca', 'owasp', 'art. 32', 'article 32', 'ico'],
        hint: 'Cite PCI-DSS v4.0, UK GDPR Art. 32, OWASP Top 10, or FCA expectations.',
      },
      {
        id: 'cost',
        label: '£6,400 Budget Value',
        keywords: ['6,400', '6400', '25,000', 'budget', 'proportionate', 'cost', 'overkill', 'remaining'],
        hint: 'Justify £6,400 as proportionate inside the £25,000 budget so other critical flaws are fixed too.',
      },
    ],
    modelDistinctionAnswer:
      'Refactoring portal queries to parameterised prepared statements with strict input validation and a managed WAF fixes the OWASP A03 SQL injection root flaw with Defence in Depth. At £6,400 (leaving ample room in the £25,000 budget for the VPN, DLP, and SIEM), this protects client Confidentiality and meets PCI-DSS v4.0 and UK GDPR Art. 32.',
  },
  {
    id: 'ex-t2-tls-policy',
    taskPhase: 'task2',
    scenarioLabel: 'CSDC Bristol · Task 2 Defect Triage & InfoSec Policy',
    candidateName: 'Candidate #4418',
    questionPrompt:
      'Triage CSDC-WEB-01 (Nginx running TLSv1, TLSv1.1, RC4 cipher, HSTS commented out) and CSDC-SIEM-01 (TLS 1.3 syslog forwarder with immutable WORM retention), then draft a Crypto & Web Hardening policy clause.',
    evidenceSummary:
      'CSDC Online Ticketing Portal processes card payments (PCI-DSS v4.0) and donor Gift Aid data (UK GDPR Art. 32).',
    segments: [
      {
        id: 's1',
        text: 'CSDC-WEB-01 permits deprecated TLSv1/TLSv1.1 and weak RC4 ciphers with HSTS disabled, exposing ticketing sessions to downgrade attacks.',
        isFlawed: false,
        flawExplanation: 'Accurate defect triage grounded directly in the Nginx configuration lines.',
      },
      {
        id: 's2',
        text: 'We must also flag CSDC-SIEM-01 as High Risk because it forwards audit logs over TLS 1.3 to an immutable WORM archive.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: False positive! TLS 1.3 encrypted forwarding and WORM immutability make CSDC-SIEM-01 a compliant hardened control, not a defect.',
      },
      {
        id: 's3',
        text: 'Policy Clause: Staff should try to use good encryption whenever convenient so the website stays fairly safe.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Vague, non-enforceable Band 1 policy wording — lacks measurable technical standard (TLS 1.2/1.3, AEAD, HSTS), scope, compliance driver, enforcement, and review cycle.',
      },
      {
        id: 's4',
        text: 'Disabling legacy TLS protocols and enforcing HSTS helps CSDC satisfy PCI-DSS v4.0 and UK GDPR Art. 32.',
        isFlawed: false,
        flawExplanation: 'Correct linkage between technical remediation and applicable UK standards.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Identifies the Nginx TLS defect accurately, but commits a false positive on the hardened SIEM decoy and writes a vague, unenforceable policy clause.',
    rewritePrompt:
      'Write a Band 3 compliant verdict for CSDC-SIEM-01 plus an enforceable, measurable Cryptographic & Web Transport Policy clause for CSDC.',
    rewriteCriteria: [
      {
        id: 'decoy',
        label: 'CSDC-SIEM-01 Compliant',
        keywords: ['siem', 'compliant', 'hardened', 'immutable', 'worm', 'no defect', 'secure'],
        hint: 'Confirm CSDC-SIEM-01 is Compliant because TLS 1.3 and WORM logs protect Integrity.',
      },
      {
        id: 'standard',
        label: 'Measurable TLS 1.2/1.3 & HSTS Rule',
        keywords: ['tls 1.2', 'tls 1.3', 'hsts', 'aead', 'rc4', 'disable', 'mandatory', 'must'],
        hint: 'Mandate TLS 1.2/1.3 with AEAD ciphers and HSTS while prohibiting TLS 1.0/1.1 and RC4.',
      },
      {
        id: 'governance',
        label: 'Compliance, Enforcement & Review',
        keywords: ['pci-dss', 'gdpr', 'annual', 'quarterly', 'audit', 'scan', 'enforce', 'non-compliance'],
        hint: 'State the compliance driver (PCI-DSS v4.0 / UK GDPR Art. 32), automated scan enforcement, and review cadence.',
      },
    ],
    modelDistinctionAnswer:
      'CSDC-SIEM-01 is Compliant and requires no remediation because TLS 1.3 log forwarding with WORM immutability protects audit Integrity. Policy Clause: All public-facing CSDC web portals (including CSDC-WEB-01) must exclusively enforce TLS 1.2/1.3 with modern AEAD ciphers and HSTS (max-age >= 1 year); TLS 1.0/1.1 and RC4 are strictly prohibited. Compliance with PCI-DSS v4.0 and UK GDPR Art. 32 is enforced via quarterly automated TLS scans and reviewed annually by the Security Lead.',
  },
  {
    id: 'ex-t3-ransomware-ico',
    taskPhase: 'task3',
    scenarioLabel: 'CSDC Bristol · Task 3 Live Incident Response & ICO 72h',
    candidateName: 'Candidate #4452',
    questionPrompt:
      'Outreach-PC3 triggers a ransomware encryption burst and C2 beacon; 380 donor Gift Aid personal records were on the affected share. Decide Containment and UK GDPR ICO reporting.',
    evidenceSummary:
      'CSDC holds donor names, addresses, and HMRC Gift Aid declarations; immutable 3-2-1 backups exist from 03:00 GMT.',
    segments: [
      {
        id: 's1',
        text: 'Network-isolating Outreach-PC3 via EDR/switchport, revoking active user sessions, and blocking the C2 domain stops lateral spread.',
        isFlawed: false,
        flawExplanation: 'Textbook NCSC Containment action that halts exfiltration without harming Box Office.',
      },
      {
        id: 's2',
        text: 'Before isolating, technicians should pull the power plug on Outreach-PC3 immediately and format the hard drive to clean the malware.',
        isFlawed: true,
        flawExplanation:
          'Flaw #1: Destroys volatile RAM forensics, encryption keys, and chain-of-custody evidence needed for root-cause analysis and ICO investigation.',
      },
      {
        id: 's3',
        text: 'Because only 380 donor Gift Aid records were exposed, CSDC does not need to notify the ICO and should keep the breach quiet.',
        isFlawed: true,
        flawExplanation:
          'Flaw #2: Direct UK GDPR Art. 33 violation! There is no minimum record-count exemption — exposing 380 personal Gift Aid records requires ICO notification within 72 hours.',
      },
      {
        id: 's4',
        text: 'After eradicating persistence, CSDC should rebuild Outreach-PC3 from a clean golden image and restore verified immutable backups.',
        isFlawed: false,
        flawExplanation: 'Correct NCSC Recovery procedure preventing immediate reinfection.',
      },
    ],
    actualBand: 1,
    bandRationale:
      'Band 1: Mixes sound network containment with catastrophic forensic destruction (pulling the plug/formatting) and an unlawful recommendation to conceal a personal data breach from the ICO.',
    rewritePrompt:
      'Write a Band 3 response explaining forensic preservation during containment and the mandatory UK GDPR Art. 33/34 ICO 72-hour notification decision.',
    rewriteCriteria: [
      {
        id: 'forensics',
        label: 'Preserve RAM / Chain of Custody',
        keywords: ['ram', 'volatile', 'forensic', 'chain of custody', 'isolate', 'edr', 'preserve', 'memory'],
        hint: 'Explain isolating over the network instead of pulling power so volatile RAM and forensic logs stay intact.',
      },
      {
        id: 'ico',
        label: 'ICO 72-Hour Notification (Art. 33)',
        keywords: ['ico', '72', 'gdpr', 'art. 33', 'article 33', '380', 'gift aid', 'notify'],
        hint: 'Cite UK GDPR Art. 33 requiring ICO notification within 72 hours for the 380 donor Gift Aid records.',
      },
      {
        id: 'donors',
        label: 'Donor Notification & Accountability',
        keywords: ['donor', 'art. 34', 'article 34', 'data subject', 'trustee', 'lessons learned', 'immutable'],
        hint: 'Reference assessing direct donor notification (Art. 34), informing trustees, and post-incident Lessons Learned.',
      },
    ],
    modelDistinctionAnswer:
      'Technicians must NOT pull power or format Outreach-PC3; instead, isolate the host at the EDR/switchport layer to preserve volatile RAM, active process artifacts, and forensic chain of custody. Because 380 donor personal Gift Aid records were exposed, UK GDPR Article 33 mandates notifying the ICO within 72 hours (regardless of record count), alongside assessing direct donor notification under Article 34, briefing CSDC trustees, and documenting Lessons Learned after clean recovery from immutable 3-2-1 backups.',
  },
];

export function evaluateExaminerChallenge(params: {
  challenge: ExaminerChallengeCase;
  flaggedSegmentIds: string[];
  selectedBand: TLevelBand;
  rewriteText: string;
}): ExaminerChallengeGrade {
  const { challenge, flaggedSegmentIds, selectedBand, rewriteText } = params;
  const flaggedSet = new Set(flaggedSegmentIds);

  const actualFlawedIds = challenge.segments.filter((s) => s.isFlawed).map((s) => s.id);
  const truePositives = actualFlawedIds.filter((id) => flaggedSet.has(id)).length;
  const falsePositives = challenge.segments.filter(
    (s) => !s.isFlawed && flaggedSet.has(s.id)
  ).length;

  const flawMaxPoints = 20;
  const rawFlawScore = truePositives * 10 - falsePositives * 5;
  const flawPrecisionPoints = Math.max(0, Math.min(flawMaxPoints, rawFlawScore));
  const exactFlawsFound = truePositives === actualFlawedIds.length && falsePositives === 0;

  const bandMaxPoints = 10;
  const exactBandMatch = selectedBand === challenge.actualBand;
  const bandPoints = exactBandMatch
    ? 10
    : Math.abs(selectedBand - challenge.actualBand) === 1
    ? 5
    : 0;

  const rewriteMaxPoints = 20;
  const rewriteEval = evaluateExaminerRewrite(rewriteText, challenge.rewriteCriteria);
  const rewritePoints =
    rewriteEval.band === 3 ? 20 : rewriteEval.band === 2 ? 13 : rewriteText.trim().length >= 8 ? 6 : 0;

  return {
    flawPrecisionPoints,
    flawMaxPoints,
    bandPoints,
    bandMaxPoints,
    rewritePoints,
    rewriteMaxPoints,
    totalPoints: flawPrecisionPoints + bandPoints + rewritePoints,
    maxPoints: flawMaxPoints + bandMaxPoints + rewriteMaxPoints,
    rewriteEval,
    exactFlawsFound,
    exactBandMatch,
  };
}
