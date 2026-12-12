export type GameScreenState =
  | 'title'
  | 'playing'
  | 'paused'
  | 'replay'
  | 'gameover'
  | 'examiner'
  | 'task1-design'
  | 'task2-mock'
  | 'task3-mock'
  | 'esp-mosey'
  | 'mcq-runner'
  | 'ca7-sim-lab';

export type GameMode = 'study' | 'mock';

export type ResponseFormat = 'guided' | 'written';

export type ScenarioTier = 'drill' | 'exam';

export type ExamTimerPreset = 900 | 3600 | 10800 | 18000;

export type TaskPhase = '1a' | '1b' | '1c';

export type CiaPillar = 'Confidentiality' | 'Integrity' | 'Availability';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ControlCategory = 'Technical' | 'Administrative' | 'Physical';

export type ControlFunction = 'Preventative' | 'Detective' | 'Corrective' | 'Deterrent';

export type TLevelGrade = 'Distinction' | 'Merit' | 'Pass' | 'Working Towards Pass';

export type TLevelBand = 0 | 1 | 2 | 3;

export type NodeKind =
  | 'firewall'
  | 'server'
  | 'database'
  | 'workstation'
  | 'vpn'
  | 'physical'
  | 'ot_device';

export interface EvidenceArtifact {
  title: string;
  source: string;
  format: 'terminal' | 'config' | 'memo' | 'audit_log';
  content: string;
}

export interface JustificationOption {
  id: string;
  text: string;
  band: 1 | 2 | 3;
  examinerNote: string;
}

export interface RemediationControl {
  id: string;
  name: string;
  category: ControlCategory;
  controlFunction: ControlFunction;
  cost: number;
  frameworkRef: string;
  summary: string;
  /** IDs of vulnerable nodes this control effectively mitigates */
  mitigatesNodeIds: string[];
  /** Risk score points reduced (out of 25) when matched to a suitable vulnerability */
  riskReduction: number;
  /** Whether this control is a budget trap / disproportionate for an SME */
  isOverkillTrap?: boolean;
  trapReason?: string;
}

export interface VulnerabilitySpec {
  id: string;
  shortTitle: string;
  vulnerabilityType: string;
  ciaPillar: CiaPillar;
  threatVector: string;
  examiner1aExplanation: string;
  /** Task 1b benchmark */
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  complianceDriver: string;
  examiner1bExplanation: string;
  /** Task 1c benchmark */
  recommendedControlIds: string[];
  justifications: JustificationOption[];
}

export interface NetworkNode {
  id: string;
  name: string;
  assetRole: string;
  ipOrZone: string;
  kind: NodeKind;
  /** Percentage positions on the 2D topology canvas (0-100) */
  x: number;
  y: number;
  connectedTo: string[];
  evidence: EvidenceArtifact;
  /** Null if this node is properly secured (a compliant check / red herring) */
  vulnerability: VulnerabilitySpec | null;
  compliantExplanation?: string;
}

export interface CasePackDocument {
  id: string;
  title: string;
  docType: 'brief' | 'email' | 'policy' | 'register';
  badge: string;
  subtitle: string;
  content: string;
}

export interface Scenario {
  id: string;
  title: string;
  companyName: string;
  sector: string;
  location: string;
  staffCount: number;
  budgetGbp: number;
  timeLimitSeconds: number;
  difficulty: 'Standard' | 'Intermediate' | 'Advanced' | 'Exam-Scale';
  tier?: ScenarioTier;
  recommendedMinutes?: number;
  imagePath: string;
  regulatoryContext: string[];
  briefSummary: string;
  clientObjective: string;
  casePack?: CasePackDocument[];
  nodes: NetworkNode[];
  vulnerabilityTypeOptions: string[];
  threatVectorOptions: string[];
  complianceDriverOptions: string[];
  controlCatalog: RemediationControl[];
}

export interface RubricCriterionResult {
  id: string;
  label: string;
  met: boolean;
  hint: string;
}

export interface WrittenEvaluationResult {
  band: 1 | 2 | 3;
  criteria: RubricCriterionResult[];
  matchedCount: number;
  totalCount: number;
  summaryFeedback: string;
}

export interface Task1aSubmission {
  nodeId: string;
  flaggedAsVulnerable: boolean;
  vulnerabilityType?: string;
  ciaPillar?: CiaPillar;
  threatVector?: string;
  citedLineText?: string;
  evidenceBonusPoints?: number;
  pointsEarned: number;
  maxPoints: number;
  isExact: boolean;
  feedback: string;
}

export interface Task1bSubmission {
  nodeId: string;
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  complianceDriver: string;
  writtenRationale?: string;
  writtenBand?: 1 | 2 | 3;
  pointsEarned: number;
  maxPoints: number;
  manhattanError: number;
  complianceMatch: boolean;
  feedback: string;
}

export interface Task1cSubmission {
  nodeId: string;
  controlId: string;
  justificationId: string;
  writtenJustification?: string;
  cost: number;
  inherentRisk: number;
  residualRisk: number;
  pointsEarned: number;
  maxPoints: number;
  controlFit: 'optimal' | 'partial' | 'mismatch';
  justificationBand: 1 | 2 | 3;
  feedback: string;
}

export interface BoardroomPushbackSubmission {
  scenarioId: string;
  responseFormat: ResponseFormat;
  selectedOptionId?: string;
  writtenResponse?: string;
  band: 1 | 2 | 3;
  bonusPoints: number;
  maxBonusPoints: number;
  executiveReply: string;
}

export interface PerformanceOutcomeScores {
  po1: number; // Apply procedures and controls (0-100)
  po2: number; // Propose remediation advice for risk assessment (0-100)
  po3: number; // Discover, evaluate, and apply standards & legislation (0-100)
}

export interface ExtendedDeliverableSectionResult {
  id: 'executiveSummary' | 'phasedRoadmap' | 'testingAndDr';
  title: string;
  text: string;
  wordCount: number;
  band: 1 | 2 | 3;
  pointsEarned: number;
  maxPoints: number;
  feedback: string;
}

export interface ExtendedDeliverablesSubmission {
  executiveSummary: ExtendedDeliverableSectionResult;
  phasedRoadmap: ExtendedDeliverableSectionResult;
  testingAndDr: ExtendedDeliverableSectionResult;
  totalPoints: number;
  maxPoints: number;
  overallBand: TLevelBand;
}

export interface PacketLabSubmission {
  scenarioId: string;
  objectivesMetCount: number;
  totalObjectives: number;
  probesPassedCount: number;
  totalProbes: number;
  pointsEarned: number;
  maxPoints: number;
  percent: number;
  band: TLevelBand;
  totalCommandsRun: number;
  commandTranscript: string[];
  objectiveSummaries: {
    title: string;
    deviceHostname: string;
    met: boolean;
    detail: string;
  }[];
}

export interface FinalExamReport {
  scenarioId: string;
  scenarioTitle: string;
  mode: GameMode;
  responseFormat?: ResponseFormat;
  totalPoints: number;
  maxPoints: number;
  overallPercent: number;
  grade: TLevelGrade;
  task1aPercent: number;
  task1aBand: TLevelBand;
  task1bPercent: number;
  task1bBand: TLevelBand;
  task1cPercent: number;
  task1cBand: TLevelBand;
  budgetSpent: number;
  budgetLimit: number;
  averageInherentRisk: number;
  averageResidualRisk: number;
  elapsedSeconds: number;
  evidenceBonusPoints?: number;
  pushbackBonusPoints?: number;
  packetLabPoints?: number;
  packetLabMax?: number;
  packetLabBand?: TLevelBand;
  extendedDeliverablesPoints?: number;
  extendedDeliverablesMax?: number;
  extendedDeliverablesBand?: TLevelBand;
  attacksBlocked?: number;
  totalAttacks?: number;
  simulatedLossGbp?: number;
  poScores: PerformanceOutcomeScores;
  strengths: string[];
  improvements: string[];
}

export interface SavedScenarioProgress {
  bestPercent: number;
  bestGrade: TLevelGrade;
  attempts: number;
  lastPlayedIso: string;
}

export interface SavedExamDraft {
  scenarioId: string;
  mode: GameMode;
  responseFormat: ResponseFormat;
  timerLimitSeconds: number;
  phase: TaskPhase;
  highestUnlockedPhase: TaskPhase;
  elapsedSeconds: number;
  task1a: Record<string, Task1aSubmission>;
  task1b: Record<string, Task1bSubmission>;
  task1c: Record<string, Task1cSubmission>;
  pushback: BoardroomPushbackSubmission | null;
  pushbackTriggered: boolean;
  deliverableDrafts: {
    executiveSummary: string;
    phasedRoadmap: string;
    testingAndDr: string;
  };
  deliverablesSubmission: ExtendedDeliverablesSubmission | null;
  packetLabCommandsByDevice?: Record<string, string[]>;
  updatedAtIso: string;
}
