import { Scenario } from './types';
import { EXAM_SCALE_SCENARIO } from './examScaleScenario';

export const SCENARIOS: Scenario[] = [
  {
    id: 'pennine-medtech',
    title: 'Pennine MedTech Clinics',
    companyName: 'Pennine MedTech Ltd',
    sector: 'Private Healthcare & Diagnostics',
    location: 'Sheffield, South Yorkshire',
    staffCount: 65,
    budgetGbp: 18000,
    timeLimitSeconds: 900,
    difficulty: 'Standard',
    imagePath: '/src/assets/images/scenario_medtech_1796656916930.jpg',
    regulatoryContext: ['UK GDPR (Art. 9 & 32)', 'Data Protection Act 2018', 'NHS DSPT', 'NCSC Cyber Essentials'],
    briefSummary:
      'Pennine MedTech operates three outpatient diagnostic clinics holding 24,000 patient records. Following rapid post-merger hybrid working, the Managing Director has commissioned an urgent security audit ahead of NHS DSPT renewal.',
    clientObjective:
      'Audit all 6 core assets, evaluate inherent risks on the 5×5 matrix, and recommend proportionate controls within the £18,000 Q2 security budget.',
    vulnerabilityTypeOptions: [
      'Exposed Remote Service & Missing MFA',
      'Unencrypted Mobile Endpoints',
      'Weak Password Policy & Shared Admin Accounts',
      'Weak Physical Access Control (Tailgating)',
      'Unpatched Legacy Operating System',
      'Missing Email Filtering (SPF/DMARC)',
    ],
    threatVectorOptions: [
      'Credential Stuffing / Brute-Force Intrusion',
      'Physical Device Theft & Data Exposure',
      'Privilege Escalation & Insider Misuse',
      'Unauthorised Physical Server Room Entry',
      'Ransomware Lateral Movement',
      'Phishing & Business Email Compromise',
    ],
    complianceDriverOptions: [
      'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
      'NCSC Cyber Essentials — User Access & Secure Config',
      'NHS DSPT Physical Security & Asset Safeguards',
      'Computer Misuse Act 1990 s.1/s.3 — Service Disruption',
      'PCI-DSS v4.0 Cardholder Environment Compliance',
    ],
    nodes: [
      {
        id: 'pm-edge-fw',
        name: 'Edge Firewall & RDP Gateway',
        assetRole: 'Perimeter Router / Remote Access',
        ipOrZone: '203.0.113.14 · DMZ',
        kind: 'firewall',
        x: 18,
        y: 26,
        connectedTo: ['pm-ad-dc', 'pm-clin-laptops'],
        evidence: {
          title: 'Perimeter Port Scan & Auth Audit',
          source: 'nmap -sV 203.0.113.14 && auth-policy.conf',
          format: 'terminal',
          content: `PORT     STATE SERVICE       VERSION
443/tcp  open  https         TLS 1.3 (valid cert)
3389/tcp open  ms-wbt-server Remote Desktop (WAN-EXPOSED)

[AUTH AUDIT — 24h WINDOW]
Event 4625 (Failed RDP Logon): 1,842 attempts from 14 external IPs
MFA Enforcement on Remote Access: DISABLED
Account Lockout Threshold: 0 (Never locks)`,
        },
        vulnerability: {
          id: 'v-pm-rdp',
          shortTitle: 'WAN-Exposed RDP Without MFA',
          vulnerabilityType: 'Exposed Remote Service & Missing MFA',
          ciaPillar: 'Confidentiality',
          threatVector: 'Credential Stuffing / Brute-Force Intrusion',
          examiner1aExplanation:
            'Port 3389 (RDP) is directly exposed to the internet with MFA disabled and zero account lockout, while already receiving 1,842 failed login attempts in 24 hours.',
          likelihood: 5,
          impact: 5,
          complianceDriver: 'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
          examiner1bExplanation:
            'Likelihood is 5 (Almost Certain) because active brute-force probes are already underway against internet-facing RDP without MFA. Impact is 5 (Severe) because perimeter compromise exposes 24,000 Special Category patient records under UK GDPR Art. 9.',
          recommendedControlIds: ['pm-ctrl-vpn-mfa'],
          justifications: [
            {
              id: 'j-pm-rdp-1',
              band: 1,
              text: 'We should block port 3389 and buy better security software so hackers cannot log in to the clinic computers.',
              examinerNote:
                'Band 1 (Basic): Vague phrasing ("better security software") without naming MFA, VPN encapsulation, or linking to UK GDPR / Cyber Essentials.',
            },
            {
              id: 'j-pm-rdp-2',
              band: 2,
              text: 'Disable public RDP and enable a VPN with MFA to reduce brute-force attacks and improve remote login security for clinicians.',
              examinerNote:
                'Band 2 (Merit): Technically accurate control, but misses explicit CIA impact, NCSC Cyber Essentials alignment, and UK GDPR regulatory justification.',
            },
            {
              id: 'j-pm-rdp-3',
              band: 3,
              text: 'Removing WAN-exposed RDP (port 3389) and enforcing IPSec/TLS VPN with phishing-resistant MFA satisfies NCSC Cyber Essentials Access Control, eliminates active brute-force risk to patient confidentiality, and demonstrates UK GDPR Art. 32 technical safeguards at £4,200.',
              examinerNote:
                'Band 3 (Distinction): Links specific technical control to threat elimination, CIA Confidentiality, NCSC Cyber Essentials, UK GDPR Art. 32, and cost proportionality.',
            },
          ],
        },
      },
      {
        id: 'pm-ad-dc',
        name: 'Active Directory & Policy Server',
        assetRole: 'Identity & Domain Controller',
        ipOrZone: '10.10.1.10 · Core VLAN',
        kind: 'server',
        x: 50,
        y: 26,
        connectedTo: ['pm-ehr-db', 'pm-backup-nas', 'pm-server-room'],
        evidence: {
          title: 'Domain Password Policy & Privilege Audit',
          source: 'net accounts /domain && gpresult /scope:computer',
          format: 'config',
          content: `Minimum password length:             6 characters
Password complexity required:        No
Maximum password age:                Unlimited
Domain Admins group members:         19 users (incl. 11 Receptionists)
Shared Account Detected:             "ClinicAdmin" used by 8 staff
Audit Log Attribution:               FAIL (cannot identify individual user)`,
        },
        vulnerability: {
          id: 'v-pm-ad',
          shortTitle: 'Excessive Admin Rights & Shared Logins',
          vulnerabilityType: 'Weak Password Policy & Shared Admin Accounts',
          ciaPillar: 'Integrity',
          threatVector: 'Privilege Escalation & Insider Misuse',
          examiner1aExplanation:
            '11 reception staff hold Domain Admin rights, passwords allow 6 simple characters, and 8 staff share "ClinicAdmin" — breaking Least Privilege, accountability, and non-repudiation.',
          likelihood: 4,
          impact: 5,
          complianceDriver: 'NCSC Cyber Essentials — User Access & Secure Config',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) because 19 Domain Admins and 6-character passwords make accidental or malicious privilege abuse highly probable. Impact is 5 (Severe) because Domain Admin compromise enables total alteration of patient data and domain takeover.',
          recommendedControlIds: ['pm-ctrl-rbac-gpo'],
          justifications: [
            {
              id: 'j-pm-ad-3',
              band: 3,
              text: 'Enforcing Role-Based Access Control (RBAC), removing receptionists from Domain Admins, retiring the shared ClinicAdmin login, and applying NCSC-aligned GPO password/lockout rules enforces Least Privilege and audit non-repudiation for NHS DSPT at £2,400.',
              examinerNote:
                'Band 3 (Distinction): Directly resolves every evidence finding (RBAC, shared account removal, GPO policy), cites Least Privilege & non-repudiation, and aligns with NHS DSPT.',
            },
            {
              id: 'j-pm-ad-1',
              band: 1,
              text: 'Tell staff to use longer passwords and stop sharing logins because it is bad practice for a medical business.',
              examinerNote:
                'Band 1 (Basic): Purely advisory with no technical enforcement (GPO/RBAC) and no reference to Least Privilege or auditability.',
            },
            {
              id: 'j-pm-ad-2',
              band: 2,
              text: 'Create separate user accounts for each employee and enforce 12-character passwords via Group Policy so admin actions can be tracked.',
              examinerNote:
                'Band 2 (Merit): Good practical steps, but omits Principle of Least Privilege, revoking excess Domain Admin roles, and framework alignment.',
            },
          ],
        },
      },
      {
        id: 'pm-clin-laptops',
        name: 'Hybrid Clinician Laptops (×28)',
        assetRole: 'Mobile Clinical Endpoints',
        ipOrZone: '10.10.20.0/24 · Hybrid Fleet',
        kind: 'workstation',
        x: 18,
        y: 72,
        connectedTo: ['pm-ad-dc'],
        evidence: {
          title: 'MDM Endpoint Inventory Extract',
          source: 'intune-audit-2026-04.csv',
          format: 'audit_log',
          content: `Fleet Size: 28 Windows 11 Pro Laptops (taken home & to patient visits)
OS Patch Status: Current (Auto-update active)
EDR / Anti-Malware: Windows Defender active & updated
BitLocker Full-Disk Encryption: OFF on 26 / 28 devices
Local Export Cache: C:\\ClinicExports\\ contains unencrypted PDF scan reports
Incident Note: 1 laptop left on Sheffield commuter train last quarter`,
        },
        vulnerability: {
          id: 'v-pm-laptops',
          shortTitle: 'Unencrypted Hybrid Laptops with Patient PDFs',
          vulnerabilityType: 'Unencrypted Mobile Endpoints',
          ciaPillar: 'Confidentiality',
          threatVector: 'Physical Device Theft & Data Exposure',
          examiner1aExplanation:
            '26 of 28 mobile laptops lack BitLocker full-disk encryption while storing local patient scan PDFs, and a device was already lost on public transport.',
          likelihood: 4,
          impact: 4,
          complianceDriver: 'UK GDPR Art. 9 & 32 / ICO 72-Hour Breach Notification',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) given hybrid travel and a prior lost laptop incident. Impact is 4 (Major) because an unencrypted stolen drive yields immediate readable Special Category health data, triggering mandatory ICO reporting.',
          recommendedControlIds: ['pm-ctrl-bitlocker-mdm'],
          justifications: [
            {
              id: 'j-pm-lap-2',
              band: 2,
              text: 'Enable BitLocker encryption on all 28 laptops and configure MDM remote wipe so lost devices cannot be read by strangers.',
              examinerNote:
                'Band 2 (Merit): Solid technical remediation, but lacks explicit data-at-rest Confidentiality framing and UK GDPR Art. 32/34 breach-notification context.',
            },
            {
              id: 'j-pm-lap-3',
              band: 3,
              text: 'Deploying TPM-backed BitLocker full-disk encryption with centralised MDM remote-wipe and blocking local PDF caching protects Special Category data at rest (Confidentiality) and mitigates ICO reporting risk under UK GDPR Art. 32 & 34 for £3,100.',
              examinerNote:
                'Band 3 (Distinction): Combines technical encryption + remote wipe + administrative data-minimisation with exact UK GDPR Art. 32/34 legal rationale.',
            },
            {
              id: 'j-pm-lap-1',
              band: 1,
              text: 'Ask clinicians to be more careful on trains and put passwords on their PDF files.',
              examinerNote:
                'Band 1 (Basic): Relies solely on user caution without technical disk encryption or centralised management.',
            },
          ],
        },
      },
      {
        id: 'pm-ehr-db',
        name: 'Patient Records SQL Server',
        assetRole: 'Core Clinical Database',
        ipOrZone: '10.10.2.15 · Segmented DB VLAN',
        kind: 'database',
        x: 82,
        y: 26,
        connectedTo: ['pm-backup-nas'],
        evidence: {
          title: 'Database Hardening & Compliance Check',
          source: 'sql-security-baseline.log',
          format: 'audit_log',
          content: `OS & Engine: Windows Server 2022 · SQL Server 2022 CU18 (Patched 4 days ago)
Transparent Data Encryption (TDE): ENABLED (AES-256)
TLS In-Transit Encryption: Forced TLS 1.3
Network Segmentation: Restricted to App Server IP only (no WAN route)
Service Account: Dedicated gMSA (Least Privilege, no interactive logon)
Audit Logging: Forwarding to read-only log collector`,
        },
        vulnerability: null,
        compliantExplanation:
          'This database server meets NCSC Cyber Essentials and UK GDPR Art. 32: patched within 14 days, AES-256 TDE at rest, TLS 1.3 in transit, strict VLAN segmentation, and least-privilege service account. No remediation needed!',
      },
      {
        id: 'pm-server-room',
        name: 'Clinic HQ Comms Room',
        assetRole: 'Physical Rack & Core Switching',
        ipOrZone: 'Ground Floor · Corridor B',
        kind: 'physical',
        x: 50,
        y: 72,
        connectedTo: ['pm-ehr-db'],
        evidence: {
          title: 'Site Walkthrough & Physical Security Memo',
          source: 'Facilities Security Walk — 04/05/2026',
          format: 'memo',
          content: `Location: Ground floor adjacent to public patient waiting corridor.
Door Lock: Broken keypad latch; door propped open with wooden wedge for airflow.
Visitor Log: No sign-in sheet for third-party maintenance contractors.
CCTV Coverage: None covering Corridor B or comms cabinet.
Server Rack: Unlocked front glass cabinet exposing patch panels & console ports.`,
        },
        vulnerability: {
          id: 'v-pm-phys',
          shortTitle: 'Propped-Open Server Room & Unlocked Rack',
          vulnerabilityType: 'Weak Physical Access Control (Tailgating)',
          ciaPillar: 'Availability',
          threatVector: 'Unauthorised Physical Server Room Entry',
          examiner1aExplanation:
            'The server room next to a public waiting area is propped open with a broken keypad, unlocked rack doors, no CCTV, and no contractor log — allowing sabotage, rogue USB insertion, or hardware theft.',
          likelihood: 3,
          impact: 4,
          complianceDriver: 'NHS DSPT Physical Security & Asset Safeguards',
          examiner1bExplanation:
            'Likelihood is 3 (Possible) because visitors and contractors walk directly past the propped door daily. Impact is 4 (Major) because direct console/hardware tampering or power unplugging halts clinic availability and exposes core infrastructure.',
          recommendedControlIds: ['pm-ctrl-physical-ac'],
          justifications: [
            {
              id: 'j-pm-phy-1',
              band: 1,
              text: 'Remove the door wedge and put a "Staff Only" sign on the server room door.',
              examinerNote:
                'Band 1 (Basic): A sign alone is a weak deterrent that does not fix the broken lock, cooling issue, or audit trail.',
            },
            {
              id: 'j-pm-phy-3',
              band: 3,
              text: 'Installing RFID smartcard access with auto-closer, dedicated AC ventilation, locked rack cabinets, CCTV, and a mandatory contractor log delivers physical Defence in Depth (Preventative + Detective), protecting Availability and meeting NHS DSPT & ISO 27001 A.7 for £4,800.',
              examinerNote:
                'Band 3 (Distinction): Fixes the root cause of propping the door (ventilation!), layers preventative & detective physical controls, and cites NHS DSPT / ISO 27001.',
            },
            {
              id: 'j-pm-phy-2',
              band: 2,
              text: 'Repair the keypad lock, lock the server cabinet, and add a CCTV camera in Corridor B so unauthorised visitors cannot enter.',
              examinerNote:
                'Band 2 (Merit): Good preventative and detective controls, though it misses fixing the cooling/airflow cause and lacks administrative visitor logging & standard alignment.',
            },
          ],
        },
      },
      {
        id: 'pm-backup-nas',
        name: 'Immutable Backup Appliance',
        assetRole: '3-2-1 Disaster Recovery Vault',
        ipOrZone: '10.10.99.5 · Isolated Backup VLAN',
        kind: 'server',
        x: 82,
        y: 72,
        connectedTo: [],
        evidence: {
          title: 'Backup & DR Verification Report',
          source: 'dr-test-report-q1.txt',
          format: 'audit_log',
          content: `Strategy: 3-2-1-1-0 (Local WORM snapshot + Encrypted UK Offsite Cloud)
Immutability Lock: Active (30-day Object Lock prevents ransomware deletion)
Authentication: Separate non-domain credentials + Hardware MFA
Last Full Restore Drill: Passed 12 days ago (RTO: 1h 45m, RPO: 15m)`,
        },
        vulnerability: null,
        compliantExplanation:
          'This backup appliance follows NCSC 3-2-1 immutable backup guidance with separate non-domain MFA credentials and verified restore testing. Marking it compliant avoids wasting client budget!',
      },
    ],
    controlCatalog: [
      {
        id: 'pm-ctrl-vpn-mfa',
        name: 'Close WAN RDP + Deploy TLS VPN with Hardware/App MFA',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 4200,
        frameworkRef: 'NCSC Cyber Essentials · Access Control',
        summary: 'Blocks public port 3389 at the firewall, enforces encrypted VPN tunnelling with phishing-resistant MFA and account lockout.',
        mitigatesNodeIds: ['pm-edge-fw'],
        riskReduction: 18,
      },
      {
        id: 'pm-ctrl-rbac-gpo',
        name: 'RBAC Privilege Audit + Hardened AD Group Policy',
        category: 'Administrative',
        controlFunction: 'Preventative',
        cost: 2400,
        frameworkRef: 'ISO/IEC 27001 A.5.15 · Least Privilege',
        summary: 'Removes excess Domain Admins, eliminates shared "ClinicAdmin" account, enforces unique logins and NCSC passphrase GPO.',
        mitigatesNodeIds: ['pm-ad-dc'],
        riskReduction: 15,
      },
      {
        id: 'pm-ctrl-bitlocker-mdm',
        name: 'BitLocker FDE + Intune MDM Remote Wipe & Cache Block',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 3100,
        frameworkRef: 'UK GDPR Art. 32 · Data at Rest',
        summary: 'Enforces AES-256 BitLocker across all 28 clinician laptops, escrows recovery keys, disables local PDF caching, and enables remote wipe.',
        mitigatesNodeIds: ['pm-clin-laptops'],
        riskReduction: 12,
      },
      {
        id: 'pm-ctrl-physical-ac',
        name: 'RFID Door Control, Cooling Unit, Rack Locks & Visitor Log',
        category: 'Physical',
        controlFunction: 'Preventative',
        cost: 4800,
        frameworkRef: 'NHS DSPT · ISO/IEC 27001 A.7',
        summary: 'Fixes ventilation so door stays shut, adds badge entry with audit trail, locks server racks, installs Corridor B CCTV, and enforces contractor sign-in.',
        mitigatesNodeIds: ['pm-server-room'],
        riskReduction: 9,
      },
      {
        id: 'pm-ctrl-siem-trap',
        name: 'Enterprise 24/7 Managed SOC & Bespoke AI SIEM Suite',
        category: 'Technical',
        controlFunction: 'Detective',
        cost: 15500,
        frameworkRef: 'Outsourced 24/7 Threat Monitoring',
        summary: 'Full outsourced SOC monitoring with live alert dashboards and quarterly executive threat briefings.',
        mitigatesNodeIds: ['pm-edge-fw'],
        riskReduction: 6,
        isOverkillTrap: true,
        trapReason:
          'Disproportionate spend! Spending £15,500 on a detective SOC leaves no budget to close RDP, encrypt laptops, or secure the server room.',
      },
      {
        id: 'pm-ctrl-signage-weak',
        name: 'Staff Email Reminder & "Authorised Personnel Only" Signage',
        category: 'Administrative',
        controlFunction: 'Deterrent',
        cost: 350,
        frameworkRef: 'Workplace Signage & Memo',
        summary: 'Distributes a clinic-wide security reminder memo and installs restricted-access notices on comms room doors.',
        mitigatesNodeIds: [],
        riskReduction: 2,
      },
    ],
  },
  {
    id: 'severn-logistics',
    title: 'Severn Logistics & Freight',
    companyName: 'Severn Logistics Group',
    sector: 'Regional Haulage & Automated Warehousing',
    location: 'Avonmouth, Bristol',
    staffCount: 110,
    budgetGbp: 22000,
    timeLimitSeconds: 900,
    difficulty: 'Intermediate',
    imagePath: '/src/assets/images/scenario_logistics_1796656918245.jpg',
    regulatoryContext: ['UK GDPR (Staff & Client Data)', 'Computer Misuse Act 1990', 'NCSC 10 Steps', 'ISO 22301 Business Continuity'],
    briefSummary:
      'Severn Logistics dispatches 400 time-critical NHS & retail deliveries daily from its Bristol depot. Any 4-hour dispatch outage incurs £45,000 in SLA penalties. The Operations Director needs a pre-audit risk assessment and hardening roadmap.',
    clientObjective:
      'Identify operational & cyber vulnerabilities across IT/OT assets, calibrate business-continuity risks on the 5×5 matrix, and propose a resilient remediation plan within £22,000.',
    vulnerabilityTypeOptions: [
      'Unpatched End-of-Life Operating System & SMBv1',
      'Flat Network (No OT/IT Segmentation)',
      'Unprotected Backups Vulnerable to Ransomware',
      'Missing Email Auth (SPF/DKIM/DMARC) & Phishing Gap',
      'Exposed Remote Service & Missing MFA',
      'Unencrypted Mobile Endpoints',
    ],
    threatVectorOptions: [
      'Ransomware Worm / Lateral Network Spread',
      'Compromised Warehouse Scanner Pivoting to Finance',
      'Backup Encryption & Permanent Data Loss',
      'Invoice Fraud & Phishing Credential Harvest',
      'Physical Device Theft & Data Exposure',
      'DDoS Flood Against Public Website',
    ],
    complianceDriverOptions: [
      'Operational Availability & £45k/4h SLA Contract Breach',
      'NCSC Cyber Essentials — Patch Management & Supported OS',
      'ISO 22301 Business Continuity & Disaster Recovery Failure',
      'UK GDPR Art. 32 & Financial Fraud / Reputational Loss',
      'NHS DSPT Clinical Governance Compliance',
    ],
    nodes: [
      {
        id: 'sl-dispatch-srv',
        name: 'Legacy Dispatch Server',
        assetRole: 'Fleet Routing & Manifest Core',
        ipOrZone: '172.16.10.5 · Warehouse LAN',
        kind: 'server',
        x: 20,
        y: 28,
        connectedTo: ['sl-ot-scanners', 'sl-backup-drive', 'sl-edge-fw'],
        evidence: {
          title: 'Vulnerability Scanner Report (OpenVAS)',
          source: 'openvas-scan-dispatch01.txt',
          format: 'terminal',
          content: `Host: DISPATCH-SRV01 (172.16.10.5)
OS Detected: Windows Server 2012 R2 (End of Life — No Security Patches)
Active Protocol: SMBv1 ENABLED (Vulnerable to EternalBlue-class exploits)
Critical CVEs Unpatched: 14 (including Remote Code Execution CVSS 9.8)
Business Dependency: Halting this server stops all 400 daily lorry dispatches.`,
        },
        vulnerability: {
          id: 'v-sl-eol',
          shortTitle: 'End-of-Life Server 2012 R2 with SMBv1',
          vulnerabilityType: 'Unpatched End-of-Life Operating System & SMBv1',
          ciaPillar: 'Availability',
          threatVector: 'Ransomware Worm / Lateral Network Spread',
          examiner1aExplanation:
            'The mission-critical dispatch server runs unsupported Windows Server 2012 R2 with SMBv1 enabled and 14 critical unpatched RCE vulnerabilities — a prime ransomware worm target.',
          likelihood: 5,
          impact: 5,
          complianceDriver: 'NCSC Cyber Essentials — Patch Management & Supported OS',
          examiner1bExplanation:
            'Likelihood is 5 (Almost Certain) due to unsupported EOL software with SMBv1 and CVSS 9.8 RCE flaws. Impact is 5 (Severe) because halting dispatch triggers £45,000 per 4-hour SLA penalties.',
          recommendedControlIds: ['sl-ctrl-migrate-os'],
          justifications: [
            {
              id: 'j-sl-eol-2',
              band: 2,
              text: 'Upgrade the dispatch server to Windows Server 2022 and turn off SMBv1 so ransomware cannot exploit old vulnerabilities.',
              examinerNote:
                'Band 2 (Merit): Correct technical migration, but does not tie to Cyber Essentials supported-OS rules, ongoing patch cadence, or SLA Availability protection.',
            },
            {
              id: 'j-sl-eol-1',
              band: 1,
              text: 'Install free antivirus on the 2012 server so it stays safe without buying a new operating system.',
              examinerNote:
                'Band 1 (Basic): Antivirus cannot patch OS kernel flaws on an End-of-Life platform and fails NCSC Cyber Essentials.',
            },
            {
              id: 'j-sl-eol-3',
              band: 3,
              text: 'Migrating dispatch software to supported Windows Server 2022, disabling SMBv1, and enforcing automated 14-day patching meets NCSC Cyber Essentials Update Management and protects core fleet Availability against £45k/4h SLA downtime for £6,800.',
              examinerNote:
                'Band 3 (Distinction): Addresses EOL OS + SMBv1 + ongoing patch management, directly connects to NCSC Cyber Essentials and Severn’s exact SLA financial impact.',
            },
          ],
        },
      },
      {
        id: 'sl-ot-scanners',
        name: 'Warehouse OT Scanners & Bays',
        assetRole: 'Handheld Scanners & Bay Controllers',
        ipOrZone: '172.16.10.0/24 · Same Flat Subnet',
        kind: 'ot_device',
        x: 52,
        y: 26,
        connectedTo: ['sl-finance-mail'],
        evidence: {
          title: 'Switch Topology & VLAN Configuration',
          source: 'show vlan brief && show ip route',
          format: 'config',
          content: `VLAN 1 (Default): ALL 140 Devices (Warehouse Wi-Fi Scanners, Bay PLCs,
                 Finance PCs, HR Payroll, and Guest Courier Tablets)
Inter-VLAN ACLs: NONE — Flat /24 network
Scanner Firmware: Android 9 embedded (cannot run modern EDR)
Finding: Any courier tablet can ping & reach Finance SMB shares directly.`,
        },
        vulnerability: {
          id: 'v-sl-flat',
          shortTitle: 'Flat Network Mixing OT, Guest & Finance',
          vulnerabilityType: 'Flat Network (No OT/IT Segmentation)',
          ciaPillar: 'Integrity',
          threatVector: 'Compromised Warehouse Scanner Pivoting to Finance',
          examiner1aExplanation:
            'Warehouse scanners, bay PLCs, guest courier tablets, and finance PCs share a single flat VLAN 1 with zero ACLs, letting any compromised handheld pivot straight to corporate finance.',
          likelihood: 4,
          impact: 4,
          complianceDriver: 'Operational Availability & £45k/4h SLA Contract Breach',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) because legacy Android scanners and third-party courier tablets connect directly to the same flat LAN as finance. Impact is 4 (Major) due to lateral movement across both operational bay control and financial systems.',
          recommendedControlIds: ['sl-ctrl-vlan-seg'],
          justifications: [
            {
              id: 'j-sl-flat-3',
              band: 3,
              text: 'Implementing IEEE 802.1Q VLAN segmentation (separating OT Scanners, Corporate Finance, and isolated Guest Wi-Fi) with deny-by-default inter-VLAN firewall ACLs enforces NCSC Network Architecture principles and contains lateral movement for £3,900.',
              examinerNote:
                'Band 3 (Distinction): Specifies concrete technical architecture (802.1Q VLANs + deny-by-default ACLs), isolates untrusted courier devices, and cites NCSC guidance.',
            },
            {
              id: 'j-sl-flat-2',
              band: 2,
              text: 'Split the network into separate VLANs for warehouse scanners and office computers and change the Wi-Fi password.',
              examinerNote:
                'Band 2 (Merit): Good segmentation concept, but omits inter-VLAN ACL filtering, guest isolation, and framework rationale.',
            },
            {
              id: 'j-sl-flat-1',
              band: 1,
              text: 'Tell visiting lorry drivers not to connect to the warehouse Wi-Fi network.',
              examinerNote:
                'Band 1 (Basic): Policy reminder without any technical network isolation.',
            },
          ],
        },
      },
      {
        id: 'sl-backup-drive',
        name: 'Mapped NAS Backup Share',
        assetRole: 'Nightly Manifest & Accounts Backup',
        ipOrZone: '172.16.10.250 · Always-Mounted Z:',
        kind: 'database',
        x: 20,
        y: 74,
        connectedTo: ['sl-finance-mail'],
        evidence: {
          title: 'Backup Architecture Review',
          source: 'backup-audit-bristol.memo',
          format: 'memo',
          content: `Current Setup: Single on-site NAS mapped as writable Z:\\ drive on all servers.
Offsite / Cloud Copy: NONE (USB drive taken home stopped 8 months ago).
Immutability / Air-Gap: NONE — Domain user accounts have Modify/Delete permissions.
Last Tested Restore: Never tested since installation in 2023.`,
        },
        vulnerability: {
          id: 'v-sl-backup',
          shortTitle: 'Writable On-Site Only Backups (No 3-2-1)',
          vulnerabilityType: 'Unprotected Backups Vulnerable to Ransomware',
          ciaPillar: 'Availability',
          threatVector: 'Backup Encryption & Permanent Data Loss',
          examiner1aExplanation:
            'Backups sit solely on a writable mapped Z: share with no offsite copy, no immutability, and zero restore testing — ransomware would encrypt primary servers and backups simultaneously.',
          likelihood: 4,
          impact: 5,
          complianceDriver: 'ISO 22301 Business Continuity & Disaster Recovery Failure',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) because any ransomware infection automatically traverses mapped SMB shares. Impact is 5 (Severe) because losing both live systems and backups causes catastrophic multi-day outage and potential insolvency.',
          recommendedControlIds: ['sl-ctrl-321-backup'],
          justifications: [
            {
              id: 'j-sl-bkp-1',
              band: 1,
              text: 'Buy a bigger hard drive and copy the files every Friday evening.',
              examinerNote:
                'Band 1 (Basic): Still lacks immutability, offsite redundancy, and tested recovery objectives (RTO/RPO).',
            },
            {
              id: 'j-sl-bkp-3',
              band: 3,
              text: 'Deploying a 3-2-1 immutable cloud + air-gapped backup solution with separate non-domain MFA credentials and quarterly DR restore drills provides Corrective resilience against ransomware, meeting NCSC Backup Guidance & ISO 22301 for £4,600.',
              examinerNote:
                'Band 3 (Distinction): Correctly classifies Corrective control, applies 3-2-1 immutability + isolated credentials + tested DR drills, and aligns with ISO 22301.',
            },
            {
              id: 'j-sl-bkp-2',
              band: 2,
              text: 'Unmap the Z: drive and back up manifests to encrypted cloud storage each night so ransomware cannot delete them.',
              examinerNote:
                'Band 2 (Merit): Good improvement, though omits immutable Object Lock, separate non-domain auth, and regular restore testing.',
            },
          ],
        },
      },
      {
        id: 'sl-finance-mail',
        name: 'Accounts Email & Office 365',
        assetRole: 'Invoicing & Supplier Comms',
        ipOrZone: 'Cloud Tenant · severnlogistics.co.uk',
        kind: 'workstation',
        x: 82,
        y: 28,
        connectedTo: [],
        evidence: {
          title: 'DNS Email Authentication & Incident Log',
          source: 'dig TXT severnlogistics.co.uk + incident-tickets',
          format: 'terminal',
          content: `SPF Record:   v=spf1 +all   (MISCONFIGURED — allows ANY server to spoof domain)
DKIM Signing: NOT CONFIGURED
DMARC Policy: NONE (no p=quarantine or p=reject)
Security Training: No phishing awareness training since 2022
Recent Ticket #4812: Supplier received spoofed bank-change invoice from @severnlogistics.co.uk`,
        },
        vulnerability: {
          id: 'v-sl-email',
          shortTitle: 'Broken SPF (+all), No DMARC & Spoofing',
          vulnerabilityType: 'Missing Email Auth (SPF/DKIM/DMARC) & Phishing Gap',
          ciaPillar: 'Integrity',
          threatVector: 'Invoice Fraud & Phishing Credential Harvest',
          examiner1aExplanation:
            'SPF is set to "+all" (authorising the entire internet to spoof Severn’s domain) with no DKIM/DMARC and outdated staff training — already exploited in a live invoice fraud attempt.',
          likelihood: 5,
          impact: 4,
          complianceDriver: 'UK GDPR Art. 32 & Financial Fraud / Reputational Loss',
          examiner1bExplanation:
            'Likelihood is 5 (Almost Certain) because domain spoofing has already occurred in Ticket #4812. Impact is 4 (Major) due to direct invoice fraud losses, damaged NHS/retail client trust, and credential phishing into M365.',
          recommendedControlIds: ['sl-ctrl-email-auth'],
          justifications: [
            {
              id: 'j-sl-eml-2',
              band: 2,
              text: 'Fix the SPF record, add DMARC, and run a phishing awareness session for finance staff to reduce fake emails.',
              examinerNote:
                'Band 2 (Merit): Covers both technical and administrative controls, but misses explicit SPF -all / DKIM / DMARC p=reject mechanics and Integrity framing.',
            },
            {
              id: 'j-sl-eml-3',
              band: 3,
              text: 'Replacing SPF +all with strict -all, enabling cryptographic DKIM signing and DMARC (p=reject), combined with annual NCSC-aligned phishing simulations (Technical + Administrative Defence in Depth) protects invoice Integrity and stops spoofing for £2,600.',
              examinerNote:
                'Band 3 (Distinction): Exact DNS security controls + Technical/Administrative pairing + Integrity impact + cost efficiency.',
            },
            {
              id: 'j-sl-eml-1',
              band: 1,
              text: 'Warn clients over the phone to ignore suspicious emails from the company.',
              examinerNote:
                'Band 1 (Basic): Reactive workaround that fails to fix the misconfigured SPF record or prevent spoofing.',
            },
          ],
        },
      },
      {
        id: 'sl-edge-fw',
        name: 'Next-Gen Perimeter Firewall',
        assetRole: 'Dual-ISP Failover Gateway',
        ipOrZone: '198.51.100.2 · Perimeter',
        kind: 'firewall',
        x: 52,
        y: 74,
        connectedTo: ['sl-gatehouse'],
        evidence: {
          title: 'Perimeter Firewall Configuration Audit',
          source: 'fw-compliance-check.log',
          format: 'audit_log',
          content: `Firmware: Current patched release (auto-advisory enabled)
Inbound Rules: Default-Deny All (only HTTPS portal via WAF)
Admin Interface: Restricted strictly to dedicated Management VLAN + MFA
Geo-IP & IPS Signatures: Active and updating hourly
HA Failover: Active-Passive tested cleanly last month`,
        },
        vulnerability: null,
        compliantExplanation:
          'The perimeter firewall already enforces Default-Deny inbound rules, MFA-protected management, current firmware, and active IPS. Marking it compliant focuses budget on the actual internal vulnerabilities!',
      },
      {
        id: 'sl-gatehouse',
        name: 'Depot Gatehouse & CCTV',
        assetRole: 'Physical Perimeter Security',
        ipOrZone: 'Avonmouth Site Entry',
        kind: 'physical',
        x: 82,
        y: 74,
        connectedTo: [],
        evidence: {
          title: 'Physical Site Inspection Report',
          source: 'depot-physical-audit.txt',
          format: 'memo',
          content: `Perimeter Fencing: 2.4m palisade steel with ANPR vehicle barrier
Gatehouse: Manned 24/7 with mandatory photo ID & contractor visitor badges
Comms Cupboard: Keycard-locked inside manned dispatch booth with UPS & temp alarm
CCTV Retention: 30-day encrypted NVR storage, UK GDPR signage displayed`,
        },
        vulnerability: null,
        compliantExplanation:
          'Physical perimeter security is strong: ANPR barriers, 24/7 manned gatehouse, badge control, locked comms cabinet, and GDPR-compliant CCTV. No action required.',
      },
    ],
    controlCatalog: [
      {
        id: 'sl-ctrl-migrate-os',
        name: 'Migrate Dispatch to Server 2022, Disable SMBv1 & Auto-Patch',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 6800,
        frameworkRef: 'NCSC Cyber Essentials · Update Management',
        summary: 'Replaces EOL Server 2012 R2 with supported Windows Server 2022, disables SMBv1, and automates 14-day critical patch cycles.',
        mitigatesNodeIds: ['sl-dispatch-srv'],
        riskReduction: 18,
      },
      {
        id: 'sl-ctrl-vlan-seg',
        name: '802.1Q VLAN Segmentation (OT / Corp / Guest) + Firewall ACLs',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 3900,
        frameworkRef: 'NCSC Network Architecture · Defence in Depth',
        summary: 'Isolates legacy Android scanners and courier guest Wi-Fi into restricted VLANs with deny-by-default rules protecting Finance.',
        mitigatesNodeIds: ['sl-ot-scanners'],
        riskReduction: 12,
      },
      {
        id: 'sl-ctrl-321-backup',
        name: 'Immutable 3-2-1 Cloud Backup + Isolated MFA + DR Drills',
        category: 'Technical',
        controlFunction: 'Corrective',
        cost: 4600,
        frameworkRef: 'ISO 22301 · NCSC Ransomware Resilience',
        summary: 'Removes writable Z: share, deploys Object-Locked offsite backups on separate non-domain MFA accounts, and schedules quarterly restore tests.',
        mitigatesNodeIds: ['sl-backup-drive'],
        riskReduction: 16,
      },
      {
        id: 'sl-ctrl-email-auth',
        name: 'Enforce SPF (-all), DKIM, DMARC (p=reject) & Staff Phishing Training',
        category: 'Administrative',
        controlFunction: 'Preventative',
        cost: 2600,
        frameworkRef: 'NCSC Mail Check · Security Awareness',
        summary: 'Locks down DNS email authentication to block domain spoofing and delivers role-specific invoice-fraud training for Finance.',
        mitigatesNodeIds: ['sl-finance-mail'],
        riskReduction: 15,
      },
      {
        id: 'sl-ctrl-hardware-trap',
        name: 'Replace All 60 Warehouse Handheld Scanners Immediately',
        category: 'Physical',
        controlFunction: 'Preventative',
        cost: 19500,
        frameworkRef: 'Full OT Hardware Refresh',
        summary: 'Replaces all 60 warehouse handheld terminals with ruggedised Android 15 units under a 3-year hardware warranty.',
        mitigatesNodeIds: ['sl-ot-scanners'],
        riskReduction: 5,
        isOverkillTrap: true,
        trapReason:
          'Disproportionate spend! Segmenting the OT scanners via VLANs achieves stronger containment for £3,900 instead of £19,500.',
      },
      {
        id: 'sl-ctrl-av-only',
        name: 'Add Basic Signature Antivirus to Server 2012 R2',
        category: 'Technical',
        controlFunction: 'Detective',
        cost: 800,
        frameworkRef: 'Endpoint Signature Scanning',
        summary: 'Installs scheduled signature-based malware scanning on the legacy dispatch server with daily definition updates.',
        mitigatesNodeIds: [],
        riskReduction: 2,
      },
    ],
  },
  {
    id: 'calder-finserve',
    title: 'Calder FinServe Advisory',
    companyName: 'Calder FinServe Group',
    sector: 'Wealth Management & Mortgage Advisory',
    location: 'Leeds, West Yorkshire',
    staffCount: 45,
    budgetGbp: 25000,
    timeLimitSeconds: 900,
    difficulty: 'Advanced',
    imagePath: '/src/assets/images/scenario_finserve_1796656919528.jpg',
    regulatoryContext: ['UK GDPR & DPA 2018', 'FCA Operational Resilience', 'PCI-DSS v4.0', 'ISO/IEC 27001'],
    briefSummary:
      'Calder FinServe manages £340M in client portfolios and processes mortgage application fees online. Ahead of an FCA operational resilience review, the Chief Risk Officer needs a forensic risk assessment and proportionate control roadmap.',
    clientObjective:
      'Audit hybrid infrastructure & web portal, calibrate regulatory risks on the 5×5 matrix, and deploy high-impact controls within the £25,000 budget.',
    vulnerabilityTypeOptions: [
      'SQL Injection & Unvalidated Web Portal Input',
      'Outdated VPN Concentrator with Critical CVE',
      'Shadow IT Cloud Storage & Unmonitored Data Exfiltration',
      'Missing Centralised Audit Logging & SIEM Alerting',
      'Weak Physical Access Control (Tailgating)',
      'Flat Network (No OT/IT Segmentation)',
    ],
    threatVectorOptions: [
      'Automated SQLi Database Extraction (OWASP Top 10)',
      'Zero-Day / Known-CVE Perimeter Appliance Exploitation',
      'Unauthorised Data Leakage via Personal Cloud Drives',
      'Undetected Persistent Intrusion (Long Dwell Time)',
      'Ransomware Worm / Lateral Network Spread',
      'Physical Device Theft & Data Exposure',
    ],
    complianceDriverOptions: [
      'PCI-DSS v4.0 & UK GDPR Art. 32 — Client Financial Data Breach',
      'FCA Operational Resilience & NCSC Patch Management',
      'UK GDPR Art. 5 (Storage Limitation) & Data Loss Prevention',
      'ISO/IEC 27001 A.8.15 — Forensic Logging & Incident Detection',
      'NHS DSPT Physical Security & Asset Safeguards',
    ],
    nodes: [
      {
        id: 'cf-client-portal',
        name: 'Client Mortgage Web Portal',
        assetRole: 'Public HTTPS Application & Payment Intake',
        ipOrZone: '192.0.2.44 · Public DMZ',
        kind: 'database',
        x: 18,
        y: 26,
        connectedTo: ['cf-vpn-gw', 'cf-core-siem'],
        evidence: {
          title: 'External Web App Pentest Finding',
          source: 'owasp-zap-extract.log',
          format: 'terminal',
          content: `Target: https://portal.calderfinserve.co.uk/api/quote?ref=
Finding: HIGH — Concatenated SQL query accepts raw user input (' OR 1=1--)
WAF Protection: DISABLED
Impact Proof: Tester extracted schema names & 120 sample client bank/NI records.
Card/Fee Intake: Same web server processes client mortgage deposit fees.`,
        },
        vulnerability: {
          id: 'v-cf-sqli',
          shortTitle: 'SQL Injection on Public Mortgage Portal',
          vulnerabilityType: 'SQL Injection & Unvalidated Web Portal Input',
          ciaPillar: 'Confidentiality',
          threatVector: 'Automated SQLi Database Extraction (OWASP Top 10)',
          examiner1aExplanation:
            'The public mortgage portal builds SQL queries via string concatenation with no parameterisation or WAF, allowing external attackers to dump client financial and NI records.',
          likelihood: 5,
          impact: 5,
          complianceDriver: 'PCI-DSS v4.0 & UK GDPR Art. 32 — Client Financial Data Breach',
          examiner1bExplanation:
            'Likelihood is 5 (Almost Certain) because internet-facing SQLi is trivially discovered by automated scanners. Impact is 5 (Severe) due to mass theft of financial/NI data, triggering FCA scrutiny, PCI-DSS penalties, and ICO enforcement.',
          recommendedControlIds: ['cf-ctrl-sqli-waf'],
          justifications: [
            {
              id: 'j-cf-sql-3',
              band: 3,
              text: 'Refactoring queries to use parameterised prepared statements, strict server-side input validation, and deploying a managed Web Application Firewall (WAF) remediates OWASP A03 Injection, protecting client Confidentiality for PCI-DSS v4.0 & UK GDPR Art. 32 at £6,400.',
              examinerNote:
                'Band 3 (Distinction): Fixes the root code flaw (parameterised queries) AND adds defence-in-depth (WAF), citing OWASP, PCI-DSS v4.0, and UK GDPR.',
            },
            {
              id: 'j-cf-sql-2',
              band: 2,
              text: 'Use prepared statements in the website code and turn on a WAF to block SQL injection attacks against the database.',
              examinerNote:
                'Band 2 (Merit): Correct technical remedies, but lacks CIA framing, OWASP reference, and PCI-DSS/UK GDPR compliance linkage.',
            },
            {
              id: 'j-cf-sql-1',
              band: 1,
              text: 'Hide the error messages on the website so attackers cannot see the database structure.',
              examinerNote:
                'Band 1 (Basic): Security through obscurity — blind SQL injection still extracts the entire database.',
            },
          ],
        },
      },
      {
        id: 'cf-vpn-gw',
        name: 'Remote Advisor VPN Appliance',
        assetRole: 'SSL VPN Concentrator',
        ipOrZone: '192.0.2.10 · Edge Perimeter',
        kind: 'vpn',
        x: 50,
        y: 26,
        connectedTo: ['cf-advisor-laptops', 'cf-core-siem'],
        evidence: {
          title: 'Perimeter Appliance Firmware Advisory',
          source: 'ncsc-cve-check-vpn01.log',
          format: 'terminal',
          content: `Appliance: EdgeVPN-4000 Firmware v6.2.1 (Last updated: 14 months ago)
NCSC Alert: CVE-2025-XXXX (CVSS 9.6) — Pre-auth Remote Code Execution
Active Exploitation: Listed on CISA KEV & NCSC High-Priority Threat Advisory
Vendor Patch Available: v6.4.8 released 45 days ago (NOT APPLIED)`,
        },
        vulnerability: {
          id: 'v-cf-vpn',
          shortTitle: 'Unpatched VPN with Known Exploited CVE',
          vulnerabilityType: 'Outdated VPN Concentrator with Critical CVE',
          ciaPillar: 'Availability',
          threatVector: 'Zero-Day / Known-CVE Perimeter Appliance Exploitation',
          examiner1aExplanation:
            'The internet-facing SSL VPN runs firmware 14 months out of date with an actively exploited pre-auth RCE vulnerability (CVSS 9.6) that already has a vendor patch available.',
          likelihood: 5,
          impact: 5,
          complianceDriver: 'FCA Operational Resilience & NCSC Patch Management',
          examiner1bExplanation:
            'Likelihood is 5 (Almost Certain) because the flaw is on the CISA KEV / NCSC active-exploitation list and exposed to the WAN. Impact is 5 (Severe) as pre-auth RCE yields full internal network foothold and operational disruption.',
          recommendedControlIds: ['cf-ctrl-vpn-patch'],
          justifications: [
            {
              id: 'j-cf-vpn-1',
              band: 1,
              text: 'Restart the VPN router once a week and check if it looks slow.',
              examinerNote:
                'Band 1 (Basic): Rebooting does not patch a pre-auth RCE vulnerability or establish update governance.',
            },
            {
              id: 'j-cf-vpn-2',
              band: 2,
              text: 'Immediately apply firmware v6.4.8 and subscribe to vendor alerts so critical VPN vulnerabilities are patched faster.',
              examinerNote:
                'Band 2 (Merit): Good immediate fix, though omits Cyber Essentials 14-day SLA, vulnerability scanning, and FCA Operational Resilience context.',
            },
            {
              id: 'j-cf-vpn-3',
              band: 3,
              text: 'Immediately patching to v6.4.8, checking for indicators of compromise, and instituting a formal 14-day NCSC Cyber Essentials patch SLA with automated external vulnerability scanning addresses pre-auth RCE and supports FCA Operational Resilience for £3,200.',
              examinerNote:
                'Band 3 (Distinction): Combines urgent remediation + compromise check + ongoing governance (14-day SLA + scanning) aligned to NCSC & FCA.',
            },
          ],
        },
      },
      {
        id: 'cf-advisor-laptops',
        name: 'Field Advisor Laptops & Cloud',
        assetRole: 'Remote Advisory Workstations',
        ipOrZone: '10.40.5.0/24 · Hybrid Fleet',
        kind: 'workstation',
        x: 82,
        y: 26,
        connectedTo: ['cf-core-siem'],
        evidence: {
          title: 'Acceptable Use & Egress Proxy Review',
          source: 'dlp-discovery-memo.txt',
          format: 'memo',
          content: `Endpoint Encryption & MFA: COMPLIANT (BitLocker + FIDO2 active)
Issue Found: 14 advisors routinely upload client portfolio spreadsheets to personal
             Dropbox & Google Drive accounts to read on personal iPads.
DLP / Cloud App Controls: NONE — Personal file-sharing sites unrestricted.
Policy Status: BYOD & Cloud Acceptable Use Policy unsigned since 2021.`,
        },
        vulnerability: {
          id: 'v-cf-shadow',
          shortTitle: 'Shadow IT Exports to Personal Cloud Drives',
          vulnerabilityType: 'Shadow IT Cloud Storage & Unmonitored Data Exfiltration',
          ciaPillar: 'Confidentiality',
          threatVector: 'Unauthorised Data Leakage via Personal Cloud Drives',
          examiner1aExplanation:
            'Even though laptops have BitLocker and MFA, 14 advisors copy regulated client portfolios to personal cloud accounts because no DLP, egress blocking, or enforced AUP exists.',
          likelihood: 4,
          impact: 4,
          complianceDriver: 'UK GDPR Art. 5 (Storage Limitation) & Data Loss Prevention',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) because shadow IT exfiltration is already happening across 14 staff. Impact is 4 (Major) because client wealth data leaves company control, breaching UK GDPR Art. 5 & 32 and risking unauthorised disclosure.',
          recommendedControlIds: ['cf-ctrl-dlp-aup'],
          justifications: [
            {
              id: 'j-cf-shd-2',
              band: 2,
              text: 'Block personal Dropbox and Google Drive on the web proxy and update the staff Acceptable Use Policy.',
              examinerNote:
                'Band 2 (Merit): Good preventative block + policy, but misses Microsoft Purview/DLP classification and giving advisors an approved secure mobile alternative.',
            },
            {
              id: 'j-cf-shd-3',
              band: 3,
              text: 'Deploying Cloud DLP policies to block personal file-sharing egress, enforcing a signed Acceptable Use Policy (Administrative), and provisioning approved SharePoint mobile access resolves Shadow IT Confidentiality leakage under UK GDPR Art. 5 & 32 for £4,500.',
              examinerNote:
                'Band 3 (Distinction): Pairs Technical DLP + Administrative AUP + usable approved workflow (eliminating the driver of Shadow IT) with UK GDPR Art. 5/32.',
            },
            {
              id: 'j-cf-shd-1',
              band: 1,
              text: 'Ban advisors from taking laptops outside the Leeds office.',
              examinerNote:
                'Band 1 (Basic): Operationally unrealistic for mobile wealth advisors and fails to address cloud egress controls.',
            },
          ],
        },
      },
      {
        id: 'cf-core-siem',
        name: 'Core Log Server & Incident Monitoring',
        assetRole: 'Audit Trail & Forensics Store',
        ipOrZone: '10.40.1.30 · Management VLAN',
        kind: 'server',
        x: 50,
        y: 74,
        connectedTo: ['cf-vault-phys', 'cf-ad-identity'],
        evidence: {
          title: 'Forensic Readiness & Logging Audit',
          source: 'iso27001-gap-check.log',
          format: 'audit_log',
          content: `Centralised Log Aggregation: NOT DEPLOYED
Local Windows/Firewall Log Retention: Overwrites every 48 hours (default size)
Alerting Rules: NONE — Failed logins, privilege changes & portal errors unmonitored
NTP Time Sync: Drifting by +/- 4 minutes across servers (breaks forensic timelines)
FCA Incident Reporting Readiness: FAIL (cannot reconstruct breach timeline)`,
        },
        vulnerability: {
          id: 'v-cf-logging',
          shortTitle: '48-Hour Log Overwrite & Zero Alerting',
          vulnerabilityType: 'Missing Centralised Audit Logging & SIEM Alerting',
          ciaPillar: 'Integrity',
          threatVector: 'Undetected Persistent Intrusion (Long Dwell Time)',
          examiner1aExplanation:
            'Logs overwrite every 48 hours locally, server clocks drift by 4 minutes (ruining chain-of-custody timelines), and zero alerting exists — attackers could persist undetected for months.',
          likelihood: 4,
          impact: 4,
          complianceDriver: 'ISO/IEC 27001 A.8.15 — Forensic Logging & Incident Detection',
          examiner1bExplanation:
            'Likelihood is 4 (Likely) that an incident will go undetected without alerting. Impact is 4 (Major) because overwritten logs and unsynchronised clocks prevent forensic root-cause investigation and fail FCA/ICO 72-hour reporting duties.',
          recommendedControlIds: ['cf-ctrl-siem-ntp'],
          justifications: [
            {
              id: 'j-cf-log-3',
              band: 3,
              text: 'Deploying a right-sized cloud SIEM with 12-month immutable log retention, NTP time synchronisation, and automated high-severity alerts provides Detective control and forensic timeline Integrity required by ISO/IEC 27001 A.8.15 & FCA reporting for £5,800.',
              examinerNote:
                'Band 3 (Distinction): Fixes retention, NTP forensic synchronisation, and detective alerting in one proportionate package citing ISO 27001 A.8.15 & FCA.',
            },
            {
              id: 'j-cf-log-1',
              band: 1,
              text: 'Ask an IT technician to manually check Windows Event Viewer on every server on Fridays.',
              examinerNote:
                'Band 1 (Basic): Manual weekly checks miss attacks within 48h overwrite windows and cannot correlate multi-host intrusions.',
            },
            {
              id: 'j-cf-log-2',
              band: 2,
              text: 'Increase Windows log file sizes to 90 days and forward firewall logs to a central syslog server with email alerts.',
              examinerNote:
                'Band 2 (Merit): Good centralised logging idea, but misses NTP clock synchronisation for forensic admissibility and ISO 27001 / FCA alignment.',
            },
          ],
        },
      },
      {
        id: 'cf-vault-phys',
        name: 'Leeds Office Data Core',
        assetRole: 'Physical Server Enclosure',
        ipOrZone: 'Floor 2 · Glass Vault',
        kind: 'physical',
        x: 18,
        y: 74,
        connectedTo: [],
        evidence: {
          title: 'Physical Security Verification',
          source: 'leeds-building-audit.txt',
          format: 'memo',
          content: `Access: Dual-factor Biometric + RFID badge (restricted to 3 IT leads)
Environmental: Dedicated precision cooling, FM-200 fire suppression & dual UPS
Audit Trail: Automated door-open alerts + tamper-evident rack seals
Visitor Escort: Strictly enforced with signed register`,
        },
        vulnerability: null,
        compliantExplanation:
          'Physical security at the Leeds data core already exceeds ISO 27001 A.7 requirements with dual-factor entry, fire suppression, UPS, and tamper seals. Marking it compliant protects budget!',
      },
      {
        id: 'cf-ad-identity',
        name: 'Entra ID / Identity Governance',
        assetRole: 'Cloud SSO & Privileged Identity',
        ipOrZone: 'Azure UK South · IAM',
        kind: 'server',
        x: 82,
        y: 74,
        connectedTo: [],
        evidence: {
          title: 'Identity & Conditional Access Summary',
          source: 'entra-posture-check.log',
          format: 'audit_log',
          content: `MFA Coverage: 100% users on FIDO2 / Microsoft Authenticator (Number Matching)
Privileged Access: Just-In-Time (PIM) approval required for Admin roles
Legacy Auth Protocols (POP/IMAP/Basic): BLOCKED globally
Conditional Access: Compliant UK-registered devices only`,
        },
        vulnerability: null,
        compliantExplanation:
          'Identity governance is exemplary: 100% phishing-resistant MFA, Just-In-Time privileged access, and legacy auth blocked. Correctly verifying compliant assets is a key Task 1a skill!',
      },
    ],
    controlCatalog: [
      {
        id: 'cf-ctrl-sqli-waf',
        name: 'Parameterised SQL Refactor + Managed WAF Deployment',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 6400,
        frameworkRef: 'OWASP Top 10 A03 · PCI-DSS v4.0 Req 6',
        summary: 'Eliminates string-concatenated SQL with prepared statements, enforces input validation, and adds a managed WAF in front of the portal.',
        mitigatesNodeIds: ['cf-client-portal'],
        riskReduction: 19,
      },
      {
        id: 'cf-ctrl-vpn-patch',
        name: 'Emergency VPN Patch (v6.4.8), IoC Check & 14-Day Patch SLA',
        category: 'Technical',
        controlFunction: 'Preventative',
        cost: 3200,
        frameworkRef: 'NCSC Cyber Essentials · FCA Resilience',
        summary: 'Applies critical VPN firmware patch, audits for prior exploitation, and automates monthly external vulnerability scans.',
        mitigatesNodeIds: ['cf-vpn-gw'],
        riskReduction: 18,
      },
      {
        id: 'cf-ctrl-dlp-aup',
        name: 'Cloud DLP Egress Blocking + Updated AUP + Secure SharePoint',
        category: 'Administrative',
        controlFunction: 'Preventative',
        cost: 4500,
        frameworkRef: 'UK GDPR Art. 5 & 32 · Data Governance',
        summary: 'Blocks personal cloud file-sharing uploads via DLP, enforces a refreshed Acceptable Use Policy, and configures secure corporate mobile access.',
        mitigatesNodeIds: ['cf-advisor-laptops'],
        riskReduction: 12,
      },
      {
        id: 'cf-ctrl-siem-ntp',
        name: 'Right-Sized Cloud SIEM (12m Immutable Logs) + NTP Sync',
        category: 'Technical',
        controlFunction: 'Detective',
        cost: 5800,
        frameworkRef: 'ISO/IEC 27001 A.8.15 · Forensic Readiness',
        summary: 'Centralises firewall, portal, and server logs with 12-month retention, NTP time sync for chain of custody, and automated breach alerts.',
        mitigatesNodeIds: ['cf-core-siem'],
        riskReduction: 12,
      },
      {
        id: 'cf-ctrl-pentest-trap',
        name: 'Bespoke Red-Team Physical & Cyber Simulation Retainer',
        category: 'Administrative',
        controlFunction: 'Detective',
        cost: 21000,
        frameworkRef: 'CREST Red-Team Assurance',
        summary: 'Engages an external red-team consultancy for simulated adversary exercises and board-level executive reporting.',
        mitigatesNodeIds: ['cf-client-portal'],
        riskReduction: 3,
        isOverkillTrap: true,
        trapReason:
          'Premature & disproportionate! Paying £21,000 for red-teaming before patching a known CVSS 9.6 VPN and SQL injection leaves the firm exposed.',
      },
      {
        id: 'cf-ctrl-hide-errors',
        name: 'Disable Portal Debug Error Pages Only',
        category: 'Technical',
        controlFunction: 'Deterrent',
        cost: 400,
        frameworkRef: 'Web Server Error Masking',
        summary: 'Replaces verbose database error output with generic HTTP 500 pages across the public mortgage portal.',
        mitigatesNodeIds: [],
        riskReduction: 1,
      },
    ],
  },
  EXAM_SCALE_SCENARIO,
];

export const DRILL_SCENARIOS: Scenario[] = SCENARIOS.filter((s) => s.tier !== 'exam');
export const EXAM_SCENARIOS: Scenario[] = SCENARIOS.filter((s) => s.tier === 'exam');

export function getScenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}
