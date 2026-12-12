export interface FieldGuideSection {
  id: string;
  label: string;
  heading: string;
  intro: string;
  items: {
    term: string;
    detail: string;
    examTip: string;
  }[];
}

export const FIELD_GUIDE_SECTIONS: FieldGuideSection[] = [
  {
    id: 'tasks',
    label: 'Tasks 1, 2 & 3 Overview',
    heading: 'Year 2 T-Level Cyber Security: Full Occupational Specialism Structure',
    intro:
      'Occupational Specialism tasks use Best-Fit Banding (Bands 0 to 3) plus Quality of Communication (QoC). To reach Band 3 (Distinction), every risk, control, patch, policy clause, incident call, and evaluation must cite specific employer brief evidence.',
    items: [
      {
        term: 'Task 1 · Designing a Security Solution (51 Marks)',
        detail:
          'Activity A Risk Assessment (18m), Activity B Physical/Technical/Administrative Security Requirements linked to Risk IDs (18m), Activity C Packet Tracer VLAN/ACL/Console/WPA2 Lab (9m), and Quality of Communication (6m).',
        examTip:
          'Never leave Activity B unlinked — explicitly reference your Activity A Risk IDs (R1, R2...) and balance Physical, Technical, and Administrative controls.',
      },
      {
        term: 'Task 2 · Security Defects, Patching & Policy (45 Marks)',
        detail:
          'Activity A Defect Triage across live configs & logs (15m), Activity B Technical Remediation & Verification Rescan (15m), Activity C Enforceable Information Security Policy Clauses (9m), and QoC (6m).',
        examTip:
          'Always distinguish genuine defects from hardened compliant decoys — flagging secure systems as vulnerable loses precision marks.',
      },
      {
        term: 'Task 3 · Incident Response, DR & Evaluation (45 Marks)',
        detail:
          'Activity A Live Incident Triage & UK GDPR 72-Hour ICO Decision (15m), Activity B Disaster Recovery RTO/RPO & 3-2-1 Runbooks (15m), Activity C 4-Part Trustee Solution Evaluation (9m), and QoC (6m).',
        examTip:
          'Never destroy volatile RAM evidence during containment, and always justify residual risk and realistic limitations in your evaluation.',
      },
    ],
  },
  {
    id: 'task2',
    label: 'Task 2 · Defects & Policy',
    heading: 'Vulnerability Triage, Secure Hardening & Policy Drafting',
    intro:
      'Examiners test whether you can read raw configuration evidence accurately, apply root-cause technical fixes (not cosmetic workarounds), and write enforceable policy clauses.',
    items: [
      {
        term: 'Primary Evidence & False-Positive Discipline',
        detail:
          'Inspect exact lines in Nginx configs, Active Directory OU exports, GPO dumps, cron scripts, DNS resolvers, and SIEM forwarders. Cite the exact line proving the flaw.',
        examTip:
          'Verify whether DNSSEC, split-horizon DNS, or TLS-encrypted syslog forwarding is already hardened before flagging an asset.',
      },
      {
        term: 'Transport, Identity & Endpoint Hardening',
        detail:
          'Enforce TLS 1.2/1.3 + AEAD ciphers + HSTS on public portals; eliminate shared/stale accounts with named RBAC & MFA; block USB storage & PowerShell execution via GPO on public kiosks; encrypt and protect backup credentials.',
        examTip:
          'Avoid "security through obscurity" (like hiding error pages or renaming ports) — always remediate the root misconfiguration.',
      },
      {
        term: 'Enforceable Information Security Policy Clauses',
        detail:
          'High-scoring policy clauses specify: (1) exact scope/assets covered, (2) a measurable mandatory rule ("within 14 days", "TLS 1.3+", "MFA mandatory"), (3) compliance driver (UK GDPR, PCI-DSS, ISO 27001), and (4) enforcement & annual review cadence.',
        examTip:
          'Vague rules like "staff should be careful with passwords" score Band 1. Measurable, auditable rules with consequences score Band 3.',
      },
    ],
  },
  {
    id: 'task3',
    label: 'Task 3 · IR, DR & Eval',
    heading: 'NCSC Incident Response, Disaster Recovery (RTO/RPO) & Evaluation',
    intro:
      'Task 3 tests composure under a live cyber attack, proportionate business continuity planning, and objective critical evaluation for non-technical stakeholders.',
    items: [
      {
        term: 'NCSC Incident Response Lifecycle',
        detail:
          '1. Identification (correlate SIEM/EDR alerts & preserve volatile RAM/logs) → 2. Containment (network-isolate infected hosts, revoke sessions, block C2) → 3. Eradication (remove persistence/scheduled tasks & reset credentials) → 4. Recovery (rebuild from clean golden images + verified immutable backups) → 5. Lessons Learned.',
        examTip:
          'Pulling the power cord destroys RAM forensics; paying ransoms violates NCSC guidance and leaves persistence intact.',
      },
      {
        term: 'RTO, RPO & 3-2-1 Immutable Backups',
        detail:
          'RTO (Recovery Time Objective) = maximum acceptable downtime. RPO (Recovery Point Objective) = maximum tolerable data loss window. 3-2-1 = 3 copies, 2 media types, 1 offsite immutable copy.',
        examTip:
          'Match tiers proportionally: Mission-Critical revenue/GDPR databases need <1h–4h RTO & Immutable 3-2-1 Offsite, whereas stateless public kiosks only need Golden OS Image Redeploy.',
      },
      {
        term: 'Critical Solution Evaluation (Band 3)',
        detail:
          'Evaluate (1) fitness against client brief requirements, (2) concrete verification test results and remaining residual risk, (3) realistic operational constraints (budget, glazing, seasonal staff), and (4) a 6–12 month roadmap (802.1X NAC, pentest, Cyber Essentials Plus).',
        examTip:
          'Never claim a network is "100% secure" — examiners look specifically for honest residual risk analysis and realistic trade-offs.',
      },
    ],
  },
  {
    id: 'cia',
    label: 'CIA & Controls',
    heading: 'CIA Triad & Security Control Taxonomy',
    intro:
      'Examiners award high marks when you use precise security terminology rather than informal phrasing.',
    items: [
      {
        term: 'Confidentiality',
        detail:
          'Preventing unauthorised disclosure of sensitive data (e.g., patient records, payroll, donor Gift Aid records, credentials) through encryption, MFA, RBAC, VLAN isolation, and least privilege.',
        examTip:
          'Select Confidentiality when data exposure, eavesdropping, stolen laptops, or credential theft is the core danger.',
      },
      {
        term: 'Integrity',
        detail:
          'Ensuring data, configurations, and logs cannot be altered or tampered with without authorisation (hashing, digital signatures, immutable logs, input validation, parameterised SQL).',
        examTip:
          'Select Integrity when attackers could alter invoices, medical results, firmware, or audit trails.',
      },
      {
        term: 'Availability',
        detail:
          'Guaranteeing authorised users can reliably access systems and data when needed (DDoS protection, immutable 3-2-1 backups, patching, redundancy, DR plans).',
        examTip:
          'Select Availability when ransomware encryption, legacy server failure, or flooding would halt operations.',
      },
      {
        term: 'Technical · Administrative · Physical Controls',
        detail:
          'Technical = MFA, VLANs, Router ACLs, BitLocker, EDR, patching. Administrative = policies, JML onboarding/offboarding, staff phishing training. Physical = RFID smartcards, privacy filters, CCTV, locked comms cabinets.',
        examTip:
          'Defence in Depth combines all three control categories plus Preventative, Detective, and Corrective functions.',
      },
    ],
  },
  {
    id: 'legislation',
    label: 'UK Law & Standards',
    heading: 'UK Legislation & NCSC Frameworks',
    intro:
      'Linking vulnerabilities, policies, and incident decisions to specific UK legislation and standards demonstrates Performance Outcome 3 (PO3) mastery.',
    items: [
      {
        term: 'UK GDPR & Data Protection Act 2018',
        detail:
          'Article 32 mandates "appropriate technical and organisational measures". Article 33 mandates reporting personal data breaches posing a risk to individuals to the ICO within 72 hours. Article 34 covers notifying affected data subjects.',
        examTip:
          'Health data is Special Category Data (Article 9). There is NO "1,000-person minimum" for ICO breach reporting — even 380 donor records must be reported within 72 hours.',
      },
      {
        term: 'Computer Misuse Act 1990 (CMA)',
        detail:
          'Criminalises unauthorised access to computer material (s.1), unauthorised access with intent to commit further offences (s.2), and unauthorised acts impairing operation / malware / DoS (s.3).',
        examTip:
          'Cite CMA 1990 when discussing unauthorised external intrusion, brute-force attacks, ransomware, or insider misuse.',
      },
      {
        term: 'NCSC Cyber Essentials (5 Technical Controls)',
        detail:
          '1. Firewalls & Internet Gateways · 2. Secure Configuration · 3. User Access Control (MFA & Least Privilege) · 4. Malware Protection · 5. Security Update Management (patch high/critical within 14 days).',
        examTip:
          'Cyber Essentials is the #1 proportionate baseline for UK SMEs and charities on realistic budgets.',
      },
      {
        term: 'Sector Standards (NHS DSPT, PCI-DSS v4.0, ISO/IEC 27001)',
        detail:
          'NHS DSPT governs UK health providers; PCI-DSS v4.0 governs cardholder & payment environments; ISO/IEC 27001 structures an Information Security Management System (ISMS).',
        examTip:
          'Match the standard to the scenario sector — citing PCI-DSS for a healthcare clinic without card processing loses contextual marks.',
      },
    ],
  },
];
