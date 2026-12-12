/**
 * Original Exam-Style Practice Mock — Core Employer Set Project (Cyber Security)
 * Fictional Practice Organisation: Bramwell & Crest Heritage Ltd
 * Branches: Manchester (Head Office), Bath (Visitor Hub & Abbey Terrace Café), Durham (Planned Branch)
 *
 * Copyright-safe original imitation modelled on the Level 3 T-Level Digital Support
 * and Security Core Employer Set Project structure (Pre-task + Tasks 1, 2, 3, 4a, 4b · 89 marks).
 * All organisations, people, financials, network topologies, and prompts are original practice content.
 */

export type EspTaskKey = 'pretask' | 'task1' | 'task2' | 'task3' | 'task4a' | 'task4b';

export type EspCloudScenarioId =
  | 'esp-19601-task1'
  | 'esp-19601-task2'
  | 'esp-19601-task3'
  | 'esp-19601-task4a'
  | 'esp-19601-task4b';

export interface EspTaskMeta {
  key: EspTaskKey;
  scenarioId?: EspCloudScenarioId;
  paperCode: string;
  taskLabel: string;
  title: string;
  branch: string;
  durationLabel: string;
  durationSeconds: number;
  maxMarks: number;
  examDateLabel: string;
  providedFiles: string[];
  submissionNaming: string[];
  summary: string;
  briefParagraphs: string[];
  activityBullets: string[];
  studentRules: string[];
}

export const ESP_19601_META: Record<EspTaskKey, EspTaskMeta> = {
  pretask: {
    key: 'pretask',
    paperCode: 'ESP-M0 · Practice Series A',
    taskLabel: 'Pre-task',
    title: 'Industry Context Familiarisation',
    branch: 'Heritage & Visitor Experiences Sector',
    durationLabel: 'Up to 4 hours (Research)',
    durationSeconds: 14400,
    maxMarks: 0,
    examDateLabel: 'Pre-Release Research Window',
    providedFiles: ['Pre-release Context Pack (independent or group research)'],
    submissionNaming: [
      'Unassessed preparation stage — personal research notes are not carried into timed sessions',
    ],
    summary:
      'Research cyber security practices across UK heritage-tour and hospitality businesses ahead of Tasks 1–4b for Bramwell & Crest Heritage Ltd.',
    briefParagraphs: [
      'This pre-release research stage prepares you to understand why and how customer-facing heritage, guided-tour, and hospitality organisations protect their networks and visitor records.',
      'Working individually or in small study groups (up to six learners), investigate typical visitor-attraction job roles, personal and payment data flows, mobile/kiosk access risks, and proportionate security controls.',
    ],
    activityBullets: [
      'Investigate core roles across heritage visitor businesses (excursion guides, bookings advisers, hospitality/café staff, operations managers)',
      'Identify sensitive data handled daily (visitor contact details, card payments, medical/accessibility adjustments) and statutory protection duties',
      'Examine how staff and visitors interact with digital touchpoints (handheld tablets, table QR ordering, self-service kiosks, branch LANs)',
      'Evaluate sector-specific cyber threats and realistic, cost-proportionate mitigations for growing SMEs',
    ],
    studentRules: [
      'Allowed during pre-release research: web research, group discussion, sharing findings, and taking personal study notes.',
      'Supervised practice rule for Tasks 1–4b: work independently without bringing pre-release notes, internet browsing, or AI automation into timed mock sessions.',
    ],
  },
  task1: {
    key: 'task1',
    scenarioId: 'esp-19601-task1',
    paperCode: 'ESP-M1 · Practice Series A',
    taskLabel: 'Task 1',
    title: 'Planning a Security Project',
    branch: 'Manchester Head Office & Courtyard Bistro',
    durationLabel: '3 hours',
    durationSeconds: 10800,
    maxMarks: 18,
    examDateLabel: 'Session 1 (3h)',
    providedFiles: ['Task1_Bramwell_Crest_Project_Plan.xlsx'],
    submissionNaming: [
      'Task1_CS_ProjectPlan_[CandidateID]_[Surname]_[Initial].xlsx',
      'Task1_CS_Rationale_[CandidateID]_[Surname]_[Initial].pdf',
    ],
    summary:
      'Sequence a 7-week (49-day) Gantt schedule across 16 tasks, assign the 4-person delivery squad, model 3-year affordability & profit impact, and write a structured planning rationale.',
    briefParagraphs: [
      'You are a junior project coordinator at an independent cyber consultancy hired by Bramwell & Crest Heritage Ltd — a guided heritage-walk company operating from its Manchester Northern Quarter head office and adjoining Courtyard Bistro. Ahead of opening regional branches, the directors want a comprehensive overhaul of their network security.',
      'Your delivery lead has asked you to evaluate the schedule, staffing costs, warranty choices, risks, and 3-year financial return, producing both a workable 7-week project plan and a written rationale justifying every planning decision.',
    ],
    activityBullets: [
      'Organise all 16 project work packages into a realistic 7-week (49-day) Gantt schedule that honours technical prerequisites',
      'Assign each task across Claire Gallagher (£85/h), Tariq Hussain (£68/h), Freya Kowalski (£56/h), and apprentice Sam Okafor (£16/h, 4 days/wk)',
      'Model total project expenditure (consultancy fee, staff hours, briefing downtime, minor/major controls, warranty & SLA options, PM time, ongoing annual audit/maintenance) and 3-year profit impact',
      'Author a four-part rationale justifying task sequencing, staff allocation, team/warranty risks & business benefits, and 3-year cost/profit affordability',
    ],
    studentRules: [
      'Timed mock target: 3 hours under independent exam-style conditions.',
      'Mandatory planning floor: plan for at least 3 major and 4 minor security upgrades, at least 3 major and 4 minor faults to resolve, and 3 simulated attacks.',
    ],
  },
  task2: {
    key: 'task2',
    scenarioId: 'esp-19601-task2',
    paperCode: 'ESP-M2 · Practice Series A',
    taskLabel: 'Task 2',
    title: 'Identifying and Fixing Security Defects',
    branch: 'New Bath Branch LAN',
    durationLabel: '3 hours',
    durationSeconds: 10800,
    maxMarks: 21,
    examDateLabel: 'Session 2 (3h)',
    providedFiles: ['Task2_Bath_Branch_Security_Audit.pkt', 'Task2_Test_Log_Template.docx'],
    submissionNaming: [
      'Task2_CS_Bath_Network_Fixed_[CandidateID]_[Surname]_[Initial].pkt',
      'Task2_CS_Test_Log_[CandidateID]_[Surname]_[Initial].pdf',
    ],
    summary:
      'Audit and remediate Bath branch VLAN segmentation, wireless encryption, plaintext HTTP, exposed FTP usernames, and role-based FTP rights, recording every check in a 4-column Test Log.',
    briefParagraphs: [
      'Bramwell & Crest Heritage Ltd is commissioning a new regional office in Bath with its own Local Area Network (LAN). A draft simulated network has been handed to your team, but initial checks revealed multiple configuration weaknesses.',
      'Produce and execute a methodical test plan to uncover every security fault, apply remediations matching the Bath security specification (4 VLANs, hardened staff WAP, HTTPS-only web portal, obfuscated FTP accounts & exact group permissions), re-test, and document all evidence in the 4-column Test Log.',
    ],
    activityBullets: [
      'Segment the central switch into VLAN 15 (Management), VLAN 25 (Bookings), VLAN 35 (Excursion Guides), and VLAN 45 (Abbey Café), assigning all 6 PCs and the tablet WAP accurately',
      'Harden the staff tablet Wireless Access Point (custom non-default SSID, WPA2-PSK AES encryption, 12+ character passphrase)',
      'Disable unencrypted HTTP web services and enforce encrypted HTTPS on the branch server',
      'Obfuscate all 9 staff FTP accounts and group labels so names/roles are hidden while enforcing exact per-group Write, Read, Delete, Rename, and List permissions',
      'Record thorough before-and-after evidence in the 4-column Test Log (Description of test, Expected outcome, Actual outcome, Comments and intended actions)',
    ],
    studentRules: [
      'Timed mock target: 3 hours. Verify every control both before applying fixes and after remediation.',
      'Disguised FTP logins and group codes must never contain staff surnames, initials-plus-surname, or department words (e.g. management, bookings, guide, café).',
    ],
  },
  task3: {
    key: 'task3',
    scenarioId: 'esp-19601-task3',
    paperCode: 'ESP-M3 · Practice Series A',
    taskLabel: 'Task 3',
    title: 'Designing a Security Solution',
    branch: 'Bath Visitor Information Hub & Abbey Terrace Café',
    durationLabel: '2 hours 30 minutes',
    durationSeconds: 9000,
    maxMarks: 18,
    examDateLabel: 'Session 3 (2.5h)',
    providedFiles: ['Task3_Security_Plan_Template.docx', 'Bath Visitor Hub Network Plan Diagram'],
    submissionNaming: [
      'Task3_CS_Security_Plan_[CandidateID]_[Surname]_[Initial].pdf',
    ],
    summary:
      'Analyse the Bath Visitor Hub & covered Abbey Terrace Café Network Plan and write a third-party-ready 3-column Security Plan addressing internal and external threats.',
    briefParagraphs: [
      'Bramwell & Crest Heritage Ltd plans to expand its Bath site by adding a customer-facing Visitor Information Hub beside the Abbey Terrace Café covered outdoor seating courtyard.',
      'Using the 7-step visitor booking workflow and the interactive Bath Network Plan diagram, draft an actionable Security Plan mitigating threats originating inside the office, hub, and café as well as threats coming from outside the building.',
    ],
    activityBullets: [
      'Inspect every asset on the Bath Network Plan (Core Switch, Bookings PCs 1 & 2, WAP, File Server, Back-up Server, Visitor Info Terminal, Bookings Tablets 1 & 2, 5 QR ordering tables, Abbey Café POS Till)',
      'Safeguard sensitive visitor details collected across the 7-step consultation journey (contact PII, party ages, spend limits, dietary/accessibility adjustments under UK GDPR Art. 9)',
      'Populate the 3-column Security Plan: Area of network that poses a security risk | Action to be taken to reduce the risk | Further details',
      'Write with high Quality of Communication — accurate technical terminology suitable for directors and detailed enough for a third-party engineer to build directly',
    ],
    studentRules: [
      'Timed mock target: 2 hours 30 minutes. Address BOTH internal risks (office, hub, terrace café) and external perimeter threats from outside the premises.',
      'Avoid vague statements like "improve security" — specify VLANs, encryption standards, firewall rules, physical controls, and compliance drivers.',
    ],
  },
  task4a: {
    key: 'task4a',
    scenarioId: 'esp-19601-task4a',
    paperCode: 'ESP-M4a · Practice Series A',
    taskLabel: 'Task 4a',
    title: 'Developing a Network Solution',
    branch: 'Planned Durham Branch (Visitor Hub & Viaduct Tea Room)',
    durationLabel: '4 hours',
    durationSeconds: 14400,
    maxMarks: 23,
    examDateLabel: 'Session 4 (4h)',
    providedFiles: ['Task4a_Durham_Branch_Network.pkt'],
    submissionNaming: [
      'Task4a_CS_Durham_Network_[CandidateID]_[Surname]_[Initial].pkt',
    ],
    summary:
      'Extend the Durham branch network with a dedicated switch, unauthorised device blocking, stateful firewall policies, segmented private IP subnets, scalability, and Cisco IOS CLI hardening.',
    briefParagraphs: [
      'Following your Bath design work, a senior engineer deployed the core branch architecture. Bramwell & Crest Heritage Ltd now wants a matching secure extension for a new Visitor Information Hub and Viaduct Tea Room at its planned Durham branch.',
      'Extend the existing 4-department Durham network (Viaduct Tea Room, Management, Excursion Guides, Bookings; File + Back-up Server; 2 WAPs) so the new extension uses its own dedicated switch, blocks unauthorised physical/wireless devices, enforces stateful firewall filtering, applies clean RFC 1918 IP addressing, and scales cleanly.',
    ],
    activityBullets: [
      'Wire dedicated switch DUR-HUB-SW1 to: the existing central switch, the new Visitor Hub switch, 2 Visitor Hub staff PCs, 2 Public Visitor Terminals, and 4 Viaduct Tea Room tablets (via dedicated WAP)',
      'Prevent unauthorised devices from connecting (Cisco switchport port-security with MAC limits/sticky learning, administrative shutdown of unused ports, strong WAP security)',
      'Enable stateful firewall rules isolating public terminals and tea room tablets from Management and File/Back-up Servers, backed by explicit DENY ANY ANY logging',
      'Assign non-overlapping private RFC 1918 subnets (e.g. 10.45.x.0/24) with static server IPs, managed DHCP scopes, and documented growth capacity',
      'Apply switch hardening commands in the interactive Cisco IOS CLI lab (locked automatically as read-only evidence for Task 4b)',
    ],
    studentRules: [
      'Timed mock target: 4 hours. No separate Test Log is submitted in Task 4a, but clean naming, port discipline, and maintainability are assessed.',
      'Submitting Task 4a creates a locked read-only evidence snapshot used during your Task 4b Reflective Evaluation.',
    ],
  },
  task4b: {
    key: 'task4b',
    scenarioId: 'esp-19601-task4b',
    paperCode: 'ESP-M4b · Practice Series A',
    taskLabel: 'Task 4b',
    title: 'Reflective Evaluation',
    branch: 'Durham Branch Project Handover',
    durationLabel: '2 hours',
    durationSeconds: 7200,
    maxMarks: 9,
    examDateLabel: 'Session 5 (2h)',
    providedFiles: ['Read-only snapshot of your Task 4a evidence', 'Durham Security Requirements Brief'],
    submissionNaming: [
      'Task4b_CS_Evaluation_[CandidateID]_[Surname]_[Initial].pdf',
    ],
    summary:
      'Write an evidence-backed handover review judging how effectively your Task 4a Durham network satisfies every security requirement and how it should evolve next.',
    briefParagraphs: [
      'The Durham branch extension is ready for client handover to Bramwell & Crest Heritage Ltd. Your consultancy requires every technician to complete a critical post-implementation review before project sign-off.',
      'Referring to your locked read-only Task 4a evidence (modifications are prohibited) and the Durham security specification, write a balanced evaluation containing supported judgements, rationale, and specific configuration examples from your own build.',
    ],
    activityBullets: [
      'Judge how effectively your Task 4a build satisfies each of the 5 Durham security requirements (dedicated switch, unauthorised device prevention, firewall, secure IP design, scalability)',
      'Propose justified further developments for future phases (e.g., 802.1X RADIUS/WPA3, IDS/IPS & SIEM telemetry, redundant uplinks & UPS, PCI-DSS POS micro-segmentation, immutable off-site cloud backups)',
      'Anchor every judgement with explicit rationale and concrete examples cited from your Task 4a evidence (VLAN IDs, interface ranges, RFC 1918 CIDRs, ACL rules)',
    ],
    studentRules: [
      'Timed mock target: 2 hours. You may inspect your Task 4a evidence snapshot, but you cannot alter previous work.',
      'High-band answers weigh strengths alongside realistic limitations/trade-offs and cite specific settings from your Task 4a evidence.',
    ],
  },
};

// ============================================================================
// ESP TASK 1 DATA — ORIGINAL PRACTICE SCENARIO (BRAMWELL & CREST · MANCHESTER)
// ============================================================================

export type EspStaffId = 'claire' | 'tariq' | 'freya' | 'sam';

export interface EspStaffProfile {
  id: EspStaffId;
  name: string;
  role: string;
  hourlyRate: number;
  hoursPerDay: number;
  daysPerWeek: number;
  maxWeeklyHours: number;
  statusNote: string;
  coreSkills: string[];
  experience: string[];
  colourHex: string;
}

export const ESP_TASK1_STAFF: EspStaffProfile[] = [
  {
    id: 'claire',
    name: 'Claire Gallagher',
    role: 'Principal Security Architect',
    hourlyRate: 85.0,
    hoursPerDay: 7,
    daysPerWeek: 5,
    maxWeeklyHours: 35,
    statusNote: 'Existing staff · Newly assigned to this delivery squad (first project with this group)',
    coreSkills: [
      'Leads end-to-end security governance reviews and enterprise risk architecture',
      'Deep expertise in UK GDPR, PCI-DSS, and ISO 27001 network compliance',
      'Strong executive report authoring and complex fault resolution',
      'Experienced technical lead and client stakeholder communicator',
    ],
    experience: [
      'Eight years architecting secure branch networks across UK hospitality and retail chains',
      'Four years overseeing statutory security compliance audits for multi-site operators',
    ],
    colourHex: '#ef4444',
  },
  {
    id: 'tariq',
    name: 'Tariq Hussain',
    role: 'Security Testing Specialist',
    hourlyRate: 68.0,
    hoursPerDay: 7,
    daysPerWeek: 5,
    maxWeeklyHours: 35,
    statusNote: 'Existing staff · Dedicated penetration testing & red-team attack simulation lead',
    coreSkills: [
      'Structured vulnerability assessment and verification test-plan design',
      'Proficient with industry penetration-testing frameworks and scanners',
      'Experienced in controlled adversary & phishing/network attack simulations',
    ],
    experience: [
      'Four years executing external/internal penetration tests for regional financial firms',
      'Strong track record validating remediations before client handover',
    ],
    colourHex: '#eab308',
  },
  {
    id: 'freya',
    name: 'Freya Kowalski',
    role: 'Senior Network & Wireless Engineer',
    hourlyRate: 56.0,
    hoursPerDay: 7,
    daysPerWeek: 5,
    maxWeeklyHours: 35,
    statusNote: 'Existing staff · Wireless/mobile hardening & staff cyber awareness trainer',
    coreSkills: [
      'Specialist in enterprise Wi-Fi, VLAN segmentation, and mobile tablet hardening',
      'Practical switch/firewall diagnostics and incident containment',
      'Engaging workshop facilitator for non-technical employee training',
    ],
    experience: [
      'Five years hardening hybrid office/public wireless networks for council visitor centres',
      'Three years running practical cyber hygiene workshops for front-line hospitality teams',
    ],
    colourHex: '#22c55e',
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    role: 'Junior Security Apprentice',
    hourlyRate: 16.0,
    hoursPerDay: 7,
    daysPerWeek: 4,
    maxWeeklyHours: 28,
    statusNote: 'New starter · Works 4 days/week (28h max; 1 day college release) · Requires supervision on major builds',
    coreSkills: [
      'Foundational knowledge of switch/endpoint settings and standard checklists',
      'Careful note-taking, site walkthrough logging, and structured documentation',
      'Capable of resolving straightforward minor configuration faults with guidance',
    ],
    experience: ['First industry placement; enthusiastic learner with no prior commercial project history'],
    colourHex: '#a855f7',
  },
];

export interface EspTask1WorkItem {
  id: string;
  title: string;
  baseHours: number;
  multiplierKind:
    | 'fixed'
    | 'minorMeasures'
    | 'majorMeasures'
    | 'totalMeasures'
    | 'minorFaults'
    | 'majorFaults'
    | 'simulatedAttacks';
  phaseOrder: 1 | 2 | 3 | 4 | 5;
  recommendedStaff: EspStaffId[];
  acceptableStaff: EspStaffId[];
  dependsOnIds: string[];
  studyTip: string;
}

export const ESP_TASK1_WORK_ITEMS: EspTask1WorkItem[] = [
  {
    id: 't1-net-review',
    title: 'Audit existing Manchester LAN topology and catalogue security gaps',
    baseHours: 16,
    multiplierKind: 'fixed',
    phaseOrder: 1,
    recommendedStaff: ['claire', 'freya'],
    acceptableStaff: ['claire', 'freya', 'tariq'],
    dependsOnIds: [],
    studyTip: 'Phase 1 baseline audit — Claire (architect) or Freya (senior network engineer) is ideal.',
  },
  {
    id: 't1-observations',
    title: 'Observe daily office and Courtyard Bistro staff security habits',
    baseHours: 24,
    multiplierKind: 'fixed',
    phaseOrder: 1,
    recommendedStaff: ['sam', 'freya'],
    acceptableStaff: ['sam', 'freya', 'claire'],
    dependsOnIds: [],
    studyTip: 'Great cost-saving task for apprentice Sam (£16/h, strong at structured documentation) or Freya.',
  },
  {
    id: 't1-policies',
    title: 'Evaluate current governance policies, access rules, and compliance gaps',
    baseHours: 14,
    multiplierKind: 'fixed',
    phaseOrder: 1,
    recommendedStaff: ['claire'],
    acceptableStaff: ['claire', 'freya'],
    dependsOnIds: [],
    studyTip: 'Claire specialises in UK GDPR, PCI-DSS, and security governance reviews.',
  },
  {
    id: 't1-interviews',
    title: 'Interview branch staff on workflow practices and cyber awareness',
    baseHours: 22,
    multiplierKind: 'fixed',
    phaseOrder: 1,
    recommendedStaff: ['freya', 'claire'],
    acceptableStaff: ['freya', 'claire', 'sam'],
    dependsOnIds: [],
    studyTip: 'Freya or Claire brings strong stakeholder communication (Sam can support note-taking).',
  },
  {
    id: 't1-physical',
    title: 'Inspect physical site controls (doors, comms cabinet, bistro terminals)',
    baseHours: 12,
    multiplierKind: 'fixed',
    phaseOrder: 1,
    recommendedStaff: ['sam', 'claire'],
    acceptableStaff: ['sam', 'claire', 'freya'],
    dependsOnIds: [],
    studyTip: 'Checklist-driven physical inspection — cost-effective for Sam or led by Claire.',
  },
  {
    id: 't1-vuln-test',
    title: 'Run baseline vulnerability scans and penetration checks',
    baseHours: 21,
    multiplierKind: 'fixed',
    phaseOrder: 2,
    recommendedStaff: ['tariq'],
    acceptableStaff: ['tariq', 'freya'],
    dependsOnIds: ['t1-net-review'],
    studyTip: 'Tariq is the dedicated security testing and vulnerability assessment specialist.',
  },
  {
    id: 't1-review-outcomes',
    title: 'Consolidate all discovery findings, interviews, observations, and scan results',
    baseHours: 14,
    multiplierKind: 'fixed',
    phaseOrder: 2,
    recommendedStaff: ['claire'],
    acceptableStaff: ['claire', 'freya'],
    dependsOnIds: [
      't1-net-review',
      't1-observations',
      't1-policies',
      't1-interviews',
      't1-physical',
      't1-vuln-test',
    ],
    studyTip: 'Mandatory phase gate! Must sit AFTER every discovery audit, interview, observation, and baseline scan.',
  },
  {
    id: 't1-install-sw',
    title: 'Deploy and configure endpoint protection and monitoring software',
    baseHours: 7,
    multiplierKind: 'fixed',
    phaseOrder: 3,
    recommendedStaff: ['freya', 'sam'],
    acceptableStaff: ['freya', 'sam', 'tariq', 'claire'],
    dependsOnIds: ['t1-review-outcomes'],
    studyTip: 'Must follow discovery consolidation so the correct tooling is configured.',
  },
  {
    id: 't1-minor-measures',
    title: 'Implement minor security enhancements (e.g. GPO locks, password hardening)',
    baseHours: 4,
    multiplierKind: 'minorMeasures',
    phaseOrder: 3,
    recommendedStaff: ['sam', 'freya'],
    acceptableStaff: ['sam', 'freya', 'tariq'],
    dependsOnIds: ['t1-review-outcomes'],
    studyTip: '4h per minor upgrade (min 4 = 16h). Well suited to apprentice Sam (£16/h) under light oversight.',
  },
  {
    id: 't1-major-measures',
    title: 'Implement major security upgrades (e.g. firewall, VLANs, encrypted backups)',
    baseHours: 10,
    multiplierKind: 'majorMeasures',
    phaseOrder: 3,
    recommendedStaff: ['claire', 'freya'],
    acceptableStaff: ['claire', 'freya', 'tariq'],
    dependsOnIds: ['t1-review-outcomes'],
    studyTip: '10h per major upgrade (min 3 = 30h). Too high-risk for an unsupervised apprentice — assign Claire or Freya.',
  },
  {
    id: 't1-test-measures',
    title: 'Execute verification tests across all deployed security controls',
    baseHours: 6,
    multiplierKind: 'totalMeasures',
    phaseOrder: 4,
    recommendedStaff: ['tariq'],
    acceptableStaff: ['tariq', 'freya'],
    dependsOnIds: ['t1-minor-measures', 't1-major-measures'],
    studyTip: '6h per upgrade (min 7 controls = 42h). Runs after implementation; Tariq leads test execution.',
  },
  {
    id: 't1-fix-minor',
    title: 'Resolve minor configuration defects raised during testing',
    baseHours: 4,
    multiplierKind: 'minorFaults',
    phaseOrder: 4,
    recommendedStaff: ['sam', 'freya'],
    acceptableStaff: ['sam', 'freya', 'tariq'],
    dependsOnIds: ['t1-test-measures'],
    studyTip: '4h per minor fault (min 4 = 16h). Straightforward troubleshooting fits Sam or Freya.',
  },
  {
    id: 't1-fix-major',
    title: 'Resolve major security faults uncovered during testing',
    baseHours: 9,
    multiplierKind: 'majorFaults',
    phaseOrder: 4,
    recommendedStaff: ['claire', 'freya'],
    acceptableStaff: ['claire', 'freya', 'tariq'],
    dependsOnIds: ['t1-test-measures'],
    studyTip: '9h per major fault (min 3 = 27h). Requires senior architecture/network skills (Claire or Freya), not Sam.',
  },
  {
    id: 't1-train-staff',
    title: 'Deliver cyber awareness workshops to Bramwell & Crest staff',
    baseHours: 14,
    multiplierKind: 'fixed',
    phaseOrder: 5,
    recommendedStaff: ['freya'],
    acceptableStaff: ['freya', 'claire'],
    dependsOnIds: ['t1-review-outcomes'],
    studyTip: 'Freya has three years of direct experience running hospitality & wireless security workshops.',
  },
  {
    id: 't1-sim-attacks',
    title: 'Run three controlled adversary / simulated cyber attacks',
    baseHours: 7,
    multiplierKind: 'simulatedAttacks',
    phaseOrder: 5,
    recommendedStaff: ['tariq'],
    acceptableStaff: ['tariq', 'freya'],
    dependsOnIds: ['t1-fix-minor', 't1-fix-major'],
    studyTip: '7h × 3 attacks = 21h. Tariq specialises in red-team attack simulation; run only after faults are resolved.',
  },
  {
    id: 't1-review-attacks',
    title: 'Debrief attack simulation results and sign off handover report',
    baseHours: 4,
    multiplierKind: 'simulatedAttacks',
    phaseOrder: 5,
    recommendedStaff: ['claire', 'tariq'],
    acceptableStaff: ['claire', 'tariq', 'freya'],
    dependsOnIds: ['t1-sim-attacks'],
    studyTip: '4h × 3 attacks = 12h. Final executive debrief led by Claire (with Tariq input).',
  },
];

export const ESP_TASK1_FINANCIALS = {
  currentAnnualIncome: 482500,
  currentAnnualCosts: 354200,
  consultancyBaseFee: 48000,
  staffTrainingAndDowntime: 5600,
  minorMeasureCost: 180,
  majorOption1Cost: 2800, // 1-year manufacturer cover
  majorOption2Cost: 4900, // 2-year extended cover
  majorSlaOptionalExtra: 300, // per major upgrade for 24/7 priority SLA
  pmDailyRate: 280, // Project coordinator daily rate per working day
  annualThirdPartyAudit: 2950,
  annualMaintenance: 3500,
  incomeGrowthYear1Rate: 0.035, // +3.5% in Year 1
  incomeGrowthYear2AdditionalRate: 0.06, // additional +6.0% in Year 2
  incomeGrowthYear3AdditionalRate: 0.11, // additional +11.0% in Year 3
  requestedWeeks: 7,
  requestedDays: 49,
  workingDaysIn7Weeks: 35,
  startDateBooklet: 'Project Week 1 (Day 1)',
  startDateTemplate: '7-Week Delivery Window',
};

// ============================================================================
// ESP TASK 2 DATA — ORIGINAL BATH BRANCH LAN AUDIT & TEST LOG
// ============================================================================

export type EspTask2Group = 'Management' | 'Bookings' | 'Excursion Guides' | 'Abbey Café';

export interface EspTask2VlanSpec {
  vlanId: 15 | 25 | 35 | 45;
  groupName: EspTask2Group;
  expectedDevices: string[];
}

export const ESP_TASK2_VLANS: EspTask2VlanSpec[] = [
  { vlanId: 15, groupName: 'Management', expectedDevices: ['PC-MGT-1', 'PC-MGT-2'] },
  { vlanId: 25, groupName: 'Bookings', expectedDevices: ['PC-BKG-1', 'PC-BKG-2'] },
  { vlanId: 35, groupName: 'Excursion Guides', expectedDevices: ['PC-GDE-1', 'WAP-GUIDES'] },
  { vlanId: 45, groupName: 'Abbey Café', expectedDevices: ['PC-CAFE-1'] },
];

export interface EspTask2PortDevice {
  portId: string;
  deviceName: string;
  roleLabel: string;
  initialVlanId: number;
  expectedVlanId: 15 | 25 | 35 | 45;
  faultDescription: string;
}

export const ESP_TASK2_SWITCH_PORTS: EspTask2PortDevice[] = [
  {
    portId: 'Fa0/1',
    deviceName: 'PC-MGT-1',
    roleLabel: 'Management Workstation 1 (PatelR)',
    initialVlanId: 1,
    expectedVlanId: 15,
    faultDescription: 'Left on default VLAN 1 instead of Management VLAN 15.',
  },
  {
    portId: 'Fa0/2',
    deviceName: 'PC-MGT-2',
    roleLabel: 'Management Workstation 2 (BatesL)',
    initialVlanId: 25,
    expectedVlanId: 15,
    faultDescription: 'Misassigned to Bookings VLAN 25 instead of Management VLAN 15.',
  },
  {
    portId: 'Fa0/3',
    deviceName: 'PC-BKG-1',
    roleLabel: 'Bookings Workstation 1 (NolanC)',
    initialVlanId: 25,
    expectedVlanId: 25,
    faultDescription: 'Already in Bookings VLAN 25 (verify and record as compliant).',
  },
  {
    portId: 'Fa0/4',
    deviceName: 'PC-BKG-2',
    roleLabel: 'Bookings Workstation 2 (FraserE)',
    initialVlanId: 1,
    expectedVlanId: 25,
    faultDescription: 'Left on default VLAN 1 instead of Bookings VLAN 25.',
  },
  {
    portId: 'Fa0/5',
    deviceName: 'PC-GDE-1',
    roleLabel: 'Excursion Guides Workstation (MeredithS / HoyleJ / KerrM)',
    initialVlanId: 45,
    expectedVlanId: 35,
    faultDescription: 'Cross-assigned to Abbey Café VLAN 45 instead of Excursion Guides VLAN 35.',
  },
  {
    portId: 'Fa0/6',
    deviceName: 'PC-CAFE-1',
    roleLabel: 'Abbey Café Workstation (DoyleA / GrantP)',
    initialVlanId: 1,
    expectedVlanId: 45,
    faultDescription: 'Left on default VLAN 1 instead of Abbey Café VLAN 45.',
  },
  {
    portId: 'Fa0/7',
    deviceName: 'WAP-GUIDES',
    roleLabel: 'Wireless Access Point (Staff Guide Tablets)',
    initialVlanId: 1,
    expectedVlanId: 35,
    faultDescription: 'WAP uplink left on default VLAN 1 instead of Excursion Guides VLAN 35.',
  },
];

export interface FtpPermissions {
  write: boolean;
  read: boolean;
  delete: boolean;
  rename: boolean;
  list: boolean;
}

export const ESP_TASK2_GROUP_FTP_RIGHTS: Record<EspTask2Group, FtpPermissions> = {
  Management: { write: true, read: true, delete: true, rename: true, list: true },
  Bookings: { write: true, read: true, delete: false, rename: true, list: true },
  'Excursion Guides': { write: false, read: true, delete: false, rename: false, list: true },
  'Abbey Café': { write: true, read: true, delete: false, rename: false, list: true },
};

export interface EspTask2StaffAccountSpec {
  id: string;
  realStaffName: string;
  group: EspTask2Group;
  initialUsername: string;
  initialGroupLabel: string;
  initialPerms: FtpPermissions;
}

export const ESP_TASK2_STAFF_ACCOUNTS: EspTask2StaffAccountSpec[] = [
  {
    id: 'st-patelr',
    realStaffName: 'PatelR',
    group: 'Management',
    initialUsername: 'PatelR',
    initialGroupLabel: 'Management',
    initialPerms: { write: true, read: true, delete: true, rename: true, list: true },
  },
  {
    id: 'st-doylea',
    realStaffName: 'DoyleA',
    group: 'Abbey Café',
    initialUsername: 'DoyleA',
    initialGroupLabel: 'AbbeyCafe',
    initialPerms: { write: true, read: true, delete: true, rename: true, list: true },
  },
  {
    id: 'st-merediths',
    realStaffName: 'MeredithS',
    group: 'Excursion Guides',
    initialUsername: 'MeredithS',
    initialGroupLabel: 'ExcursionGuides',
    initialPerms: { write: true, read: true, delete: false, rename: true, list: true },
  },
  {
    id: 'st-nolanc',
    realStaffName: 'NolanC',
    group: 'Bookings',
    initialUsername: 'NolanC',
    initialGroupLabel: 'Bookings',
    initialPerms: { write: true, read: true, delete: true, rename: true, list: true },
  },
  {
    id: 'st-hoylej',
    realStaffName: 'HoyleJ',
    group: 'Excursion Guides',
    initialUsername: 'HoyleJ',
    initialGroupLabel: 'ExcursionGuides',
    initialPerms: { write: true, read: true, delete: true, rename: false, list: true },
  },
  {
    id: 'st-batesl',
    realStaffName: 'BatesL',
    group: 'Management',
    initialUsername: 'BatesL',
    initialGroupLabel: 'Management',
    initialPerms: { write: true, read: true, delete: false, rename: true, list: true },
  },
  {
    id: 'st-frasere',
    realStaffName: 'FraserE',
    group: 'Bookings',
    initialUsername: 'FraserE',
    initialGroupLabel: 'Bookings',
    initialPerms: { write: false, read: true, delete: false, rename: false, list: true },
  },
  {
    id: 'st-kerrm',
    realStaffName: 'KerrM',
    group: 'Excursion Guides',
    initialUsername: 'KerrM',
    initialGroupLabel: 'ExcursionGuides',
    initialPerms: { write: false, read: true, delete: false, rename: true, list: true },
  },
  {
    id: 'st-grantp',
    realStaffName: 'GrantP',
    group: 'Abbey Café',
    initialUsername: 'GrantP',
    initialGroupLabel: 'AbbeyCafe',
    initialPerms: { write: true, read: true, delete: true, rename: false, list: true },
  },
];

// ============================================================================
// ESP TASK 3 DATA — BATH VISITOR INFORMATION HUB & ABBEY TERRACE CAFÉ
// ============================================================================

export interface EspTask3ZoneSpec {
  id: string;
  name: string;
  perimeter: 'internal' | 'external';
  devices: string[];
  riskContext: string;
  keyControlsToConsider: string[];
}

export const ESP_TASK3_PROCESS_STEPS: string[] = [
  'Arriving visitors wait in the Abbey Terrace Café covered outdoor courtyard until a bookings adviser is free.',
  'Visitors can order and pay for drinks/snacks by scanning table QR plaques, or have orders logged by staff on wireless tablets or at the Abbey Café POS till.',
  'Visitors can browse local heritage routes either through a table QR link or on the self-service Visitor Info Terminal.',
  'When called forward, the bookings adviser opens a customer record on Bookings PC 1 or 2 and saves it to the branch File Server.',
  'The adviser outlines regional heritage walks, transport options, and partner stays.',
  'The adviser records available dates, party age ranges, budget, and any mobility, medical, or dietary adjustments (potential UK GDPR Art. 9 Special Category data).',
  'Finally, the adviser compiles a tailored itinerary and completes the visitor’s bookings.',
];

export const ESP_TASK3_NETWORK_ZONES: EspTask3ZoneSpec[] = [
  {
    id: 'qr-codes',
    name: 'Abbey Terrace QR Ordering Tables (Outdoor Courtyard)',
    perimeter: 'internal',
    devices: ['5 Outdoor Table QR Plaques (Refreshment Ordering & Route Info)'],
    riskContext:
      'Mounted in a semi-public outdoor courtyard — exposed to malicious QR sticker tampering ("quishing") redirecting diners to spoofed card-capture pages.',
    keyControlsToConsider: [
      'Tamper-evident engraved/sealed acrylic QR plaques checked on every shift opening',
      'HTTPS-signed branded domain URLs with visible signage confirming the genuine web address',
    ],
  },
  {
    id: 'info-point',
    name: 'Self-Service Visitor Info Terminal (Kiosk)',
    perimeter: 'internal',
    devices: ['Visitor Info Terminal (Connected via WAP)'],
    riskContext:
      'Publicly accessible kiosk in the courtyard seating zone — vulnerable to USB malware injection, browser breakout to OS shell, shoulder surfing, or lateral probing into branch servers.',
    keyControlsToConsider: [
      'Single-app kiosk lockdown, physically/BIOS-disabled USB ports, isolated Public Kiosk VLAN',
      'Firewall ACLs blocking kiosk traffic from reaching File Server, Back-up Server & Bookings PCs',
    ],
  },
  {
    id: 'tablets-wap',
    name: 'Wireless Access Point & Bookings Tablets 1–2',
    perimeter: 'internal',
    devices: ['Branch WAP (Visitor Hub)', 'Bookings Tablet 1', 'Bookings Tablet 2'],
    riskContext:
      'Radio coverage extends across the outdoor courtyard into public walkways — exposed to passive eavesdropping, evil-twin AP spoofing, or physical tablet theft.',
    keyControlsToConsider: [
      'WPA2-Enterprise / WPA3-PSK AES with strict VLAN/SSID separation (Staff vs Public)',
      'MDM full-disk encryption, PIN/biometric screen timeout, remote wipe & RF transmit power tuning',
    ],
  },
  {
    id: 'cafe-till',
    name: 'Abbey Café POS Till & Card Processing',
    perimeter: 'internal',
    devices: ['Abbey Café Till (Wireless/LAN POS)'],
    riskContext:
      'Handles customer card payments — sharing a flat broadcast domain with public kiosks or visitor Wi-Fi violates PCI-DSS network segmentation.',
    keyControlsToConsider: [
      'Dedicated PCI-DSS isolated POS VLAN, end-to-end TLS payment gateway, wired Ethernet uplink where feasible',
      'Individual staff till logins, automatic session lock & physical tamper locks on till hardware',
    ],
  },
  {
    id: 'sales-pcs',
    name: 'Visitor Information Hub — Bookings PC 1 & Bookings PC 2',
    perimeter: 'internal',
    devices: ['Bookings PC 1', 'Bookings PC 2 (Wired to Core Switch)'],
    riskContext:
      'Process visitor PII, party ages, spend budgets, and medical/accessibility needs (UK GDPR Art. 9) within view of waiting customers.',
    keyControlsToConsider: [
      'Privacy screen filters, short idle auto-lock (2–5 min), MFA & least-privilege RBAC accounts',
      'Managed EDR/anti-malware, BitLocker full-disk encryption & blocked removable media',
    ],
  },
  {
    id: 'servers',
    name: 'File Server & Back-up Server Room',
    perimeter: 'internal',
    devices: ['File Server', 'Back-up Server (Wired to Core Switch)'],
    riskContext:
      'Central repository for visitor bookings, PII, and accessibility adjustments. Storing both primary and back-up servers inside the same room creates a single point of catastrophic loss (fire, theft, or ransomware).',
    keyControlsToConsider: [
      'Keypad/keycard-locked server room with access audit log, AES-256 encryption at rest & TLS in transit',
      '3-2-1 off-site immutable cloud back-up strategy & strict Server VLAN firewall ACLs',
    ],
  },
  {
    id: 'external-perimeter',
    name: 'External Perimeter & Outside Building Threats',
    perimeter: 'external',
    devices: ['Core Switch uplink to Branch WAN', 'Premises perimeter & Wi-Fi boundary'],
    riskContext:
      'External attackers outside the building could wardrive Wi-Fi bleed from the courtyard, deploy rogue SSIDs, probe public booking interfaces, or tailgate into comms/server rooms.',
    keyControlsToConsider: [
      'Stateful perimeter firewall + IDS/IPS and encrypted VPN for inter-branch WAN links',
      'Directional AP placement/power limits, 802.1X / switch port-security, CCTV & locked comms racks',
    ],
  },
];

// ============================================================================
// ESP TASK 4A & 4B DATA — PLANNED DURHAM BRANCH (VISITOR HUB & VIADUCT TEA ROOM)
// ============================================================================

export const ESP_TASK4_EXISTING_YORK_REQUIREMENTS: string[] = [
  'Divided into four departments/areas: Viaduct Tea Room, Management, Excursion Guides, and Bookings',
  'Contains staff PCs or portable devices in each area wired into a central branch switch',
  'Operates a File Server and a Back-up File Server for branch document storage',
  'Provides two wireless access points separating staff and visitor connectivity',
];

export const ESP_TASK4_NEW_YORK_REQUIREMENTS: string[] = [
  'Provide its own dedicated switch (DUR-HUB-SW1) connecting to: the existing central switch, a new Visitor Hub switch, 2 staff PCs in the Visitor Hub, 2 Public Visitor Terminals, and 4 tablets in the Viaduct Tea Room',
  'Prevent unauthorised devices from connecting physically or wirelessly',
  'Ensure a stateful firewall is enabled and actively defends against cyber threats',
  'Implement secure, non-overlapping private IP addressing',
  'Remain scalable for future Durham branch expansion',
];

export interface EspTask4aSwitchPortSpec {
  portId: string;
  expectedTarget: string;
  options: string[];
  expectedVlan: string;
  expectedPortSecurity: boolean;
  expectedShutdown: boolean;
}

export const ESP_TASK4A_SWITCH_PORTS: EspTask4aSwitchPortSpec[] = [
  {
    portId: 'Gi0/1',
    expectedTarget: 'Existing Central Switch (Trunk Uplink)',
    options: [
      'Existing Central Switch (Trunk Uplink)',
      'Unassigned / Spare',
      'Public Visitor Terminal 1',
    ],
    expectedVlan: 'Trunk (VLANs 15,25,35,45,55,65)',
    expectedPortSecurity: false,
    expectedShutdown: false,
  },
  {
    portId: 'Gi0/2',
    expectedTarget: 'New Visitor Hub Switch (Trunk Downlink)',
    options: [
      'New Visitor Hub Switch (Trunk Downlink)',
      'Viaduct Tea Room Tablet 1',
      'Unassigned / Spare',
    ],
    expectedVlan: 'Trunk (VLANs 55,65)',
    expectedPortSecurity: false,
    expectedShutdown: false,
  },
  {
    portId: 'Fa0/1–0/2',
    expectedTarget: '2 × Visitor Hub Staff PCs',
    options: [
      '2 × Visitor Hub Staff PCs',
      '2 × Public Visitor Terminals',
      'Unassigned / Spare',
    ],
    expectedVlan: 'VLAN 55 (Visitor Hub Staff)',
    expectedPortSecurity: true,
    expectedShutdown: false,
  },
  {
    portId: 'Fa0/3–0/4',
    expectedTarget: '2 × Public Visitor Terminals',
    options: [
      '2 × Public Visitor Terminals',
      '2 × Visitor Hub Staff PCs',
      '4 × Viaduct Tea Room Tablets (via WAP)',
    ],
    expectedVlan: 'VLAN 65 (Public Terminals)',
    expectedPortSecurity: true,
    expectedShutdown: false,
  },
  {
    portId: 'Fa0/5',
    expectedTarget: '4 × Viaduct Tea Room Tablets (Dedicated Staff WAP)',
    options: [
      '4 × Viaduct Tea Room Tablets (Dedicated Staff WAP)',
      'Existing Central Switch (Trunk Uplink)',
      'Unassigned / Spare',
    ],
    expectedVlan: 'VLAN 45 (Viaduct Tea Room)',
    expectedPortSecurity: true,
    expectedShutdown: false,
  },
  {
    portId: 'Fa0/6–0/24',
    expectedTarget: 'Reserved Scalable Spare Ports (Admin Shutdown)',
    options: [
      'Reserved Scalable Spare Ports (Admin Shutdown)',
      'Open Guest Ports (No Shutdown)',
      '2 × Public Visitor Terminals',
    ],
    expectedVlan: 'VLAN 999 (Parking / Unused)',
    expectedPortSecurity: false,
    expectedShutdown: true,
  },
];

export interface EspTask4aFirewallRuleOption {
  id: string;
  label: string;
  detail: string;
  isEssential: boolean;
  isDangerous?: boolean;
}

export const ESP_TASK4A_FIREWALL_RULES: EspTask4aFirewallRuleOption[] = [
  {
    id: 'fw-deny-kiosk-corp',
    label: 'DENY Public Visitor Terminals (VLAN 65) → Management, Bookings & File/Back-up Servers',
    detail: 'Stops public terminal breakout from probing internal staff workstations or visitor PII servers.',
    isEssential: true,
  },
  {
    id: 'fw-allow-hub-https',
    label: 'ALLOW Visitor Hub Staff PCs (VLAN 55) → File Server (HTTPS/SMB over TLS only)',
    detail: 'Least-privilege access allowing Visitor Hub advisers to store bookings securely.',
    isEssential: true,
  },
  {
    id: 'fw-isolate-rest',
    label: 'DENY Viaduct Tea Room Tablets (VLAN 45) → Management & Back-up Server; ALLOW POS/Order API (TCP 443)',
    detail: 'Segments hospitality tablets away from management and back-up infrastructure.',
    isEssential: true,
  },
  {
    id: 'fw-default-deny',
    label: 'Explicit DENY ANY ANY fallback at bottom of inbound & inter-VLAN ACLs (with logging)',
    detail: 'Zero-trust default posture blocking all unpermitted lateral or external traffic.',
    isEssential: true,
  },
  {
    id: 'fw-permit-any-trap',
    label: 'PERMIT IP ANY ANY across all Durham VLANs to simplify initial testing',
    detail: 'Over-permissive rule — completely undermines firewall segmentation!',
    isEssential: false,
    isDangerous: true,
  },
];

export const ESP_TASK4B_BASELINE_EVIDENCE = `DURHAM BRANCH TASK 4A — READ-ONLY EVIDENCE SNAPSHOT (BASELINE)
• Dedicated Switch (DUR-HUB-SW1): Connected via Gi0/1 trunk to Existing Central Switch and Gi0/2 trunk to Visitor Hub Switch; Fa0/1–0/2 assigned to 2 Visitor Hub Staff PCs (VLAN 55), Fa0/3–0/4 to 2 Public Visitor Terminals (VLAN 65), Fa0/5 to Viaduct Tea Room WAP serving 4 Tablets (VLAN 45); Fa0/6–0/24 parked in VLAN 999 and administratively shut down.
• Unauthorised Device Prevention: Switch port-security enabled (max 1 MAC, sticky learning, violation shutdown) on active access ports; unused ports shut down; WPA2-PSK AES enforced on Viaduct Tea Room WAP.
• Firewall Protection: Stateful firewall active with explicit inter-VLAN ACLs blocking VLAN 65 terminals and VLAN 45 tablets from Management/File/Back-up Servers, permitting only TCP 443 booking/order APIs, plus explicit DENY ANY ANY with logging.
• Secure IP Addressing & Scalability: Private RFC 1918 /24 subnets per VLAN (10.45.45.0/24 Viaduct Tea Room, 10.45.55.0/24 Visitor Hub Staff, 10.45.65.0/24 Public Terminals) with static server IPs, managed DHCP scopes, and 19 spare switch ports + /24 CIDR headroom (254 hosts/subnet) for future Durham branch expansion.`;
