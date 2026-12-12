import { Scenario } from './types';
import { BoardroomPushbackSpec, NodeSleuthSpec } from './enhancementsData';

/**
 * Full Exam-Scale Mock Brief aligned to Year 2 T-Level
 * Digital Support Services — Cyber Security Occupational Specialism.
 *
 * Features:
 * - 10 realistic enterprise assets (7 vulnerable + 3 compliant decoys)
 * - 4-document Client Evidence Pack with planted Policy-vs-Reality contradictions
 * - Technical, Administrative, and Physical controls across a £42,000 budget
 * - Designed for 60m / 3h / 5h multi-lesson controlled assessment practice
 */
export const EXAM_SCALE_SCENARIO: Scenario = {
  id: 'meridian-healthcare',
  title: 'Meridian Diagnostics & Regional Lab',
  companyName: 'Meridian Diagnostics Group Ltd',
  sector: 'Regional Clinical Pathology & Hybrid Healthcare Logistics',
  location: 'Manchester & 2 Satellite Clinics (North West)',
  staffCount: 120,
  budgetGbp: 42000,
  timeLimitSeconds: 10800, // Default 3-hour exam block (configurable 60m / 3h / 5h)
  difficulty: 'Exam-Scale',
  tier: 'exam',
  recommendedMinutes: 180,
  imagePath: '/src/assets/images/scenario_meridian_pathology_1796743131671.jpg',
  regulatoryContext: [
    'UK GDPR (Art. 9 & 32)',
    'Data Protection Act 2018',
    'NHS DSPT (v7)',
    'ISO/IEC 27001:2022',
    'NCSC Cyber Essentials Plus',
  ],
  briefSummary:
    'Meridian Diagnostics rapidly expanded from 45 to 120 hybrid staff across a Manchester pathology lab and two regional clinics, processing 65,000 NHS/private diagnostic records per month. Ahead of a mandatory NHS DSPT & ISO 27001 audit in 6 weeks, you must cross-reference the 4-document Client Evidence Pack against 10 live infrastructure, lab OT, and physical assets, produce a calibrated risk register, and deliver a proportionate £42,000 remediation & DR roadmap.',
  clientObjective:
    'Audit all 10 assets (watch for 3 compliant controls and policy-vs-reality contradictions in the Case File), calibrate the 5×5 risk register, deploy Technical + Administrative + Physical controls within £42,000, and submit your formal Written Exam Deliverables.',
  casePack: [
    {
      id: 'cp-brief',
      title: 'Client Brief & Scope',
      docType: 'brief',
      badge: 'DOC 1 · BRIEF',
      subtitle: 'Commissioning Brief · Chief Information Officer · Ref MDG-OS-2026',
      content: `ORGANISATION: Meridian Diagnostics Group Ltd (120 staff; expanded from 45 staff 18 months ago)
SITES: Manchester Central Pathology Lab (HQ) + Preston & Warrington Outpatient Clinics
SENSITIVE DATA: 65,000 Special Category patient diagnostic records + GP referral reports
CONTRACTUAL SLA: NHS Trust pathology turnaround <= 4 hours (RTO = 4 hours, RPO = 1 hour).
                 Breaching the 4-hour clinical SLA incurs £35,000/day penalty plus NHS DSPT review.
SECURITY BUDGET: £42,000 total Q2/Q3 capital + implementation ceiling (strictly non-negotiable).

ASSESSMENT SCOPE (Tasks 1a, 1b, 1c):
1. Cross-check live technical, lab OT, and physical controls against our InfoSec Policy v1.2.
2. Identify genuine vulnerabilities vs. already-hardened compliant controls (do not waste budget).
3. Produce a 5×5 risk register linked to UK GDPR, NHS DSPT, and ISO 27001 controls.
4. Recommend proportionate Technical, Administrative, and Physical remediations + a Phased Rollout
   and Testing/Disaster Recovery Plan before the external audit in 6 weeks.`,
    },
    {
      id: 'cp-emails',
      title: 'Internal Staff Emails',
      docType: 'email',
      badge: 'DOC 2 · EMAILS',
      subtitle: 'Selected Helpdesk & Operations Threads (Last 14 Days)',
      content: `--------------------------------------------------------------------
FROM: IT Helpdesk Lead <helpdesk@meridiandiag.co.uk>
TO: Infrastructure Manager
SUBJECT: Re: Directors locked out of SSL VPN again
DATE: 12 days ago

"To stop senior clinicians complaining about SMS codes dropping on trains, I put the 18-user
'Exec-Clinicians' group into the MFA-Bypass profile on the SSL VPN appliance. I also haven't
had a maintenance window to upgrade the VPN firmware since v6.2 (2023) because it reboots tunnels."
--------------------------------------------------------------------
FROM: Pathology Lab Supervisor <lab-ops@meridiandiag.co.uk>
TO: Facilities & IT
SUBJECT: Visitor Wi-Fi & Courier Tablets in Lab Wing

"Quick heads-up: the automated blood analyser subnet (VLAN 10) still shares the same switch port
profile as reception guest tablets and Finance printers — our courier tablets can ping the lab
analyser web UI! Also, the Comms Room maglock failed last month, so contractors keep borrowing
reception's shared 'TEMP-CONTRACTOR-04' swipe card and writing initials on the paper clipboard."
--------------------------------------------------------------------
FROM: Finance Controller <finance@meridiandiag.co.uk>
TO: IT Manager
SUBJECT: Why can my laptop browse \\\\BKPSRV01\\NightlyBackups?

"I was looking for Q1 invoices and accidentally opened \\\\BKPSRV01\\NightlyBackups — it let me
create and delete a test folder! Are we still keeping an offline copy? I haven't seen a DR restore
drill report since last February."
--------------------------------------------------------------------`,
    },
    {
      id: 'cp-policy',
      title: 'InfoSec Policy v1.2',
      docType: 'policy',
      badge: 'DOC 3 · POLICY',
      subtitle: 'Meridian Information Security Policy (Last Reviewed 2023 — Outdated)',
      content: `MERIDIAN DIAGNOSTICS GROUP — INFORMATION SECURITY POLICY v1.2 (EXCERPT)
Owner: Operations Director | Status: OVERDUE FOR ANNUAL REVIEW

Section 3.1 — Remote Access & Authentication
  "All remote VPN connections MUST enforce Multi-Factor Authentication with zero exceptions.
   Perimeter appliances MUST be patched within 14 days of Critical NCSC/CVE advisories."
   [AUDIT TIP: Compare this written claim against live VPN logs and Helpdesk emails!]

Section 4.2 — Endpoint & Privilege Hygiene
  "Standard clinicians shall not hold local Administrator rights. All portable laptops carrying
   patient or corporate data must run Full-Disk Encryption enforced via central MDM."

Section 5.4 — Backup & Business Continuity (3-2-1 Rule)
  "Nightly backups must be protected against ransomware modification (immutable/offline copy)
   and tested via documented restore drills every quarter to guarantee our 4-hour RTO."

Section 6.1 — Physical Security
  "Server and comms rooms must enforce individual audit-logged electronic entry. Shared cards
   are prohibited; contractors must be escorted at all times."`,
    },
    {
      id: 'cp-register',
      title: 'Asset & VLAN Register',
      docType: 'register',
      badge: 'DOC 4 · REGISTER',
      subtitle: 'CMDB Infrastructure & Network Segmentation Extract',
      content: `ASSET ID          ZONE / IP              OWNER             STATED STATUS
---------------------------------------------------------------------------------------
mr-edge-vpn       198.51.100.12 (DMZ)    Infra Team        SSL VPN v6.2 (2023)
mr-fw-core        198.51.100.1 (Edge)    NetSec Team       Next-Gen FW HA Pair (Patched)
mr-ad-forest      10.20.1.10 (Core)      Identity Team     Windows Server 2022 DC
mr-lab-ot         10.20.10.0/24 (VLAN10) Pathology Ops     Flat LAN (Analysers + Guest + Fin)
mr-ehr-app        10.20.5.22 (DMZ-App)   External Dev      Patient Portal v2.4 (HTTPS)
mr-backup-vault   10.20.40.15 (Storage)  Infra Team        SMB Share \\\\BKPSRV01\\NightlyBackups
mr-remote-fleet   34 Hybrid Laptops      IT Support        Mixed BYOD/Corp Windows 11
mr-comms-phys     HQ Corridor B / Lab    Facilities        Comms Room + Reception Access
mr-siem-soc       10.20.99.5 (SecOps)    Managed SecOps    Wazuh/SIEM Collector (365d WORM)
mr-mail-gw        Cloud (M365 Tenant)    IT Admin          Exchange Online + DNS Auth`,
    },
  ],
  vulnerabilityTypeOptions: [
    'Unpatched VPN Firmware & Bypassed MFA',
    'Excessive Domain Privileges & Unconstrained Delegation',
    'Unsegmented Flat OT / Clinical & Guest Network',
    'Broken Access Control (IDOR) & SQL Injection',
    'Ransomware-Exposed Writable Backups & Untested DR',
    'Unencrypted Hybrid Laptops with Local Admin Rights',
    'Broken Physical Access Control & Shared Contractor Card',
    'Missing Email Authentication (SPF/DMARC)',
  ],
  threatVectorOptions: [
    'Pre-Auth CVE Exploitation & Credential Stuffing',
    'Kerberos Ticket Forgery & Domain Takeover',
    'Lateral Movement from Guest Wi-Fi to Lab OT',
    'Automated API Enumeration & Database Extraction',
    'Ransomware Encryption of Primary & Backup Data',
    'Lost/Stolen Laptop Data Breach & Malware Install',
    'Tailgating & Unauthorised Physical Hardware Tampering',
    'Phishing & Invoice Spoofing',
  ],
  complianceDriverOptions: [
    'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
    'NCSC Cyber Essentials Plus — Patching & Access Control',
    'NHS DSPT Assertion 9 & 7 — Network Isolation & Resilience',
    'ISO/IEC 27001:2022 Annex A.8.13 — Immutable Backup & DR',
    'NHS DSPT Physical Security & ISO 27001 Annex A.7',
    'Computer Misuse Act 1990 s.1/s.3 — Service Disruption',
  ],
  nodes: [
    // ROW 1 — PERIMETER & DMZ (y: 13)
    {
      id: 'mr-edge-vpn',
      name: 'SSL VPN Concentrator',
      assetRole: 'Remote Access Gateway',
      ipOrZone: '198.51.100.12 · DMZ',
      kind: 'vpn',
      x: 16,
      y: 13,
      connectedTo: ['mr-fw-core', 'mr-ad-forest'],
      evidence: {
        title: 'SSL VPN Firmware & Auth Policy Dump',
        source: 'vpn-cli status --auth-profiles && cve-check',
        format: 'terminal',
        content: `APPLIANCE: Meridian-VPN-3000 | FIRMWARE: v6.2.1 (Released Oct 2023)
[NCSC ADVISORY ALERT] CVE-2025-21904 (CVSS 9.4 Pre-Auth Session Hijack): UNPATCHED
ACTIVE AUTH PROFILES:
  - Standard-Staff: Password + TOTP MFA (82 users)
  - Exec-Clinicians: PASSWORD-ONLY (MFA BYPASS ENABLED — 18 users)
[LOG 24h] 412 failed logins against Exec-Clinicians usernames from 6 Tor exit nodes`,
      },
      vulnerability: {
        id: 'v-mr-vpn',
        shortTitle: 'Unpatched SSL VPN & MFA Bypass Group',
        vulnerabilityType: 'Unpatched VPN Firmware & Bypassed MFA',
        ciaPillar: 'Confidentiality',
        threatVector: 'Pre-Auth CVE Exploitation & Credential Stuffing',
        examiner1aExplanation:
          'Directly contradicts InfoSec Policy v1.2 s.3.1: firmware is 2+ years behind with a live CVSS 9.4 pre-auth flaw, AND 18 senior clinicians sit in an MFA-bypass group actively targeted via Tor.',
        likelihood: 5,
        impact: 5,
        complianceDriver: 'NCSC Cyber Essentials Plus — Patching & Access Control',
        examiner1bExplanation:
          'Likelihood 5 (Almost Certain): CVSS 9.4 pre-auth exploit plus active credential stuffing against MFA-exempt accounts. Impact 5 (Severe): remote perimeter breach exposes 65,000 patient records and core clinical systems.',
        recommendedControlIds: ['mr-ctrl-vpn-patch-mfa'],
        justifications: [
          {
            id: 'j-mr-vpn-1',
            band: 1,
            text: 'Update the VPN box and turn MFA back on for the directors so hackers cannot break in.',
            examinerNote:
              'Band 1 (Basic): Lacks specific CVE/phishing-resistant MFA detail, policy contradiction analysis, and NCSC/UK GDPR framing.',
          },
          {
            id: 'j-mr-vpn-2',
            band: 2,
            text: 'Patch the SSL VPN to remediate CVE-2025-21904 and remove the Exec-Clinicians MFA bypass using app/FIDO2 MFA so trains without SMS signal do not cause lockouts.',
            examinerNote:
              'Band 2 (Merit): Strong operational fix solving the SMS-signal root cause, but omits NCSC Cyber Essentials Plus 14-day patching and UK GDPR Art. 32.',
          },
          {
            id: 'j-mr-vpn-3',
            band: 3,
            text: 'Emergency-patching CVE-2025-21904 and retiring the Exec-Clinicians MFA bypass via offline-capable TOTP/FIDO2 keys eliminates pre-auth and credential-stuffing compromise of Confidential patient records, resolves the Policy s.3.1 violation, and satisfies NCSC Cyber Essentials Plus & UK GDPR Art. 32 at £4,400.',
            examinerNote:
              'Band 3 (Distinction): Solves the clinician SMS-dropout root cause with offline TOTP/FIDO2, closes CVE-2025-21904, cites Policy s.3.1, NCSC CE+, UK GDPR Art. 32, and £4,400 proportionality.',
          },
        ],
      },
    },
    {
      id: 'mr-fw-core',
      name: 'HQ Next-Gen Firewall (HA)',
      assetRole: 'Perimeter Firewall Cluster',
      ipOrZone: '198.51.100.1 · Edge',
      kind: 'firewall',
      x: 50,
      y: 13,
      connectedTo: ['mr-ad-forest', 'mr-ehr-app', 'mr-mail-gw'],
      evidence: {
        title: 'Perimeter Firewall Baseline Verification',
        source: 'fw-ha-cli audit --rules --firmware',
        format: 'config',
        content: `CLUSTER: Active-Passive HA Pair | FIRMWARE: v8.4.3 (Patched 5 days ago)
INBOUND POLICY: Default-Deny (Only 443/TCP to DMZ Reverse Proxy permitted)
MANAGEMENT INTERFACE: Restricted to Jump-VLAN 99 + Hardware MFA
OUTBOUND EGRESS FILTERING: Active (Blocks C2/Tor & unapproved SMB/RDP outbound)
SYSLOG FORWARDING: TLS 1.3 to mr-siem-soc (10.20.99.5) — Healthy`,
      },
      vulnerability: null,
      compliantExplanation:
        'The HQ Next-Gen Firewall HA cluster is fully patched, enforces Default-Deny inbound and egress filtering, isolates management with hardware MFA, and forwards encrypted logs to the SIEM.',
    },
    {
      id: 'mr-mail-gw',
      name: 'M365 Exchange & DNS Auth',
      assetRole: 'Cloud Email & Anti-Phishing',
      ipOrZone: 'meridiandiag.co.uk · Cloud',
      kind: 'server',
      x: 84,
      y: 13,
      connectedTo: ['mr-ad-forest'],
      evidence: {
        title: 'DNS Email Auth & Defender Audit',
        source: 'dig TXT meridiandiag.co.uk && m365-mail-posture',
        format: 'terminal',
        content: `SPF:   "v=spf1 include:spf.protection.outlook.com -all" (Hard Fail)
DKIM:  2048-bit active selector1/selector2 (Rotated 45 days ago)
DMARC: "v=DMARC1; p=reject; rua=mailto:dmarc@meridiandiag.co.uk; pct=100"
DEFENDER FOR OFFICE 365: Safe Links + Safe Attachments + Impersonation Protection ON
PHISHING SIMULATION CLICK RATE (Q1): 2.1% (Below NHS target)`,
      },
      vulnerability: null,
      compliantExplanation:
        'Email authentication is hardened to NCSC best practice with strict SPF (-all), 2048-bit DKIM, DMARC p=reject at 100%, and active Safe Links/Attachments.',
    },

    // ROW 2 — CORE IDENTITY, APPLICATION & LAB OT (y: 39)
    {
      id: 'mr-ad-forest',
      name: 'Active Directory Forest',
      assetRole: 'Identity & Domain Controller',
      ipOrZone: '10.20.1.10 · Core LAN',
      kind: 'server',
      x: 16,
      y: 39,
      connectedTo: ['mr-lab-ot', 'mr-backup-vault', 'mr-siem-soc'],
      evidence: {
        title: 'AD Privilege & Kerberos Audit',
        source: 'Get-ADGroupMember "Domain Admins" && kerberos-audit.ps1',
        format: 'audit_log',
        content: `DOMAIN: meridiandiag.local | FUNCTIONAL LEVEL: Server 2022
MEMBERS OF "Domain Admins": 11 accounts (includes 4 helpdesk techs + 2 ex-contractors!)
PASSWORD POLICY: Min Length 8 chars, No breach-list ban, PasswordNeverExpires=True (19 accts)
KERBEROS AUDIT: Unconstrained Delegation ENABLED on svc_lab_sync (SPN exposed)
PRIVILEGED ACCESS WORKSTATIONS (PAW): None — Admins browse email on Domain Admin sessions`,
      },
      vulnerability: {
        id: 'v-mr-ad',
        shortTitle: 'Bloated Domain Admins & Kerberos Delegation',
        vulnerabilityType: 'Excessive Domain Privileges & Unconstrained Delegation',
        ciaPillar: 'Integrity',
        threatVector: 'Kerberos Ticket Forgery & Domain Takeover',
        examiner1aExplanation:
          '11 Domain Admins (including 2 leaver contractor accounts), 19 non-expiring passwords, and Unconstrained Kerberos Delegation allow any single foothold to escalate to total AD domain takeover.',
        likelihood: 4,
        impact: 5,
        complianceDriver: 'NCSC Cyber Essentials Plus — Patching & Access Control',
        examiner1bExplanation:
          'Likelihood 4 (Likely): leaver accounts, daily admin browsing, and unconstrained delegation make privilege escalation straightforward. Impact 5 (Severe): full AD compromise destroys trust and Integrity across every clinic and lab system.',
        recommendedControlIds: ['mr-ctrl-ad-tiering'],
        justifications: [
          {
            id: 'j-mr-ad-1',
            band: 1,
            text: 'Delete the two old contractors and make everyone use longer passwords in Active Directory.',
            examinerNote:
              'Band 1 (Basic): Misses RBAC/Tier-0 separation, Kerberos delegation removal, NCSC password guidance, and Joiners-Movers-Leavers process.',
          },
          {
            id: 'j-mr-ad-2',
            band: 2,
            text: 'Remove unnecessary Domain Admins, disable unconstrained Kerberos delegation, enforce 12+ character NCSC passphrases, and introduce separate admin accounts.',
            examinerNote:
              'Band 2 (Merit): Good technical clean-up, but misses formal JML administrative offboarding, Integrity linkage, and ISO 27001 / NCSC CE+ proportionality.',
          },
          {
            id: 'j-mr-ad-3',
            band: 3,
            text: 'Enforcing AD Tier-0 Least Privilege (dedicated non-browsing admin accounts + JIT elevation), revoking unconstrained Kerberos delegation, and instituting a formal Joiners-Movers-Leavers (JML) offboarding workflow prevents domain-wide Integrity takeover, aligning to NCSC Cyber Essentials Plus & ISO 27001 A.5.15 at £4,800.',
            examinerNote:
              'Band 3 (Distinction): Combines technical Tier-0 IAM hardening with administrative JML governance, names Kerberos/Integrity impact, and cites NCSC CE+, ISO 27001, and £4,800 value.',
          },
        ],
      },
    },
    {
      id: 'mr-ehr-app',
      name: 'Patient Diagnostic Portal',
      assetRole: 'Web Application & API',
      ipOrZone: '10.20.5.22 · DMZ-App',
      kind: 'database',
      x: 50,
      y: 39,
      connectedTo: ['mr-backup-vault', 'mr-siem-soc'],
      evidence: {
        title: 'Web Portal OWASP Assessment Extract',
        source: 'zap-scan --target portal.meridiandiag.co.uk/api/reports',
        format: 'terminal',
        content: `[HIGH] Broken Object-Level Authorization (IDOR) on GET /api/reports?patientId=44812
  -> Changing patientId=44813 returns another patient's blood pathology PDF without ownership check!
[CRITICAL] SQL Injection on parameter 'surname' (raw string concatenation in Node API)
  -> Payload: surname=' UNION SELECT nhs_no, diagnosis, dob FROM patients-- [HTTP 200 OK]
WAF / API RATE LIMITING: DISABLED`,
      },
      vulnerability: {
        id: 'v-mr-portal',
        shortTitle: 'Patient Portal IDOR & SQL Injection',
        vulnerabilityType: 'Broken Access Control (IDOR) & SQL Injection',
        ciaPillar: 'Confidentiality',
        threatVector: 'Automated API Enumeration & Database Extraction',
        examiner1aExplanation:
          'The internet-facing Patient Diagnostic Portal suffers from both IDOR (incrementing patientId leaks other patients\' PDFs) and exploitable SQL injection exposing 65,000 Special Category records.',
        likelihood: 5,
        impact: 5,
        complianceDriver: 'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
        examiner1bExplanation:
          'Likelihood 5 (Almost Certain): trivially automated IDOR & SQLi on a public web API. Impact 5 (Severe): bulk exfiltration of 65,000 Special Category NHS diagnostic records triggers mandatory 72-hour ICO breach reporting and severe fines.',
        recommendedControlIds: ['mr-ctrl-appsec-waf'],
        justifications: [
          {
            id: 'j-mr-app-1',
            band: 1,
            text: 'Turn on a firewall on the website so nobody can type SQL commands into the search box.',
            examinerNote:
              'Band 1 (Basic): Relies only on a WAF without fixing the root IDOR authorisation flaw or parameterising SQL queries.',
          },
          {
            id: 'j-mr-app-2',
            band: 2,
            text: 'Fix the API to use parameterised queries and check that the logged-in user owns the requested patientId, backed by a managed WAF and rate limiting.',
            examinerNote:
              'Band 2 (Merit): Correct technical fix, but omits OWASP Top 10, Special Category UK GDPR Art. 9/32 obligations, and budget proportionality.',
          },
          {
            id: 'j-mr-app-3',
            band: 3,
            text: 'Refactoring the API to enforce server-side object ownership checks (fixing OWASP A01 IDOR) and parameterised prepared statements (fixing OWASP A03 SQLi), layered with a managed WAF & rate limiting, protects Confidentiality of 65,000 Special Category records under UK GDPR Art. 9 & 32 for £7,200.',
            examinerNote:
              'Band 3 (Distinction): Fixes both root code vulnerabilities (OWASP A01 & A03), adds Defence-in-Depth WAF, links Special Category Confidentiality & UK GDPR Art. 9/32, and justifies £7,200 spend.',
          },
        ],
      },
    },
    {
      id: 'mr-lab-ot',
      name: 'Pathology Lab OT Network',
      assetRole: 'Automated Blood Analysers',
      ipOrZone: '10.20.10.0/24 · VLAN 10',
      kind: 'ot_device',
      x: 84,
      y: 39,
      connectedTo: ['mr-comms-phys'],
      evidence: {
        title: 'Switch VLAN & Clinical OT Audit',
        source: 'show vlan brief && show ip access-lists',
        format: 'config',
        content: `VLAN 10 (Default-Flat — 10.20.10.0/24):
  - Ports 1-14: Automated Pathology Blood Analysers (Embedded Linux, vendor-locked)
  - Ports 15-22: Reception Guest Wi-Fi APs & Courier Tablets (NO CAPTIVE ISOLATION)
  - Ports 23-30: Finance & HR Workstations + Shared Printers
INTER-VLAN ACLs: NONE (ICMP & TCP/8080 open from Guest Wi-Fi directly to Lab Analysers!)`,
      },
      vulnerability: {
        id: 'v-mr-ot',
        shortTitle: 'Flat Clinical Lab OT & Guest Wi-Fi LAN',
        vulnerabilityType: 'Unsegmented Flat OT / Clinical & Guest Network',
        ciaPillar: 'Integrity',
        threatVector: 'Lateral Movement from Guest Wi-Fi to Lab OT',
        examiner1aExplanation:
          'Confirmed by both the Lab Supervisor email and switch config: vendor-locked pathology analysers share VLAN 10 with Guest Wi-Fi and Finance PCs with zero ACL isolation.',
        likelihood: 4,
        impact: 5,
        complianceDriver: 'NHS DSPT Assertion 9 & 7 — Network Isolation & Resilience',
        examiner1bExplanation:
          'Likelihood 4 (Likely): unvetted visitors and courier tablets sit on the same flat L2 broadcast domain as clinical analysers. Impact 5 (Severe): tampering or ransomware halts pathology diagnostics (breaching the £35k/day NHS 4-hour SLA) and risks patient diagnostic Integrity.',
        recommendedControlIds: ['mr-ctrl-vlan-ot'],
        justifications: [
          {
            id: 'j-mr-ot-1',
            band: 1,
            text: 'Change the guest Wi-Fi password and ask visitors not to connect to the lab network.',
            examinerNote:
              'Band 1 (Basic): Purely administrative wishful thinking; fails to segment the flat network.',
          },
          {
            id: 'j-mr-ot-2',
            band: 2,
            text: 'Split the network into separate 802.1Q VLANs for Pathology OT, Corporate/Finance, and Guest Wi-Fi with firewall ACLs blocking traffic into the lab.',
            examinerNote:
              'Band 2 (Merit): Sound segmentation architecture, but misses NHS DSPT / NCSC guidance and the £35k/day 4-hour clinical SLA justification.',
          },
          {
            id: 'j-mr-ot-3',
            band: 3,
            text: 'Implementing 802.1Q VLAN micro-segmentation (dedicated isolated OT, Corporate, and internet-only Guest VLANs) with deny-by-default L3 firewall ACLs eliminates guest-to-analyser lateral movement without replacing vendor-locked clinical kit, protecting diagnostic Integrity & the £35k/day NHS SLA under NHS DSPT Assertion 9 for £5,200.',
            examinerNote:
              'Band 3 (Distinction): Directly addresses vendor-locked OT constraints via compensating network isolation, cites 802.1Q/ACLs, NHS DSPT, diagnostic Integrity, and £5,200 proportionality.',
          },
        ],
      },
    },

    // ROW 3 — HYBRID ENDPOINTS & SIEM (y: 66)
    {
      id: 'mr-remote-fleet',
      name: 'Hybrid Clinician Laptops (34)',
      assetRole: 'Remote & Clinic Endpoints',
      ipOrZone: '10.20.30.0/24 · Hybrid',
      kind: 'workstation',
      x: 24,
      y: 66,
      connectedTo: ['mr-edge-vpn', 'mr-ad-forest'],
      evidence: {
        title: 'Endpoint Encryption & Privilege Scan',
        source: 'intune-cli compliance-report --fleet hybrid-laptops',
        format: 'audit_log',
        content: `TOTAL PORTABLE FLEET: 34 Windows 11 Laptops (used across Preston, Warrington & home)
BITLOCKER FULL-DISK ENCRYPTION: Enabled on 11/34 | DISABLED on 23/34 laptops!
LOCAL ADMINISTRATOR RIGHTS: Granted to 29/34 standard clinician accounts
USB MASS STORAGE BLOCKING: Disabled (3 unencrypted CSV patient exports found on Desktop)
EDR / CENTRAL PATCH COMPLIANCE: 14 laptops missing last 3 monthly Windows security rollups`,
      },
      vulnerability: {
        id: 'v-mr-laptops',
        shortTitle: 'Unencrypted Hybrid Laptops & Local Admin',
        vulnerabilityType: 'Unencrypted Hybrid Laptops with Local Admin Rights',
        ciaPillar: 'Confidentiality',
        threatVector: 'Lost/Stolen Laptop Data Breach & Malware Install',
        examiner1aExplanation:
          'Directly violates InfoSec Policy s.4.2: 23 of 34 travelling laptops lack BitLocker encryption, 29 users have local admin rights, and unencrypted patient CSVs sit on local desktops.',
        likelihood: 4,
        impact: 4,
        complianceDriver: 'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
        examiner1bExplanation:
          'Likelihood 4 (Likely): 34 hybrid laptops travel daily across trains and satellite clinics while 29 users hold local admin rights. Impact 4 (Major): a single stolen unencrypted laptop containing exported patient CSVs constitutes a reportable UK GDPR Art. 9 breach.',
        recommendedControlIds: ['mr-ctrl-mdm-bitlocker'],
        justifications: [
          {
            id: 'j-mr-lap-1',
            band: 1,
            text: 'Remind clinicians not to save patient spreadsheets on their laptops and install free antivirus.',
            examinerNote:
              'Band 1 (Basic): Ignores central MDM BitLocker enforcement, local admin removal, and USB blocking.',
          },
          {
            id: 'j-mr-lap-2',
            band: 2,
            text: 'Enrol all 34 laptops in Microsoft Intune MDM to enforce BitLocker encryption, remove local administrator rights, and block unencrypted USB storage.',
            examinerNote:
              'Band 2 (Merit): Complete technical remediation, but omits Policy s.4.2 alignment, UK GDPR Art. 32 safe-harbour benefit, and cost proportionality.',
          },
          {
            id: 'j-mr-lap-3',
            band: 3,
            text: 'Enforcing Intune MDM baselines across all 34 laptops — mandating TPM BitLocker AES-256 encryption, removing local Admin privileges, blocking removable USB media, and automating patching — closes the Policy s.4.2 gap, protects Confidentiality of mobile patient data under UK GDPR Art. 32 & NCSC Cyber Essentials, and costs a proportionate £5,600.',
            examinerNote:
              'Band 3 (Distinction): Pairs MDM/BitLocker/least-privilege/USB control with Policy s.4.2, Confidentiality, UK GDPR Art. 32, NCSC CE, and £5,600 proportionality.',
          },
        ],
      },
    },
    {
      id: 'mr-siem-soc',
      name: 'Central SIEM & Log Vault',
      assetRole: 'Security Monitoring (24/7)',
      ipOrZone: '10.20.99.5 · SecOps',
      kind: 'server',
      x: 76,
      y: 66,
      connectedTo: ['mr-fw-core', 'mr-backup-vault'],
      evidence: {
        title: 'SIEM Retention & Alerting Verification',
        source: 'siem-cli health --retention --alert-rules',
        format: 'audit_log',
        content: `PLATFORM: Centralised Managed SIEM (WORM Append-Only Storage)
RETENTION WINDOW: 365 days online (exceeds NHS DSPT & ISO 27001 A.8.15 minimums)
TIME SYNC (NTP): Stratum-2 authenticated NTP synced across all collectors
ALERTING: Automated 24/7 SOC alerts active for brute-force, privilege change & mass export
LAST ALERT TEST DRILL: Passed 9 days ago (MTTR alert delivery: 42 seconds)`,
      },
      vulnerability: null,
      compliantExplanation:
        'The Central SIEM & Log Vault is compliant with NHS DSPT and ISO 27001 A.8.15: 365-day immutable WORM retention, NTP sync, and tested 24/7 alerting are already operational.',
    },

    // ROW 4 — BACKUP / DR & PHYSICAL SECURITY (y: 89)
    {
      id: 'mr-backup-vault',
      name: 'Backup & DR Repository',
      assetRole: 'Nightly Clinical Backups',
      ipOrZone: '10.20.40.15 · Storage',
      kind: 'database',
      x: 28,
      y: 89,
      connectedTo: ['mr-ad-forest'],
      evidence: {
        title: 'Backup Share & DR Readiness Audit',
        source: 'backup-audit --share \\\\BKPSRV01\\NightlyBackups',
        format: 'memo',
        content: `SHARE: \\\\BKPSRV01\\NightlyBackups (Domain-Joined Windows Server)
NTFS / SMB PERMISSIONS: "Authenticated Users: Modify/Delete" (Confirmed by Finance email!)
OFFLINE / IMMUTABLE COPY: NONE (Single on-prem RAID array only — violates 3-2-1 rule)
LAST DOCUMENTED RESTORE DRILL: 14 months ago (Policy s.5.4 requires quarterly drills)
CURRENT ESTIMATED RECOVERY TIME: Unknown (>48 hours rebuild — breaches 4-hour NHS RTO)`,
      },
      vulnerability: {
        id: 'v-mr-backup',
        shortTitle: 'Writable SMB Backups & Untested DR',
        vulnerabilityType: 'Ransomware-Exposed Writable Backups & Untested DR',
        ciaPillar: 'Availability',
        threatVector: 'Ransomware Encryption of Primary & Backup Data',
        examiner1aExplanation:
          'Confirmed by Finance\'s email and NTFS audit: every domain user has Modify/Delete access to the only backup share, zero offline/immutable copy exists, and no restore drill has occurred in 14 months (violating Policy s.5.4).',
        likelihood: 4,
        impact: 5,
        complianceDriver: 'ISO/IEC 27001:2022 Annex A.8.13 — Immutable Backup & DR',
        examiner1bExplanation:
          'Likelihood 4 (Likely): any single ransomware infection encrypts \\\\BKPSRV01\\\\NightlyBackups immediately over SMB. Impact 5 (Severe): unrecoverable patient diagnostics destroy Availability and breach the 4-hour NHS RTO (£35k/day penalty).',
        recommendedControlIds: ['mr-ctrl-321-immutable'],
        justifications: [
          {
            id: 'j-mr-bkp-1',
            band: 1,
            text: 'Hide the backup folder from Finance staff and copy files to a USB hard drive once a week.',
            examinerNote:
              'Band 1 (Basic): Obscurity + manual USB fails 1-hour RPO/4-hour RTO and still lacks immutable ransomware protection.',
          },
          {
            id: 'j-mr-bkp-2',
            band: 2,
            text: 'Remove Authenticated Users permissions from the backup share, deploy 3-2-1 backups with cloud Object Lock immutability, and run quarterly restore drills.',
            examinerNote:
              'Band 2 (Merit): Strong technical & administrative fix, though it misses ISO 27001 A.8.13 / Policy s.5.4 and the 4-hour RTO / £35k/day SLA linkage.',
          },
          {
            id: 'j-mr-bkp-3',
            band: 3,
            text: 'Implementing a hardened 3-2-1-1-0 architecture — non-domain backup credentials, air-gapped cloud WORM Object Lock immutability, and scheduled quarterly RTO/RPO restore drills — ensures ransomware-proof Availability within our 4-hour NHS RTO (£35k/day SLA), resolving Policy s.5.4 and meeting ISO 27001 A.8.13 & NCSC Backup Guidance for £6,200.',
            examinerNote:
              'Band 3 (Distinction): Pairs non-domain isolation + WORM Object Lock + quarterly drills, proves 4-hour RTO / £35k/day SLA protection, and cites ISO 27001 A.8.13 & £6,200 value.',
          },
        ],
      },
    },
    {
      id: 'mr-comms-phys',
      name: 'HQ Comms Room & Reception',
      assetRole: 'Physical Server & Lab Entry',
      ipOrZone: 'HQ Corridor B · Physical',
      kind: 'physical',
      x: 72,
      y: 89,
      connectedTo: ['mr-lab-ot'],
      evidence: {
        title: 'Site Physical Security Walkthrough',
        source: 'facilities-inspection-manchester-hq.memo',
        format: 'memo',
        content: `LOCATION: Manchester HQ Corridor B Comms Room (houses Core Switches & AD Hardware)
DOOR ACCESS: Electronic maglock latch FAULTY (door opens with light push; no door-ajar alarm)
VISITOR / CONTRACTOR CONTROL: Shared anonymous card "TEMP-CONTRACTOR-04" loaned freely;
  paper clipboard has illegible initials and zero exit timestamps
RACK & CCTV STATUS: Patch rack doors unlocked; corridor CCTV camera offline for 3 weeks`,
      },
      vulnerability: {
        id: 'v-mr-phys',
        shortTitle: 'Faulty Comms Maglock & Shared Access Cards',
        vulnerabilityType: 'Broken Physical Access Control & Shared Contractor Card',
        ciaPillar: 'Availability',
        threatVector: 'Tailgating & Unauthorised Physical Hardware Tampering',
        examiner1aExplanation:
          'Directly violates InfoSec Policy s.6.1: faulty maglock permits push-in entry, shared anonymous contractor cards destroy non-repudiation, racks are unlocked, and corridor CCTV is offline.',
        likelihood: 4,
        impact: 4,
        complianceDriver: 'NHS DSPT Physical Security & ISO 27001 Annex A.7',
        examiner1bExplanation:
          'Likelihood 4 (Likely): broken maglock and freely loaned contractor cards are already exploited daily in a busy 120-person building. Impact 4 (Major): rogue USB/hardware implant or power sabotage disrupts clinical Availability and bypasses logical controls.',
        recommendedControlIds: ['mr-ctrl-phys-did'],
        justifications: [
          {
            id: 'j-mr-phy-1',
            band: 1,
            text: 'Fix the door lock and tell reception staff to watch contractors more closely.',
            examinerNote:
              'Band 1 (Basic): Misses individual audit-logged credentials, rack locks, CCTV repair, and Policy s.6.1 / ISO 27001 A.7 compliance.',
          },
          {
            id: 'j-mr-phy-2',
            band: 2,
            text: 'Repair the maglock with a door-ajar alarm, lock server racks, restore CCTV, and replace shared contractor cards with individual signed badges and escort policy.',
            examinerNote:
              'Band 2 (Merit): Good Physical + Administrative Defence in Depth, but omits non-repudiation, NHS DSPT / ISO 27001 A.7, and budget justification.',
          },
          {
            id: 'j-mr-phy-3',
            band: 3,
            text: 'Restoring Physical & Administrative Defence in Depth — repairing the fail-secure maglock with door-ajar alarm, locking racks, repairing CCTV, retiring shared cards for individual audit-logged visitor badges, and enforcing escorted access — protects core Availability and non-repudiation under Policy s.6.1, NHS DSPT & ISO 27001 A.7 for £4,900.',
            examinerNote:
              'Band 3 (Distinction): Combines preventative + detective physical controls with administrative escort governance, cites non-repudiation, NHS DSPT, ISO 27001 A.7, and £4,900 proportionality.',
          },
        ],
      },
    },
  ],
  // 7 Optimal Proportionate Controls sum to £38,300 (fits cleanly inside £42,000 with £3,700 contingency!)
  // Plus 3 realistic overkill / weak traps
  controlCatalog: [
    {
      id: 'mr-ctrl-vpn-patch-mfa',
      name: 'VPN Firmware Patch + Offline TOTP/FIDO2 MFA',
      category: 'Technical',
      controlFunction: 'Preventative',
      cost: 4400,
      frameworkRef: 'NCSC Cyber Essentials Plus',
      summary:
        'Emergency-patch CVE-2025-21904, retire the Exec-Clinicians MFA bypass, and issue offline TOTP/FIDO2 keys so train signal dropouts never block clinicians.',
      mitigatesNodeIds: ['mr-edge-vpn'],
      riskReduction: 19,
    },
    {
      id: 'mr-ctrl-ad-tiering',
      name: 'AD Tier-0 RBAC, Kerberos Fix & JML Governance',
      category: 'Administrative',
      controlFunction: 'Preventative',
      cost: 4800,
      frameworkRef: 'ISO 27001 A.5.15 · NCSC IAM',
      summary:
        'Enforce dedicated Tier-0 admin accounts, revoke leaver access & unconstrained Kerberos delegation, ban breached passwords, and formalise Joiners-Movers-Leavers offboarding.',
      mitigatesNodeIds: ['mr-ad-forest'],
      riskReduction: 15,
    },
    {
      id: 'mr-ctrl-appsec-waf',
      name: 'API AuthZ/SQLi Refactor + Managed WAF & Rate Limit',
      category: 'Technical',
      controlFunction: 'Preventative',
      cost: 7200,
      frameworkRef: 'OWASP A01/A03 · UK GDPR Art. 32',
      summary:
        'Implement server-side patientId ownership validation (IDOR fix) and parameterised SQL queries, backed by a managed WAF and API rate limiting.',
      mitigatesNodeIds: ['mr-ehr-app'],
      riskReduction: 19,
    },
    {
      id: 'mr-ctrl-vlan-ot',
      name: '802.1Q Clinical OT / Corporate / Guest VLAN Isolation',
      category: 'Technical',
      controlFunction: 'Preventative',
      cost: 5200,
      frameworkRef: 'NHS DSPT Assertion 9 · NCSC',
      summary:
        'Segment Pathology Analysers, Finance/Corporate, and Guest Wi-Fi onto isolated VLANs with deny-by-default L3 firewall ACLs protecting vendor-locked lab hardware.',
      mitigatesNodeIds: ['mr-lab-ot'],
      riskReduction: 15,
    },
    {
      id: 'mr-ctrl-mdm-bitlocker',
      name: 'Intune MDM: BitLocker, Standard Users & USB Block',
      category: 'Technical',
      controlFunction: 'Preventative',
      cost: 5600,
      frameworkRef: 'NCSC Cyber Essentials · UK GDPR',
      summary:
        'Enrol all 34 hybrid laptops in Intune MDM to enforce TPM BitLocker AES-256 encryption, strip local Admin rights, block USB exports, and automate monthly OS patching.',
      mitigatesNodeIds: ['mr-remote-fleet'],
      riskReduction: 12,
    },
    {
      id: 'mr-ctrl-321-immutable',
      name: '3-2-1-1-0 Immutable WORM Backups & Quarterly DR Drills',
      category: 'Technical',
      controlFunction: 'Corrective',
      cost: 6200,
      frameworkRef: 'ISO 27001 A.8.13 · NCSC Backup',
      summary:
        'Isolate backups from domain SMB permissions, replicate to cloud Object Lock (WORM) storage, and run documented quarterly restore drills verifying the 4-hour NHS RTO.',
      mitigatesNodeIds: ['mr-backup-vault'],
      riskReduction: 16,
    },
    {
      id: 'mr-ctrl-phys-did',
      name: 'Maglock Repair, Individual RFID, Rack Locks & CCTV',
      category: 'Physical',
      controlFunction: 'Preventative',
      cost: 4900,
      frameworkRef: 'ISO 27001 A.7 · NHS DSPT',
      summary:
        'Repair comms room maglock + door-ajar alarm, restore corridor CCTV, lock server racks, retire shared contractor cards, and enforce individual audit-logged visitor badges + escorts.',
      mitigatesNodeIds: ['mr-comms-phys'],
      riskReduction: 12,
    },
    // Realistic Overkill / Inadequate Budget Traps
    {
      id: 'mr-trap-replace-lab',
      name: 'Replace All 14 Pathology Blood Analysers (Overkill)',
      category: 'Technical',
      controlFunction: 'Preventative',
      cost: 29500,
      frameworkRef: 'Full Hardware Refresh',
      summary:
        'Replace every vendor-locked blood analyser in Manchester Lab instead of isolating them on a dedicated OT VLAN.',
      mitigatesNodeIds: ['mr-lab-ot'],
      riskReduction: 6,
      isOverkillTrap: true,
      trapReason:
        'Overkill Trap: £29,500 consumes 70% of the entire £42k budget and still leaves Guest Wi-Fi on a flat LAN; 802.1Q VLAN isolation solves this for £5,200.',
    },
    {
      id: 'mr-trap-247-guards',
      name: '24/7 Manned Security Guard Contract (Overkill)',
      category: 'Physical',
      controlFunction: 'Deterrent',
      cost: 24000,
      frameworkRef: 'Manned Guarding',
      summary:
        'Hire full-time contracted guards outside Corridor B instead of fixing the maglock, CCTV, and individual badge controls.',
      mitigatesNodeIds: ['mr-comms-phys'],
      riskReduction: 5,
      isOverkillTrap: true,
      trapReason:
        'Overkill Trap: £24,000 manned guarding blows the SME budget without fixing the faulty maglock, unlocked racks, or shared cards.',
    },
    {
      id: 'mr-trap-policy-pdf',
      name: 'Email Updated InfoSec Policy PDF Only (Weak)',
      category: 'Administrative',
      controlFunction: 'Deterrent',
      cost: 900,
      frameworkRef: 'Paper Policy Only',
      summary:
        'Circulate Policy v1.3 reminding staff to encrypt laptops and lock doors without deploying technical or physical enforcement.',
      mitigatesNodeIds: ['mr-remote-fleet', 'mr-comms-phys'],
      riskReduction: 2,
      isOverkillTrap: true,
      trapReason:
        'Inadequate Control: Policy v1.2 ALREADY mandated encryption and MFA — without technical/physical enforcement, paper reminders fail audit.',
    },
  ],
};

export const EXAM_SCALE_SLEUTH_SPECS: Record<string, NodeSleuthSpec> = {
  'mr-edge-vpn': {
    scanActionLabel: 'Inspect VPN Firmware & Auth Profiles',
    scanCommand: 'vpn-cli status --auth-profiles && cve-check',
    smokingGunLines: [1, 4, 5],
    evidenceHint: 'Cross-check against InfoSec Policy s.3.1 & the Helpdesk email: look for unpatched CVEs and MFA bypass.',
  },
  'mr-fw-core': {
    scanActionLabel: 'Audit HQ HA Firewall Baseline',
    scanCommand: 'fw-ha-cli audit --rules --firmware',
    smokingGunLines: [],
    evidenceHint: 'Check firmware currency, Default-Deny rules, hardware MFA on management, and TLS SIEM logging.',
  },
  'mr-mail-gw': {
    scanActionLabel: 'Query M365 DNS Auth & Defender',
    scanCommand: 'dig TXT meridiandiag.co.uk && m365-mail-posture',
    smokingGunLines: [],
    evidenceHint: 'Check SPF (-all), 2048-bit DKIM, DMARC p=reject, and active Defender Safe Links.',
  },
  'mr-ad-forest': {
    scanActionLabel: 'Dump AD Privileged Groups & Kerberos',
    scanCommand: 'Get-ADGroupMember "Domain Admins" && kerberos-audit.ps1',
    smokingGunLines: [1, 2, 3, 4],
    evidenceHint: 'Look for bloated Domain Admins (ex-contractors), weak passwords, and Unconstrained Kerberos Delegation.',
  },
  'mr-ehr-app': {
    scanActionLabel: 'Pull OWASP Portal API Scan',
    scanCommand: 'zap-scan --target portal.meridiandiag.co.uk/api/reports',
    smokingGunLines: [0, 1, 2, 3, 4],
    evidenceHint: 'Look for Broken Object-Level Authorization (IDOR) and raw SQL injection returning patient records.',
  },
  'mr-lab-ot': {
    scanActionLabel: 'Inspect Pathology Switch VLAN & ACLs',
    scanCommand: 'show vlan brief && show ip access-lists',
    smokingGunLines: [0, 2, 4],
    evidenceHint: 'Cross-check the Lab Supervisor email: verify whether Guest Wi-Fi shares VLAN 10 with blood analysers.',
  },
  'mr-remote-fleet': {
    scanActionLabel: 'Pull Intune Hybrid Fleet Report',
    scanCommand: 'intune-cli compliance-report --fleet hybrid-laptops',
    smokingGunLines: [1, 2, 3, 4],
    evidenceHint: 'Cross-check InfoSec Policy s.4.2: look for missing BitLocker encryption, local Admin rights, and USB exports.',
  },
  'mr-siem-soc': {
    scanActionLabel: 'Verify Central SIEM & Alerting Health',
    scanCommand: 'siem-cli health --retention --alert-rules',
    smokingGunLines: [],
    evidenceHint: 'Check WORM retention duration, NTP sync, 24/7 alerting, and recent alert drill results.',
  },
  'mr-backup-vault': {
    scanActionLabel: 'Audit Backup Share ACLs & DR Log',
    scanCommand: 'backup-audit --share \\\\BKPSRV01\\NightlyBackups',
    smokingGunLines: [1, 2, 3, 4],
    evidenceHint: 'Cross-check the Finance Controller email & Policy s.5.4: look for writable SMB shares and missed restore drills.',
  },
  'mr-comms-phys': {
    scanActionLabel: 'Review Manchester HQ Physical Walkthrough',
    scanCommand: 'open facilities-inspection-manchester-hq.memo',
    smokingGunLines: [1, 2, 3, 4],
    evidenceHint: 'Cross-check Policy s.6.1 & Lab email: look for the faulty maglock, shared contractor card, and offline CCTV.',
  },
};

export const EXAM_SCALE_BOARDROOM_PUSHBACK: BoardroomPushbackSpec = {
  scenarioId: 'meridian-healthcare',
  executiveName: 'Dr. Hannah Brooks',
  executiveRole: 'Chief Information Officer · Meridian Diagnostics Group',
  subject: 'Executive Pushback: Policy Updates vs Technical Enforcement',
  challengeMessage:
    '"Our Operations Director argues that since we already have InfoSec Policy v1.2 requiring MFA, BitLocker, and quarterly DR drills, we only need to send a £900 Policy v1.3 reminder memo and let the senior clinicians keep their VPN MFA bypass until after the audit. Why should the Board approve £38k+ in technical, physical, and DR controls?"',
  promptQuestion:
    'Defend enforceable Defence in Depth over paper-only policies before the NHS DSPT & ISO 27001 audit.',
  modelRebuttal:
    'InfoSec Policy v1.2 already required MFA, BitLocker, and quarterly DR drills, yet our audit proved all three failed in practice (VPN MFA bypass, 23 unencrypted laptops, writable SMB backups). NHS DSPT and ISO 27001 auditors test technical evidence, not paper memos. Deploying offline TOTP/FIDO2 MFA, Intune BitLocker, and 3-2-1 immutable backups within our £42k ceiling protects Confidentiality and our 4-hour NHS RTO (£35k/day SLA) while preventing ICO Art. 9 fines.',
  options: [
    {
      id: 'bp-mr-1',
      band: 1,
      text: 'Nobody reads email policy memos, so we have to buy all the security upgrades now before hackers attack the hospital.',
      examinerNote:
        'Band 1 (Basic): Does not cite the specific Policy v1.2 contradictions, technical enforcement controls, NHS DSPT/ISO 27001 audit criteria, or £35k/day SLA cost proportionality.',
    },
    {
      id: 'bp-mr-2',
      band: 2,
      text: 'Policy v1.2 already failed because staff bypassed MFA and skipped BitLocker. We need Intune MDM, offline MFA keys, and immutable backups to pass the NHS DSPT and ISO 27001 audit.',
      examinerNote:
        'Band 2 (Merit): Accurately highlights the policy-vs-reality gap and names core technical controls, but omits CIA impact, UK GDPR Art. 9/32, and cost-vs-SLA proportionality.',
    },
    {
      id: 'bp-mr-3',
      band: 3,
      text: 'Paper reminders failed because Policy v1.2 already mandated MFA, encryption, and quarterly DR drills — yet live logs revealed the Exec MFA bypass, 23 unencrypted laptops, and writable SMB backups. NHS DSPT and ISO 27001 auditors verify enforceable controls, not PDFs. Replacing SMS with offline TOTP/FIDO2 MFA, enforcing Intune BitLocker, and deploying 3-2-1 WORM backups fits inside our £42k budget while protecting Confidentiality, our 4-hour NHS RTO (£35k/day penalty), and UK GDPR Art. 9/32 compliance.',
      examinerNote:
        'Band 3 (Distinction): Directly exposes the Policy v1.2 vs. reality contradiction, solves clinician MFA friction with offline TOTP/FIDO2, links NHS DSPT/ISO 27001/UK GDPR Art. 9 & 32, and anchors spend against the £35k/day SLA penalty.',
    },
  ],
  writtenKeywords: {
    rootCause: [
      'policy',
      'v1.2',
      'enforce',
      'paper',
      'bypass',
      'fido',
      'totp',
      'offline',
      'bitlocker',
      'intune',
      'mdm',
      'immutable',
      'worm',
      '3-2-1',
      'technical',
    ],
    riskOrLaw: [
      'nhs',
      'dspt',
      'iso',
      '27001',
      'gdpr',
      'ico',
      'audit',
      'confidentiality',
      'availability',
      'rto',
      'sla',
      'art',
      'patient',
    ],
    costValue: [
      '42,000',
      '42k',
      '35,000',
      '35k',
      '900',
      'budget',
      'proportionate',
      'fine',
      'penalty',
      'cost',
      'downtime',
      'value',
    ],
  },
};
