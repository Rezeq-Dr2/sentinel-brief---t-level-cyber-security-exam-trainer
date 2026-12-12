export type YearGroup = 'year1' | 'year2';

export type McqDifficulty = 'foundation' | 'intermediate' | 'challenge';
export type McqSourceType = 'ai_document' | 'ai_prompt' | 'teacher_document' | 'manual';
export type McqQuizStatus = 'draft' | 'published' | 'closed';
export type McqManualOverride = 'none' | 'force_open' | 'force_closed';
export type McqScoringPolicy = 'highest' | 'latest' | 'average';
export type McqShowAnswersPolicy = 'immediate' | 'after_close' | 'score_only';

export interface McqQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: -1 | 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: McqDifficulty;
  topicTag: string;
  answerDetected?: boolean;
}

export interface McqQuiz {
  quizId: string;
  title: string;
  description: string;
  topic: string;
  yearGroup: YearGroup;
  sourceType: McqSourceType;
  status: McqQuizStatus;
  opensAtMs: number;
  closesAtMs: number;
  manualOverride: McqManualOverride;
  timeLimitMinutes: number | null;
  allowResubmission: boolean;
  maxAttempts: number; // 0 = unlimited when allowResubmission is true
  scoringPolicy: McqScoringPolicy;
  showAnswersPolicy: McqShowAnswersPolicy;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  serverGraded?: boolean;
  questions: McqQuestion[];
  createdByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface McqSubmission {
  submissionId: string;
  quizId: string;
  quizTitle: string;
  studentId: string;
  authUid: string;
  cohortLabel: string;
  yearGroup: YearGroup;
  attemptNumber: number;
  answers: Record<string, number>; // questionId -> canonical option index (0-3), -1 if unanswered
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  elapsedSeconds: number;
  autoSubmitted: boolean;
  submittedAtMs: number;
}

export interface McqLocalDraft {
  quizId: string;
  attemptNumber: number;
  startedAtMs: number;
  answers: Record<string, number>;
  flaggedIds: string[];
  currentIndex: number;
}

export const YEAR1_TOPIC_PRESETS = [
  'Networking Fundamentals & OSI/TCP-IP',
  'Security Threats, Malware & Social Engineering',
  'CIA Triad, Authentication & Access Control',
  'UK GDPR, DPA 2018 & Computer Misuse Act',
  'Digital Environments, Cloud & Virtualisation',
  'Hardware, Operating Systems & Troubleshooting',
  'Data Representation, Validation & Testing',
  'Business Context, SLAs & Digital Support Ethics',
  'CA7 7.1 Hardware & Physical Computers',
  'CA7 7.2 Operating Systems & Utilities',
  'CA7 7.3 Networks, OSI & Protocols',
  'CA7 7.4 Virtual Environments & Hypervisors',
  'CA7 7.5 Cloud Environments & Shared Responsibility',
  'CA7 7.6 Resilient Digital Environments & DR',
] as const;

/**
 * Built-in practice MCQ quiz available to Guest visitors previewing the Year 1 hub
 * so they can test-drive the timed MCQ runner and auto-grading without needing a Student ID.
 */
export function buildYear1GuestDemoQuiz(nowMs = Date.now()): McqQuiz {
  const oneHour = 60 * 60 * 1000;
  return {
    quizId: 'demo-y1-core-security',
    title: 'Year 1 Core Foundations — Sample Practice Quiz',
    description:
      'Try out the Year 1 auto-graded multiple-choice runner with 8 T-Level Digital Support & Security core questions.',
    topic: 'Core Digital Security & Networking',
    yearGroup: 'year1',
    sourceType: 'manual',
    status: 'published',
    opensAtMs: nowMs - oneHour,
    closesAtMs: nowMs + 7 * 24 * oneHour,
    manualOverride: 'force_open',
    timeLimitMinutes: 15,
    allowResubmission: true,
    maxAttempts: 0,
    scoringPolicy: 'highest',
    showAnswersPolicy: 'immediate',
    shuffleQuestions: false,
    shuffleOptions: true,
    createdByUid: 'demo',
    createdAtMs: nowMs - oneHour,
    updatedAtMs: nowMs - oneHour,
    questions: [
      {
        id: 'demo_q1',
        prompt:
          'Which pillar of the CIA Triad is primarily compromised when an attacker modifies payroll records on an internal finance server without authorisation?',
        options: ['Confidentiality', 'Integrity', 'Availability', 'Non-repudiation'],
        correctIndex: 1,
        explanation:
          'Integrity ensures data remains accurate, complete, and protected against unauthorised alteration.',
        difficulty: 'foundation',
        topicTag: 'CIA Triad',
      },
      {
        id: 'demo_q2',
        prompt:
          'At which layer of the OSI model does a standard managed network switch forward frames using MAC addresses?',
        options: [
          'Layer 1 — Physical',
          'Layer 2 — Data Link',
          'Layer 3 — Network',
          'Layer 4 — Transport',
        ],
        correctIndex: 1,
        explanation:
          'Switches operate primarily at Layer 2 (Data Link), inspecting source and destination MAC addresses to forward Ethernet frames.',
        difficulty: 'foundation',
        topicTag: 'OSI Model',
      },
      {
        id: 'demo_q3',
        prompt:
          'Under UK GDPR Article 33, within what maximum timeframe must an organisation normally report a notifiable personal data breach to the ICO after becoming aware of it?',
        options: ['12 hours', '24 hours', '72 hours', '14 days'],
        correctIndex: 2,
        explanation:
          'UK GDPR requires data controllers to notify the Information Commissioner’s Office without undue delay and, where feasible, within 72 hours.',
        difficulty: 'foundation',
        topicTag: 'UK GDPR',
      },
      {
        id: 'demo_q4',
        prompt:
          'A finance assistant receives an urgent email appearing to come from the Managing Director asking them to pay a new supplier immediately. Which specific social engineering attack is this?',
        options: ['Watering hole attack', 'Spear phishing / Whaling', 'DNS cache poisoning', 'ARP spoofing'],
        correctIndex: 1,
        explanation:
          'Targeted fraudulent emails impersonating senior executives (CEO fraud / whaling / spear phishing) aim to trick specific staff into authorising payments or disclosing credentials.',
        difficulty: 'intermediate',
        topicTag: 'Social Engineering',
      },
      {
        id: 'demo_q5',
        prompt:
          'Which combination represents genuine Multi-Factor Authentication (MFA) using two distinct authentication factors?',
        options: [
          'A password and a memorable PIN',
          'A passphrase and an authenticator app time-based code (TOTP)',
          'Two separate security questions',
          'A username and a password',
        ],
        correctIndex: 1,
        explanation:
          'MFA requires at least two different factor categories: a passphrase (something you know) combined with an authenticator app on a registered device (something you have).',
        difficulty: 'intermediate',
        topicTag: 'Access Control',
      },
      {
        id: 'demo_q6',
        prompt:
          'Why should network administrators replace Telnet (TCP port 23) with SSH (TCP port 22) when remotely managing switches and routers?',
        options: [
          'SSH automatically assigns IP addresses via DHCP',
          'Telnet transmits credentials and commands in plaintext whereas SSH encrypts the session',
          'SSH operates at Layer 1 and bypasses firewall rules',
          'Telnet only supports IPv6 addresses',
        ],
        correctIndex: 1,
        explanation:
          'Telnet sends login credentials and CLI commands unencrypted over the network, allowing eavesdroppers to capture admin passwords; SSH encrypts all traffic.',
        difficulty: 'intermediate',
        topicTag: 'Secure Protocols',
      },
      {
        id: 'demo_q7',
        prompt:
          'Which UK legislation specifically makes unauthorised access to computer material (such as logging into a colleague’s account without permission) a criminal offence?',
        options: [
          'Computer Misuse Act 1990',
          'Freedom of Information Act 2000',
          'Copyright, Designs and Patents Act 1988',
          'Consumer Rights Act 2015',
        ],
        correctIndex: 0,
        explanation:
          'Section 1 of the Computer Misuse Act 1990 criminalises unauthorised access to computer material, with Sections 2 and 3 covering further intent and unauthorised impairment.',
        difficulty: 'foundation',
        topicTag: 'UK Legislation',
      },
      {
        id: 'demo_q8',
        prompt:
          'A small college places visitor Wi-Fi laptops on VLAN 40 and staff workstations on VLAN 10 with an inter-VLAN ACL blocking traffic from VLAN 40 to VLAN 10. What primary security objective does this achieve?',
        options: [
          'Eliminating the need for endpoint antivirus on staff laptops',
          'Network segmentation that prevents lateral movement from untrusted guest devices',
          'Increasing wireless signal range across campus buildings',
          'Automatically backing up staff documents to offsite storage',
        ],
        correctIndex: 1,
        explanation:
          'VLAN segmentation combined with access control lists isolates untrusted visitor traffic from internal staff systems, containing potential lateral movement.',
        difficulty: 'challenge',
        topicTag: 'Network Segmentation',
      },
    ],
  };
}
