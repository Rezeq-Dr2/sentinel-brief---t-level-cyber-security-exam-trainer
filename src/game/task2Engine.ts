/**
 * Task 2 Modular Exam Simulator Engine — Vulnerability Triage, Technical Remediation & Security Policy.
 *
 * Designed as a clean data-driven engine (`TASK2_SPEC`) so individual questions, artifacts,
 * remediation patches, and mark weightings can be swapped easily once real past papers are added.
 * 100% original CSDC Bristol Harbourside content.
 */

import { FinalExamReport, GameMode, TLevelBand, TLevelGrade } from './types';

export type Task2ActivityTab = 'brief' | 'activityA' | 'activityB' | 'activityC';
export type DefectSeverity = 'Critical' | 'High' | 'Medium' | 'Low';
export type PolicyDomain =
  | 'Access Control & IAM'
  | 'Patch & Vulnerability Management'
  | 'Endpoint & Kiosk Hardening'
  | 'Data Protection & Encryption'
  | 'Acceptable Use & Training';

export interface Task2ArtifactSpec {
  id: string;
  code: string;
  systemName: string;
  role: string;
  format: 'config' | 'audit' | 'script' | 'gpo';
  lines: string[];
  isVulnerable: boolean;
  /** 0-indexed line numbers that prove the defect (empty if compliant decoy) */
  evidenceLineIndices: number[];
  expectedSeverity: DefectSeverity | null;
  defectSummary: string;
  examinerNote: string;
}

export interface Task2RemediationOption {
  id: string;
  label: string;
  commandPreview: string;
  isCorrect: boolean;
  feedback: string;
}

export interface Task2RemediationTask {
  id: string;
  linkedArtifactId: string;
  systemName: string;
  title: string;
  brief: string;
  verificationCheckLabel: string;
  options: Task2RemediationOption[];
  studyHint: string;
}

export interface Task2ArtifactDecision {
  artifactId: string;
  verdict: 'defect' | 'compliant' | '';
  citedLineIndex: number | null;
  severity: DefectSeverity;
  rationale: string;
}

export interface Task2PolicyClause {
  id: string;
  domain: PolicyDomain;
  linkedArtifactId: string;
  title: string;
  policyRule: string;
  enforcement: string;
  reviewCycle: string;
}

export interface Task2CoachingCheck {
  id: string;
  label: string;
  met: boolean;
  hint: string;
}

export interface Task2CoachingSummary {
  readyForBand3: boolean;
  metCount: number;
  totalCount: number;
  checks: Task2CoachingCheck[];
  nextTip: string;
}

export interface Task2ActivityAEval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  exactVerdicts: number;
  totalArtifacts: number;
  evidenceCitedCount: number;
  defectCount: number;
  perArtifact: {
    artifactId: string;
    code: string;
    systemName: string;
    correctVerdict: boolean;
    citedValidLine: boolean;
    severityMatched: boolean;
    rationaleSolid: boolean;
    feedback: string;
  }[];
  strengths: string[];
  improvements: string[];
}

export interface Task2ActivityBEval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  verifiedCount: number;
  totalTasks: number;
  perTask: {
    taskId: string;
    systemName: string;
    title: string;
    passed: boolean;
    selectedLabel: string;
    feedback: string;
  }[];
  strengths: string[];
  improvements: string[];
}

export interface Task2ActivityCEval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  validClauseCount: number;
  domainsCovered: PolicyDomain[];
  linkedCount: number;
  strengths: string[];
  improvements: string[];
}

export interface Task2QocEval {
  marks: number;
  maxMarks: number;
  matchedTerms: string[];
  feedback: string;
}

export interface Task2Evaluation {
  totalMarks: number;
  maxMarks: number;
  percent: number;
  grade: TLevelGrade;
  activityA: Task2ActivityAEval;
  activityB: Task2ActivityBEval;
  activityC: Task2ActivityCEval;
  qoc: Task2QocEval;
}

export interface Task2Draft {
  scenarioId: 'csdc-bristol-task2';
  mode: GameMode;
  elapsedSeconds: number;
  decisions: Record<string, Task2ArtifactDecision>;
  selectedFixes: Record<string, string>;
  verificationRun: boolean;
  clauses: Task2PolicyClause[];
  updatedAtIso: string;
}

export const TASK2_STORAGE_KEY = 'sentinel_brief_task2_csdc_draft_v1';

export const TASK2_POLICY_DOMAINS: PolicyDomain[] = [
  'Access Control & IAM',
  'Patch & Vulnerability Management',
  'Endpoint & Kiosk Hardening',
  'Data Protection & Encryption',
  'Acceptable Use & Training',
];

const TASK2_VOCAB_TERMS = [
  'tls 1.3',
  'hsts',
  'mfa',
  'least privilege',
  'rbac',
  'aes-256',
  'encryption',
  'gpo',
  'usb',
  'patching',
  'uk gdpr',
  'pci-dss',
  'audit',
  'credentials',
  'hardening',
  'principle of least privilege',
  'ncsc',
  'iso 27001',
  'confidentiality',
  'integrity',
  'availability',
];

export const TASK2_SPEC = {
  id: 'csdc-bristol-task2' as const,
  mockCode: 'CSDC-T2-MODULAR',
  title: 'Task 2 · Security Defects, Patching & Policy (CSDC Bristol)',
  shortTitle: 'Task 2 · CSDC Bristol',
  subtitle: 'Vulnerability Management, Technical Remediation & Information Security Policy',
  suggestedHours: 10,
  totalMarks: 45,
  activityMarks: {
    activityA: 15,
    activityB: 15,
    activityC: 9,
    qoc: 6,
  },
  briefParagraphs: [
    'Following the initial network design at Caledonia Science & Space Discovery Centre (CSDC Bristol Harbourside), you have been assigned to carry out a pre-opening security audit of live server configs, Active Directory accounts, public kiosk policies, and database backup jobs.',
    'Complete all three activities: (A) triage system artifacts to separate genuine security defects from compliant systems and cite smoking-gun lines, (B) deploy safe technical remediation patches and verify them, and (C) draft enforceable Information Security Policy clauses tied back to the defects you uncovered.',
  ],
  artifacts: [
    {
      id: 't2-web-tls',
      code: 'D1',
      systemName: 'CSDC-WEB-01 · Online Ticketing Portal',
      role: 'Public HTTPS Reverse Proxy (Nginx)',
      format: 'config',
      lines: [
        'server {',
        '  listen 443 ssl http2;',
        '  server_name tickets.csdc-bristol.org.uk;',
        '  ssl_protocols TLSv1 TLSv1.1 TLSv1.2;',
        '  ssl_ciphers ALL:!aNULL:RC4+RSA:+HIGH;',
        '  # add_header Strict-Transport-Security "max-age=31536000";',
        '  proxy_pass http://10.40.10.25:8080;',
        '}',
      ],
      isVulnerable: true,
      evidenceLineIndices: [3, 4, 5],
      expectedSeverity: 'High',
      defectSummary: 'Deprecated TLSv1/1.1 protocols, weak RC4 cipher suite, and HSTS header commented out.',
      examinerNote:
        'Line 4 enables obsolete TLSv1/1.1 (PCI-DSS non-compliant), Line 5 allows broken RC4 ciphers, and Line 6 disables HSTS—exposing ticketing checkout traffic to downgrade and MitM attacks.',
    },
    {
      id: 't2-pos-ad',
      code: 'D2',
      systemName: 'CSDC-POS-AD · Box Office Identity Audit',
      role: 'Admissions & Box Office Active Directory OU',
      format: 'audit',
      lines: [
        'ACCOUNT            ROLE           MFA      LAST_PWD_SET   NOTES',
        'boxoffice_shared   Domain Admin   OFF      2023-09-14     Used by 6 casual staff',
        'svc_ticketing      Service Acct   N/A      2026-01-12     Managed gMSA (least priv)',
        'ext_contractor02   Local Admin    OFF      2025-04-02     Contract ended Nov 2025',
        'admin_rpatel       Tier-0 Admin   FIDO2    2026-02-01     Break-glass audited',
      ],
      isVulnerable: true,
      evidenceLineIndices: [1, 3],
      expectedSeverity: 'Critical',
      defectSummary: 'Shared Domain Admin login with MFA off and an active stale ex-contractor admin account.',
      examinerNote:
        'Line 2 breaks accountability and least privilege (shared Domain Admin without MFA), while Line 4 leaves a former contractor with Local Admin access 4+ months after leaving.',
    },
    {
      id: 't2-kiosk-gpo',
      code: 'D3',
      systemName: 'CSDC-KIOSK-GPO · Discovery Zone Kiosks A1–D3',
      role: 'Windows Group Policy Export (Public Touch-Kiosks)',
      format: 'gpo',
      lines: [
        '[Computer Configuration\\Administrative Templates\\System]',
        'RemovableStorage\\AllRemovableClasses: Deny_All = DISABLED',
        'AutoAdminLogon = 1 (Account: CSDC\\kiosk_local_admin)',
        'Shell = explorer.exe (Ctrl+Alt+Del & PowerShell unrestricted)',
        'ScreenSaverTimeout = 600',
      ],
      isVulnerable: true,
      evidenceLineIndices: [1, 2, 3],
      expectedSeverity: 'High',
      defectSummary: 'USB storage allowed, auto-login runs as local admin, and unrestricted OS shell/PowerShell.',
      examinerNote:
        'Public visitors can plug in malicious USB devices (Line 2) and break out into PowerShell with local admin rights (Lines 3–4), risking malware spread across the centre.',
    },
    {
      id: 't2-sql-backup',
      code: 'D4',
      systemName: 'CSDC-SQL-01 · Nightly Gift Aid Backup Job',
      role: 'Scheduled Cron / Backup Script (/opt/scripts/backup.sh)',
      format: 'script',
      lines: [
        '#!/bin/bash',
        '# Permissions: -rwxrwxrwx (777) root:staff',
        'DB_USER="giftaid_sa"',
        'DB_PASS="BristolSpace2025!"',
        'mysqldump -u $DB_USER -p$DB_PASS giftaid_db > /mnt/nas/giftaid_plain.sql',
        'echo "Backup complete $(date)" >> /var/log/backup.log',
      ],
      isVulnerable: true,
      evidenceLineIndices: [1, 3, 4],
      expectedSeverity: 'Critical',
      defectSummary: 'Hardcoded plaintext DB password in a world-writable script and unencrypted SQL dump.',
      examinerNote:
        'Lines 2, 4, and 5 expose UK GDPR donor records: chmod 777 allows tampering, DB_PASS is hardcoded in plaintext, and the backup SQL dump is stored completely unencrypted on the NAS.',
    },
    {
      id: 't2-dns-ok',
      code: 'C1',
      systemName: 'CSDC-DNS-01 · Internal Resolver',
      role: 'Split-Horizon DNS Server (Hardened)',
      format: 'config',
      lines: [
        'options {',
        '  recursion yes;',
        '  allow-recursion { 10.40.10.0/24; 10.40.20.0/24; };',
        '  allow-transfer { none; };',
        '  dnssec-validation auto;',
        '  version "not disclosed";',
        '};',
      ],
      isVulnerable: false,
      evidenceLineIndices: [],
      expectedSeverity: null,
      defectSummary: 'Compliant hardened DNS configuration (no open recursion, zone transfers disabled, DNSSEC on).',
      examinerNote:
        'Compliant decoy: recursion is restricted to internal staff VLANs, zone transfers are blocked, DNSSEC validation is enabled, and version banners are hidden.',
    },
    {
      id: 't2-siem-ok',
      code: 'C2',
      systemName: 'CSDC-SIEM-01 · Central Syslog Collector',
      role: 'Immutable Audit Log Forwarder (Hardened)',
      format: 'audit',
      lines: [
        'TLS_SYSLOG_TRANSPORT=TLSv1.3 (mutual cert auth)',
        'RETENTION_DAYS=365 (WORM append-only bucket)',
        'ADMIN_ACCESS=MFA + Jump-Host VLAN 99 only',
        'NTP_SYNC=chrony.uk.pool.ntp.org (offset 0.4ms)',
        'LAST_SECURITY_PATCH=2026-03-01 (0 critical CVEs)',
      ],
      isVulnerable: false,
      evidenceLineIndices: [],
      expectedSeverity: null,
      defectSummary: 'Compliant hardened log server with TLS 1.3 mTLS, WORM retention, NTP sync, and current patches.',
      examinerNote:
        'Compliant decoy: encrypted log transport, append-only integrity protection, synced timestamps for forensics, and zero critical CVEs.',
    },
  ] as Task2ArtifactSpec[],
  remediationTasks: [
    {
      id: 'fix-web-tls',
      linkedArtifactId: 't2-web-tls',
      systemName: 'CSDC-WEB-01',
      title: 'Enforce TLS 1.2/1.3 Strong Ciphers & HSTS on Ticketing Portal',
      brief:
        'Eliminate deprecated TLS 1.0/1.1 & RC4 ciphers on tickets.csdc-bristol.org.uk and enable HSTS without breaking modern visitor browsers.',
      verificationCheckLabel: 'TLS Scanner: TLS 1.2/1.3 Only · AEAD Ciphers · HSTS Active',
      studyHint:
        'Pick the patch that enforces TLSv1.2/TLSv1.3 with modern ECDHE/AES-GCM ciphers and activates Strict-Transport-Security.',
      options: [
        {
          id: 'web-opt-good',
          label: 'Enforce TLSv1.2 + TLSv1.3, ECDHE-AES-GCM ciphers, and enable HSTS',
          commandPreview:
            'ssl_protocols TLSv1.2 TLSv1.3;\nssl_ciphers HIGH:!aNULL:!MD5:!RC4;\nadd_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;',
          isCorrect: true,
          feedback:
            'Verified: Deprecated protocols and RC4 removed, HSTS active, and PCI-DSS transport security satisfied.',
        },
        {
          id: 'web-opt-bad1',
          label: 'Keep TLSv1.1 for legacy browsers and only remove RC4',
          commandPreview: 'ssl_protocols TLSv1.1 TLSv1.2;\nssl_ciphers DEFAULT:!RC4;',
          isCorrect: false,
          feedback:
            'Failed verification: TLSv1.1 is deprecated under PCI-DSS/NCSC guidance and HSTS is still missing.',
        },
        {
          id: 'web-opt-bad2',
          label: 'Redirect checkout traffic to plain HTTP port 80 to reduce CPU load',
          commandPreview: 'listen 80; return 200;',
          isCorrect: false,
          feedback:
            'Critical failure: Serving card ticketing over unencrypted HTTP exposes payment credentials in plaintext.',
        },
      ],
    },
    {
      id: 'fix-pos-ad',
      linkedArtifactId: 't2-pos-ad',
      systemName: 'CSDC-POS-AD',
      title: 'Remove Shared Domain Admin, Revoke Ex-Contractor & Enforce Named MFA',
      brief:
        'Restore individual accountability and least privilege for Admissions & Box Office staff accounts in Active Directory.',
      verificationCheckLabel: 'IAM Audit: 0 Shared Admins · 0 Stale Accounts · 100% Staff MFA',
      studyHint:
        'Disable both boxoffice_shared and ext_contractor02, provision individual standard accounts for casual staff, and enforce MFA.',
      options: [
        {
          id: 'ad-opt-bad1',
          label: 'Change boxoffice_shared password every 90 days and email it to staff',
          commandPreview: 'Set-ADAccountPassword boxoffice_shared; Send-MailMessage -To boxoffice@csdc...',
          isCorrect: false,
          feedback:
            'Failed verification: Shared Domain Admin accounts still destroy audit trails, violate least privilege, and leave ext_contractor02 active.',
        },
        {
          id: 'ad-opt-good',
          label: 'Disable shared & ex-contractor accounts; issue named least-privilege logins + MFA',
          commandPreview:
            'Disable-ADAccount boxoffice_shared, ext_contractor02;\nNew-ADUser -Department BoxOffice -Role StandardPOS;\nSet-ConditionalAccessPolicy -RequireMFA $true;',
          isCorrect: true,
          feedback:
            'Verified: Shared Domain Admin and stale contractor revoked; named accounts with least privilege and MFA enforced.',
        },
        {
          id: 'ad-opt-bad2',
          label: 'Delete all accounts in the Box Office OU including svc_ticketing gMSA',
          commandPreview: 'Get-ADUser -SearchBase "OU=BoxOffice" | Remove-ADUser -Force',
          isCorrect: false,
          feedback:
            'Availability breach: Deleting the healthy svc_ticketing managed service account causes an immediate Box Office outage.',
        },
      ],
    },
    {
      id: 'fix-kiosk-gpo',
      linkedArtifactId: 't2-kiosk-gpo',
      systemName: 'CSDC-KIOSK-GPO',
      title: 'Lock Down Discovery Zone Kiosks (Disable USB, Non-Admin Assigned Access)',
      brief:
        'Prevent visitors in Discovery Zones A–D from injecting USB malware or escaping the STEM exhibit browser.',
      verificationCheckLabel: 'GPO Compliance: USB Blocked · Non-Admin Kiosk Shell · PowerShell Locked',
      studyHint:
        'Block removable USB storage, switch auto-login to a dedicated non-privileged kiosk user, and lock the shell to Assigned Access.',
      options: [
        {
          id: 'kiosk-opt-good',
          label: 'Enable USB Deny_All, switch to standard kiosk account, lock Assigned Access & AppLocker',
          commandPreview:
            'RemovableStorage\\AllRemovableClasses: Deny_All = ENABLED\nAutoAdminLogon = 1 (Standard User: CSDC\\kiosk_visitor_std)\nAssignedAccess: Single-App STEM Browser + AppLocker Block PowerShell/CMD',
          isCorrect: true,
          feedback:
            'Verified: USB mass storage blocked, admin privileges stripped, and OS shell locked against visitor breakout.',
        },
        {
          id: 'kiosk-opt-bad1',
          label: 'Put a laminated sign asking visitors not to insert USB sticks',
          commandPreview: '# Administrative notice only — no GPO technical enforcement',
          isCorrect: false,
          feedback:
            'Failed verification: Signs alone do not stop malicious visitors; technical USB lockout and non-admin kiosk shell are mandatory.',
        },
        {
          id: 'kiosk-opt-bad2',
          label: 'Shorten screensaver timeout to 60 seconds while keeping kiosk_local_admin',
          commandPreview: 'ScreenSaverTimeout = 60',
          isCorrect: false,
          feedback:
            'Failed verification: Active USB ports and local admin shell access remain wide open.',
        },
      ],
    },
    {
      id: 'fix-sql-backup',
      linkedArtifactId: 't2-sql-backup',
      systemName: 'CSDC-SQL-01',
      title: 'Remove Hardcoded Credentials, Restrict Script Permissions & Encrypt Backups',
      brief:
        'Protect Gift Aid personal data inside /opt/scripts/backup.sh and the resulting NAS backup archive.',
      verificationCheckLabel: 'Backup Audit: chmod 700 · Vaulted Creds · AES-256 Encrypted Archive',
      studyHint:
        'Rotate the exposed password, load credentials from a 600-restricted secrets file/vault, lock script permissions to 700, and encrypt dumps with AES-256.',
      options: [
        {
          id: 'sql-opt-bad1',
          label: 'Base64-encode DB_PASS inside backup.sh so it looks unreadable',
          commandPreview: 'DB_PASS=$(echo "QnJpc3RvbFNwYWNlMjAyNSE=" | base64 -d)',
          isCorrect: false,
          feedback:
            'Failed verification: Base64 is trivial encoding, not encryption; chmod 777 and plaintext SQL dumps remain exposed.',
        },
        {
          id: 'sql-opt-bad2',
          label: 'Disable nightly backups completely so no SQL file exists on the NAS',
          commandPreview: 'crontab -r # backups disabled',
          isCorrect: false,
          feedback:
            'Availability failure: Disabling backups leaves CSDC unable to recover Gift Aid records after ransomware or disk failure.',
        },
        {
          id: 'sql-opt-good',
          label: 'Rotate DB password, chmod 700 script, use 600 credential file & AES-256 GPG encryption',
          commandPreview:
            'chmod 700 /opt/scripts/backup.sh && chmod 600 /etc/mysql/backup.cnf\n# Rotated DB password stored in /etc/mysql/backup.cnf (root only)\nmysqldump --defaults-extra-file=/etc/mysql/backup.cnf giftaid_db | gpg --symmetric --cipher-algo AES256 -o /mnt/nas/giftaid.sql.gpg',
          isCorrect: true,
          feedback:
            'Verified: Hardcoded secret rotated and isolated, script tamper-proofed (700), and UK GDPR backup encrypted with AES-256.',
        },
      ],
    },
  ] as Task2RemediationTask[],
  exampleClauses: [
    {
      id: 't2-ex-1',
      domain: 'Access Control & IAM' as PolicyDomain,
      linkedArtifactId: 't2-pos-ad',
      title: 'Named Account Accountability, MFA & Joiners-Movers-Leavers (JML) Policy',
      policyRule:
        'All CSDC staff and contractors must authenticate using individual named accounts governed by least privilege and mandatory MFA. Shared administrative logins are strictly prohibited, and leaver accounts must be revoked within 4 hours of contract termination.',
      enforcement:
        'Enforced via Active Directory Conditional Access (MFA), automated HR-to-AD leaver alerts, and monthly privileged group audits by IT Security.',
      reviewCycle: 'Quarterly access recertification & annual policy review',
    },
    {
      id: 't2-ex-2',
      domain: 'Data Protection & Encryption' as PolicyDomain,
      linkedArtifactId: 't2-sql-backup',
      title: 'Encryption in Transit, Encrypted Backups & Secrets Management Standard',
      policyRule:
        'All public ticketing endpoints must enforce TLS 1.2/1.3 with HSTS in compliance with PCI-DSS and UK GDPR Art. 32. Hardcoded passwords in scripts are banned; all database backups containing Gift Aid personal data must be encrypted with AES-256.',
      enforcement:
        'Automated weekly TLS scans on CSDC-WEB-01, pre-commit secret scanning, root-only file permissions (chmod 700/600), and monthly encrypted restore drills.',
      reviewCycle: 'Bi-annual technical audit & annual board sign-off',
    },
  ] as Task2PolicyClause[],
};

export function createInitialTask2Decisions(): Record<string, Task2ArtifactDecision> {
  const map: Record<string, Task2ArtifactDecision> = {};
  for (const art of TASK2_SPEC.artifacts) {
    map[art.id] = {
      artifactId: art.id,
      verdict: '',
      citedLineIndex: null,
      severity: 'High',
      rationale: '',
    };
  }
  return map;
}

export function createBlankPolicyClause(index: number): Task2PolicyClause {
  return {
    id: `policy-${Date.now()}-${index}`,
    domain: 'Access Control & IAM',
    linkedArtifactId: '',
    title: '',
    policyRule: '',
    enforcement: '',
    reviewCycle: '',
  };
}

function getBandFromPercent(pct: number): TLevelBand {
  if (pct >= 78) return 3;
  if (pct >= 55) return 2;
  if (pct >= 25) return 1;
  return 0;
}

export function getTask2Grade(totalMarks: number): TLevelGrade {
  const pct = Math.round((totalMarks / TASK2_SPEC.totalMarks) * 100);
  if (pct >= 80) return 'Distinction';
  if (pct >= 65) return 'Merit';
  if (pct >= 50) return 'Pass';
  return 'Working Towards Pass';
}

function countKeywordMatches(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  return keywords.filter((kw) => lower.includes(kw));
}

export function evaluateTask2PolicyRowChecklist(
  clause: Task2PolicyClause,
  validArtifactIds: Set<string>
): Task2CoachingSummary {
  const combined = `${clause.title} ${clause.policyRule} ${clause.enforcement} ${clause.reviewCycle}`;
  const hasVocab = countKeywordMatches(combined, TASK2_VOCAB_TERMS).length >= 1;
  const checks: Task2CoachingCheck[] = [
    {
      id: 'link',
      label: 'Linked to Defect',
      met: Boolean(clause.linkedArtifactId && validArtifactIds.has(clause.linkedArtifactId)),
      hint: 'Link this policy clause to one of the CSDC defects (D1–D4) found in Activity A.',
    },
    {
      id: 'title',
      label: 'Clause Title',
      met: clause.title.trim().length >= 8,
      hint: 'Give this policy clause a clear professional title (e.g. MFA & Leaver Revocation Policy).',
    },
    {
      id: 'rule',
      label: 'Policy Rule',
      met: clause.policyRule.trim().length >= 35 && hasVocab,
      hint: 'Write a clear mandatory rule referencing standards/controls (TLS 1.3, MFA, AES-256, UK GDPR, PCI-DSS).',
    },
    {
      id: 'enforcement',
      label: 'Enforcement',
      met: clause.enforcement.trim().length >= 20,
      hint: 'Explain how IT or management enforces and audits compliance technically or procedurally.',
    },
    {
      id: 'review',
      label: 'Review Cycle',
      met: clause.reviewCycle.trim().length >= 8,
      hint: 'Specify a concrete review cadence (e.g. Quarterly audit & annual board review).',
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
      : 'Band-3 ready policy clause — clear mandate, linked defect, enforcement, and review cycle.',
  };
}

export function evaluateTask2(params: {
  decisions: Record<string, Task2ArtifactDecision>;
  selectedFixes: Record<string, string>;
  clauses: Task2PolicyClause[];
}): Task2Evaluation {
  const { decisions, selectedFixes, clauses } = params;

  // --- Activity A (15 Marks) ---
  let exactVerdicts = 0;
  let evidenceCitedCount = 0;
  let rawA = 0;
  const perArtifact: Task2ActivityAEval['perArtifact'] = [];
  const defects = TASK2_SPEC.artifacts.filter((a) => a.isVulnerable);

  for (const art of TASK2_SPEC.artifacts) {
    const dec = decisions[art.id];
    const verdict = dec?.verdict ?? '';
    const correctVerdict = art.isVulnerable ? verdict === 'defect' : verdict === 'compliant';
    const citedValidLine =
      art.isVulnerable &&
      dec?.citedLineIndex !== null &&
      dec?.citedLineIndex !== undefined &&
      art.evidenceLineIndices.includes(dec.citedLineIndex);
    const severityMatched = art.isVulnerable
      ? dec?.severity === art.expectedSeverity
      : correctVerdict;
    const rationaleSolid = (dec?.rationale?.trim().length ?? 0) >= 20;

    if (correctVerdict) exactVerdicts += 1;
    if (citedValidLine) evidenceCitedCount += 1;

    if (art.isVulnerable) {
      if (correctVerdict) rawA += 1.25;
      if (citedValidLine) rawA += 0.75;
      if (correctVerdict && severityMatched) rawA += 0.5;
      if (correctVerdict && rationaleSolid) rawA += 0.5;
    } else {
      // Compliant decoy (1.5 marks each -> 4*3 + 2*1.5 = 15 marks exact!)
      if (correctVerdict) rawA += 1.0;
      if (correctVerdict && rationaleSolid) rawA += 0.5;
    }

    let feedback = '';
    if (!verdict) {
      feedback = 'Not triaged yet — inspect the config/log lines and select Defect or Compliant.';
    } else if (!correctVerdict) {
      feedback = art.isVulnerable
        ? `Missed defect: ${art.defectSummary}`
        : `False positive: ${art.defectSummary}`;
    } else if (art.isVulnerable && !citedValidLine) {
      feedback = `Correctly flagged as Defect, but click the exact smoking-gun line inside ${art.systemName} for full evidence credit.`;
    } else {
      feedback = `Accurate triage (${art.code}): ${art.examinerNote}`;
    }

    perArtifact.push({
      artifactId: art.id,
      code: art.code,
      systemName: art.systemName,
      correctVerdict,
      citedValidLine,
      severityMatched,
      rationaleSolid,
      feedback,
    });
  }

  const actAMarks = Math.min(15, Math.round(rawA));
  const actAStrengths: string[] = [];
  const actAImprovements: string[] = [];
  if (exactVerdicts === TASK2_SPEC.artifacts.length) {
    actAStrengths.push('Identified all 4 CSDC defects and avoided false positives on both compliant systems.');
  } else {
    actAImprovements.push(
      `Review untriaged or misclassified systems (${exactVerdicts}/${TASK2_SPEC.artifacts.length} exact verdicts).`
    );
  }
  if (evidenceCitedCount < defects.length) {
    actAImprovements.push(
      `Cite the exact smoking-gun line on every defect (${evidenceCitedCount}/${defects.length} cited).`
    );
  } else {
    actAStrengths.push('Cited exact primary evidence lines across all 4 vulnerable systems.');
  }

  // --- Activity B (15 Marks) ---
  let verifiedCount = 0;
  const perTask: Task2ActivityBEval['perTask'] = [];
  for (const task of TASK2_SPEC.remediationTasks) {
    const chosenId = selectedFixes[task.id] ?? '';
    const opt = task.options.find((o) => o.id === chosenId);
    const passed = Boolean(opt?.isCorrect);
    if (passed) verifiedCount += 1;
    perTask.push({
      taskId: task.id,
      systemName: task.systemName,
      title: task.title,
      passed,
      selectedLabel: opt?.label ?? 'No fix selected',
      feedback: opt?.feedback ?? 'Select a technical remediation patch and run Verification Scan.',
    });
  }
  const actBMarks = Math.round((verifiedCount / TASK2_SPEC.remediationTasks.length) * 15);
  const actBStrengths =
    verifiedCount === TASK2_SPEC.remediationTasks.length
      ? ['All 4 CSDC technical patches passed verification without breaking service availability.']
      : verifiedCount > 0
      ? [`${verifiedCount}/${TASK2_SPEC.remediationTasks.length} technical fixes verified cleanly.`]
      : [];
  const actBImprovements =
    verifiedCount < TASK2_SPEC.remediationTasks.length
      ? [
          `Resolve remaining failed/pending technical patches (${verifiedCount}/${TASK2_SPEC.remediationTasks.length} verified).`,
        ]
      : [];

  // --- Activity C (9 Marks) ---
  const validArtifactIds = new Set(defects.map((d) => d.id));
  const substantiveClauses = clauses.filter(
    (c) => c.title.trim().length >= 6 && c.policyRule.trim().length >= 20
  );
  const domainsCovered = Array.from(new Set(substantiveClauses.map((c) => c.domain)));
  const linkedCount = substantiveClauses.filter(
    (c) => c.linkedArtifactId && validArtifactIds.has(c.linkedArtifactId)
  ).length;
  const richClauses = substantiveClauses.filter(
    (c) => evaluateTask2PolicyRowChecklist(c, validArtifactIds).readyForBand3
  ).length;

  let actCMarks = 0;
  if (substantiveClauses.length >= 4 && domainsCovered.length >= 4 && richClauses >= 3) {
    actCMarks = 9;
  } else if (substantiveClauses.length >= 3 && domainsCovered.length >= 3 && linkedCount >= 2) {
    actCMarks = 7;
  } else if (substantiveClauses.length >= 2 && domainsCovered.length >= 2) {
    actCMarks = 5;
  } else if (substantiveClauses.length >= 1) {
    actCMarks = 3;
  }

  const actCStrengths: string[] = [];
  const actCImprovements: string[] = [];
  if (domainsCovered.length >= 3) {
    actCStrengths.push(`Strong policy coverage across ${domainsCovered.length} governance domains.`);
  } else {
    actCImprovements.push(
      'Draft at least 4 Information Security Policy clauses covering IAM, Patching, Endpoint/Kiosk Hardening, and Data Encryption.'
    );
  }
  if (linkedCount < substantiveClauses.length || linkedCount < 3) {
    actCImprovements.push('Link each policy clause directly to a defect ID (D1–D4) from Activity A.');
  }

  // --- Quality of Communication (6 Marks) ---
  const allWritten = [
    ...Object.values(decisions).map((d) => d.rationale),
    ...substantiveClauses.map((c) => `${c.title} ${c.policyRule} ${c.enforcement} ${c.reviewCycle}`),
  ].join(' ');
  const totalWords = allWritten.trim() ? allWritten.trim().split(/\s+/).length : 0;
  const matchedTerms = countKeywordMatches(allWritten, TASK2_VOCAB_TERMS);

  let qocMarks = 0;
  if (matchedTerms.length >= 7) qocMarks += 2;
  else if (matchedTerms.length >= 3) qocMarks += 1;

  if (totalWords >= 120 && substantiveClauses.length >= 3) qocMarks += 2;
  else if (totalWords >= 50) qocMarks += 1;

  if (linkedCount >= 3 && evidenceCitedCount >= 3) qocMarks += 2;
  else if (linkedCount >= 1 || evidenceCitedCount >= 2) qocMarks += 1;

  const qocFeedback =
    qocMarks >= 5
      ? 'Clear, industry-standard technical writing linking forensic findings directly to enforceable policy controls.'
      : qocMarks >= 3
      ? 'Sound structure; add more industry terms (TLS 1.3, MFA, least privilege, AES-256, UK GDPR, PCI-DSS) and link all policy clauses to D1–D4.'
      : 'Expand triage rationales and policy rules using standard cyber vocabulary and explicit defect traceability.';

  const totalMarks = Math.min(45, actAMarks + actBMarks + actCMarks + qocMarks);
  const percent = Math.round((totalMarks / 45) * 100);

  return {
    totalMarks,
    maxMarks: 45,
    percent,
    grade: getTask2Grade(totalMarks),
    activityA: {
      marks: actAMarks,
      maxMarks: 15,
      band: getBandFromPercent(Math.round((actAMarks / 15) * 100)),
      exactVerdicts,
      totalArtifacts: TASK2_SPEC.artifacts.length,
      evidenceCitedCount,
      defectCount: defects.length,
      perArtifact,
      strengths: actAStrengths,
      improvements: actAImprovements,
    },
    activityB: {
      marks: actBMarks,
      maxMarks: 15,
      band: getBandFromPercent(Math.round((actBMarks / 15) * 100)),
      verifiedCount,
      totalTasks: TASK2_SPEC.remediationTasks.length,
      perTask,
      strengths: actBStrengths,
      improvements: actBImprovements,
    },
    activityC: {
      marks: actCMarks,
      maxMarks: 9,
      band: getBandFromPercent(Math.round((actCMarks / 9) * 100)),
      validClauseCount: substantiveClauses.length,
      domainsCovered,
      linkedCount,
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

export function buildTask2FinalReport(
  evalResult: Task2Evaluation,
  mode: GameMode,
  elapsedSeconds: number
): FinalExamReport {
  const actAPct = Math.round((evalResult.activityA.marks / 15) * 100);
  const actBPct = Math.round((evalResult.activityB.marks / 15) * 100);
  const actCPct = Math.round((evalResult.activityC.marks / 9) * 100);
  const qocPct = Math.round((evalResult.qoc.marks / 6) * 100);

  return {
    scenarioId: TASK2_SPEC.id,
    scenarioTitle: 'Task 2 Mock · CSDC Bristol Defects & Policy (45 Marks)',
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
    attacksBlocked: evalResult.activityB.verifiedCount,
    totalAttacks: evalResult.activityB.totalTasks,
    simulatedLossGbp: 0,
    poScores: {
      po1: actBPct,
      po2: actAPct,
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

export function buildTask2PlainTextDossier(params: {
  decisions: Record<string, Task2ArtifactDecision>;
  selectedFixes: Record<string, string>;
  clauses: Task2PolicyClause[];
  evaluation: Task2Evaluation;
}): string {
  const { decisions, clauses, evaluation } = params;
  const lines: string[] = [
    '====================================================================',
    `T-LEVEL CYBER SECURITY MOCK · ${TASK2_SPEC.title.toUpperCase()}`,
    `Reference: ${TASK2_SPEC.mockCode}`,
    '====================================================================',
    `TOTAL SCORE: ${evaluation.totalMarks} / 45 (${evaluation.percent}% · ${evaluation.grade})`,
    `  - Activity A (Defect Triage):      ${evaluation.activityA.marks} / 15 (Band ${evaluation.activityA.band})`,
    `  - Activity B (Remediation & Scan): ${evaluation.activityB.marks} / 15 (Band ${evaluation.activityB.band})`,
    `  - Activity C (Security Policy):    ${evaluation.activityC.marks} / 9  (Band ${evaluation.activityC.band})`,
    `  - Quality of Communication:        ${evaluation.qoc.marks} / 6`,
    '',
    '--- ACTIVITY A: VULNERABILITY & DEFECT TRIAGE ---',
  ];

  for (const res of evaluation.activityA.perArtifact) {
    const art = TASK2_SPEC.artifacts.find((a) => a.id === res.artifactId)!;
    const dec = decisions[art.id];
    const citedText =
      dec?.citedLineIndex !== null && dec?.citedLineIndex !== undefined
        ? art.lines[dec.citedLineIndex]
        : null;
    lines.push(
      `• [${res.code}] ${art.systemName}: Student Verdict=${(dec?.verdict || 'UNANSWERED').toUpperCase()} | Severity=${dec?.severity ?? '-'} | ${res.correctVerdict ? 'CORRECT' : 'INCORRECT'}`
    );
    if (citedText) lines.push(`  Cited Evidence Line: "${citedText.trim()}"`);
    if (dec?.rationale?.trim()) lines.push(`  Student Rationale: ${dec.rationale.trim()}`);
    lines.push(`  Feedback Received: ${res.feedback}`);
  }

  lines.push('');
  lines.push('--- ACTIVITY B: TECHNICAL REMEDIATION & VERIFICATION ---');
  for (const t of evaluation.activityB.perTask) {
    lines.push(`• [${t.passed ? 'VERIFIED' : 'FAILED'}] ${t.systemName} — ${t.title}`);
    lines.push(`  Selected Fix: ${t.selectedLabel}`);
    lines.push(`  Verification Feedback: ${t.feedback}`);
  }

  lines.push('');
  lines.push('--- ACTIVITY C: INFORMATION SECURITY POLICY CLAUSES ---');
  if (clauses.length === 0) {
    lines.push('  (No policy clauses drafted)');
  } else {
    clauses.forEach((c, idx) => {
      const art = TASK2_SPEC.artifacts.find((a) => a.id === c.linkedArtifactId);
      lines.push(
        `[P${idx + 1}] (${c.domain}) ${c.title || 'Untitled'} [Linked: ${art?.code ?? 'Unlinked'}]`
      );
      lines.push(`     Rule: ${c.policyRule || '-'}`);
      lines.push(`     Enforcement: ${c.enforcement || '-'}`);
      lines.push(`     Review Cycle: ${c.reviewCycle || '-'}`);
    });
  }

  lines.push('');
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

export function saveTask2Draft(draft: Task2Draft): void {
  try {
    localStorage.setItem(TASK2_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota errors
  }
}

export function loadTask2Draft(): Task2Draft | null {
  try {
    const raw = localStorage.getItem(TASK2_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Task2Draft;
    if (!parsed || parsed.scenarioId !== 'csdc-bristol-task2') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTask2Draft(): void {
  try {
    localStorage.removeItem(TASK2_STORAGE_KEY);
  } catch {
    // ignore
  }
}
