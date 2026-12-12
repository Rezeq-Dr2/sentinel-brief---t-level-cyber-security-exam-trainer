import {
  BoardroomPushbackSubmission,
  CiaPillar,
  ExtendedDeliverablesSubmission,
  FinalExamReport,
  GameMode,
  NetworkNode,
  PacketLabSubmission,
  RemediationControl,
  ResponseFormat,
  RiskLevel,
  Scenario,
  Task1aSubmission,
  Task1bSubmission,
  Task1cSubmission,
  TLevelBand,
  TLevelGrade,
} from './types';
import { simulateRedTeamAttacks } from './redTeamSimulation';

export function calculateRiskScore(likelihood: number, impact: number): number {
  const clampedL = Math.max(1, Math.min(5, Math.round(likelihood)));
  const clampedI = Math.max(1, Math.min(5, Math.round(impact)));
  return clampedL * clampedI;
}

export function getRiskLevel(score: number): RiskLevel {
  if (score >= 16) return 'Critical';
  if (score >= 10) return 'High';
  if (score >= 5) return 'Medium';
  return 'Low';
}

export function getBestFitBand(percent: number): TLevelBand {
  if (percent >= 80) return 3;
  if (percent >= 60) return 2;
  if (percent >= 40) return 1;
  return 0;
}

export function getTLevelGrade(percent: number): TLevelGrade {
  if (percent >= 80) return 'Distinction';
  if (percent >= 62) return 'Merit';
  if (percent >= 45) return 'Pass';
  return 'Working Towards Pass';
}

export function formatTimeRemaining(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe >= 3600) {
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCurrencyGbp(amount: number): string {
  return `£${Math.round(amount).toLocaleString('en-GB')}`;
}

/**
 * Evaluate a student's Task 1a inspection decision on a single network/facility node.
 * - Vulnerable nodes are worth 30 points (12 vuln type + 9 CIA pillar + 9 threat vector).
 * - Compliant nodes are worth 20 points (20 for accurate verification, 0 for false-positive flagging).
 */
export function evaluateTask1aNode(
  node: NetworkNode,
  input: {
    flaggedAsVulnerable: boolean;
    vulnerabilityType?: string;
    ciaPillar?: CiaPillar;
    threatVector?: string;
    citedLineText?: string;
    isSmokingGun?: boolean;
  }
): Task1aSubmission {
  const isActuallyVulnerable = node.vulnerability !== null;

  if (!isActuallyVulnerable) {
    const maxPoints = 20;
    if (!input.flaggedAsVulnerable) {
      return {
        nodeId: node.id,
        flaggedAsVulnerable: false,
        citedLineText: input.citedLineText,
        evidenceBonusPoints: 0,
        pointsEarned: maxPoints,
        maxPoints,
        isExact: true,
        feedback: `Accurate verification! ${node.compliantExplanation ?? 'This asset is properly hardened and needs no remediation.'}`,
      };
    }
    return {
      nodeId: node.id,
      flaggedAsVulnerable: true,
      vulnerabilityType: input.vulnerabilityType,
      ciaPillar: input.ciaPillar,
      threatVector: input.threatVector,
      citedLineText: input.citedLineText,
      evidenceBonusPoints: 0,
      pointsEarned: 0,
      maxPoints,
      isExact: false,
      feedback: `False positive: ${node.name} is actually compliant. ${node.compliantExplanation ?? 'Check the audit log carefully before flagging secure controls.'}`,
    };
  }

  const vuln = node.vulnerability!;
  const maxPoints = 30;

  if (!input.flaggedAsVulnerable) {
    return {
      nodeId: node.id,
      flaggedAsVulnerable: false,
      citedLineText: input.citedLineText,
      evidenceBonusPoints: 0,
      pointsEarned: 0,
      maxPoints,
      isExact: false,
      feedback: `Missed vulnerability! ${vuln.shortTitle}: ${vuln.examiner1aExplanation}`,
    };
  }

  let points = 0;
  const misses: string[] = [];

  if (input.vulnerabilityType === vuln.vulnerabilityType) {
    points += 12;
  } else {
    misses.push(`Vulnerability is "${vuln.vulnerabilityType}"`);
  }

  if (input.ciaPillar === vuln.ciaPillar) {
    points += 9;
  } else {
    misses.push(`Primary CIA pillar is ${vuln.ciaPillar}`);
  }

  if (input.threatVector === vuln.threatVector) {
    points += 9;
  } else {
    misses.push(`Threat vector is "${vuln.threatVector}"`);
  }

  const evidenceBonusPoints = input.isSmokingGun ? 5 : 0;
  const isExact = points === maxPoints;
  const citeNote = input.isSmokingGun
    ? ' Evidence Sleuth Bonus (+5 pts): smoking-gun log line accurately cited!'
    : '';
  const feedback = isExact
    ? `Band 3 identification! ${vuln.examiner1aExplanation}${citeNote}`
    : `Vulnerability spotted, with calibration notes: ${misses.join(' · ')}. ${vuln.examiner1aExplanation}${citeNote}`;

  return {
    nodeId: node.id,
    flaggedAsVulnerable: true,
    vulnerabilityType: input.vulnerabilityType,
    ciaPillar: input.ciaPillar,
    threatVector: input.threatVector,
    citedLineText: input.citedLineText,
    evidenceBonusPoints,
    pointsEarned: points,
    maxPoints,
    isExact,
    feedback,
  };
}

/**
 * Evaluate a student's Task 1b 5x5 risk matrix rating + compliance driver for a vulnerable node.
 * Worth 30 points total (20 for Likelihood x Impact placement + 10 for Compliance Driver).
 */
export function evaluateTask1bRisk(
  node: NetworkNode,
  input: {
    likelihood: 1 | 2 | 3 | 4 | 5;
    impact: 1 | 2 | 3 | 4 | 5;
    complianceDriver: string;
    writtenRationale?: string;
    writtenBand?: 1 | 2 | 3;
    writtenFeedback?: string;
  }
): Task1bSubmission {
  const vuln = node.vulnerability;
  if (!vuln) {
    throw new Error(`Node ${node.id} does not have a vulnerability to evaluate in Task 1b.`);
  }

  const maxPoints = 30;
  const manhattanError =
    Math.abs(input.likelihood - vuln.likelihood) + Math.abs(input.impact - vuln.impact);

  let matrixPoints = 2;
  if (manhattanError === 0) matrixPoints = 20;
  else if (manhattanError === 1) matrixPoints = 15;
  else if (manhattanError === 2) matrixPoints = 9;

  const complianceMatch = input.complianceDriver === vuln.complianceDriver;
  const compliancePoints = complianceMatch ? 10 : 0;
  const pointsEarned = matrixPoints + compliancePoints;

  const expectedScore = calculateRiskScore(vuln.likelihood, vuln.impact);
  const expectedLevel = getRiskLevel(expectedScore);
  const studentScore = calculateRiskScore(input.likelihood, input.impact);

  let prefix: string;
  if (manhattanError === 0 && complianceMatch) {
    prefix = `Exact examiner benchmark (${vuln.likelihood}×${vuln.impact} = ${expectedScore} ${expectedLevel}) with precise compliance linkage.`;
  } else if (manhattanError <= 1) {
    prefix = `Close risk calibration (your ${studentScore} vs benchmark ${vuln.likelihood}×${vuln.impact} = ${expectedScore} ${expectedLevel}).`;
  } else {
    prefix = `Risk calibration gap: you plotted ${input.likelihood}×${input.impact} (${studentScore}), while examiner benchmark is ${vuln.likelihood}×${vuln.impact} (${expectedScore} ${expectedLevel}).`;
  }

  const complianceNote = complianceMatch
    ? ''
    : ` Primary compliance driver: ${vuln.complianceDriver}.`;

  const writtenNote = input.writtenFeedback ? ` ${input.writtenFeedback}` : '';

  return {
    nodeId: node.id,
    likelihood: input.likelihood,
    impact: input.impact,
    complianceDriver: input.complianceDriver,
    writtenRationale: input.writtenRationale,
    writtenBand: input.writtenBand,
    pointsEarned,
    maxPoints,
    manhattanError,
    complianceMatch,
    feedback: `${prefix}${complianceNote} ${vuln.examiner1bExplanation}${writtenNote}`,
  };
}

/**
 * Evaluate a student's Task 1c Remediation Control deployment and Justification quality.
 * Worth 40 points total (22 for Control Suitability & Proportionality + 18 for Justification Band).
 */
export function evaluateTask1cDeployment(
  node: NetworkNode,
  control: RemediationControl,
  justificationId: string,
  remainingBudgetBefore: number,
  writtenOverride?: {
    text: string;
    band: 1 | 2 | 3;
    feedback: string;
  }
): Task1cSubmission {
  const vuln = node.vulnerability;
  if (!vuln) {
    throw new Error(`Node ${node.id} does not have a vulnerability for Task 1c.`);
  }

  if (control.cost > remainingBudgetBefore) {
    throw new Error(
      `Control "${control.name}" (£${control.cost}) exceeds remaining budget (£${remainingBudgetBefore}).`
    );
  }

  const maxPoints = 40;
  const inherentRisk = calculateRiskScore(vuln.likelihood, vuln.impact);
  const isRecommended = vuln.recommendedControlIds.includes(control.id);
  const mitigatesThisNode = control.mitigatesNodeIds.includes(node.id);

  let controlFit: 'optimal' | 'partial' | 'mismatch';
  let controlPoints: number;
  let effectiveReduction: number;

  if (isRecommended && !control.isOverkillTrap) {
    controlFit = 'optimal';
    controlPoints = 22;
    effectiveReduction = control.riskReduction;
  } else if (mitigatesThisNode && control.isOverkillTrap) {
    controlFit = 'partial';
    controlPoints = 9;
    effectiveReduction = Math.min(control.riskReduction, 6);
  } else if (mitigatesThisNode) {
    controlFit = 'partial';
    controlPoints = 13;
    effectiveReduction = Math.min(control.riskReduction, 8);
  } else {
    controlFit = 'mismatch';
    controlPoints = 2;
    effectiveReduction = 1;
  }

  const residualRisk = Math.max(1, inherentRisk - effectiveReduction);

  const justification =
    vuln.justifications.find((j) => j.id === justificationId) ?? vuln.justifications[0];
  const justificationBand: 1 | 2 | 3 = writtenOverride ? writtenOverride.band : justification.band;
  const justificationPoints = justificationBand === 3 ? 18 : justificationBand === 2 ? 12 : 5;
  const justificationNote = writtenOverride ? writtenOverride.feedback : justification.examinerNote;

  const pointsEarned = controlPoints + justificationPoints;

  let controlNote: string;
  if (controlFit === 'optimal') {
    controlNote = `Proportionate Band 3 control deployed (${control.category} · ${control.controlFunction}), cutting risk from ${inherentRisk} to ${residualRisk}.`;
  } else if (control.isOverkillTrap) {
    controlNote = `${control.trapReason ?? 'This control is disproportionate to the SME budget.'} Risk reduced only from ${inherentRisk} to ${residualRisk}.`;
  } else {
    controlNote = `Control mismatch: "${control.name}" does not directly remediate ${vuln.shortTitle}. Risk remains elevated at ${residualRisk}.`;
  }

  return {
    nodeId: node.id,
    controlId: control.id,
    justificationId: writtenOverride ? 'written-response' : justification.id,
    writtenJustification: writtenOverride?.text,
    cost: control.cost,
    inherentRisk,
    residualRisk,
    pointsEarned,
    maxPoints,
    controlFit,
    justificationBand,
    feedback: `${controlNote} ${justificationNote}`,
  };
}

export function calculateRemainingBudget(
  budgetLimit: number,
  task1cSubmissions: Record<string, Task1cSubmission>
): number {
  const spent = Object.values(task1cSubmissions).reduce((sum, s) => sum + s.cost, 0);
  return Math.max(0, budgetLimit - spent);
}

/**
 * Compile the full end-of-mock Examiner Debrief & T-Level Banding Report.
 */
export function calculateFinalReport(params: {
  scenario: Scenario;
  mode: GameMode;
  responseFormat?: ResponseFormat;
  task1a: Record<string, Task1aSubmission>;
  task1b: Record<string, Task1bSubmission>;
  task1c: Record<string, Task1cSubmission>;
  pushback?: BoardroomPushbackSubmission | null;
  packetLab?: PacketLabSubmission | null;
  extendedDeliverables?: ExtendedDeliverablesSubmission | null;
  elapsedSeconds: number;
}): FinalExamReport {
  const {
    scenario,
    mode,
    responseFormat,
    task1a,
    task1b,
    task1c,
    pushback,
    packetLab,
    extendedDeliverables,
    elapsedSeconds,
  } = params;

  const vulnNodes = scenario.nodes.filter((n) => n.vulnerability !== null);

  // Task 1a Totals
  const max1a = scenario.nodes.reduce((sum, n) => sum + (n.vulnerability ? 30 : 20), 0);
  const earned1a = Object.values(task1a).reduce((sum, s) => sum + s.pointsEarned, 0);
  const task1aPercent = max1a > 0 ? Math.round((earned1a / max1a) * 100) : 0;

  // Task 1b Totals
  const max1b = vulnNodes.length * 30;
  const earned1b = Object.values(task1b).reduce((sum, s) => sum + s.pointsEarned, 0);
  const task1bPercent = max1b > 0 ? Math.round((earned1b / max1b) * 100) : 0;

  // Task 1c Totals
  const max1c = vulnNodes.length * 40;
  const earned1c = Object.values(task1c).reduce((sum, s) => sum + s.pointsEarned, 0);
  const task1cPercent = max1c > 0 ? Math.round((earned1c / max1c) * 100) : 0;

  const delivEarned = extendedDeliverables?.totalPoints ?? 0;
  const delivMax = extendedDeliverables?.maxPoints ?? 0;

  const labEarned = packetLab?.pointsEarned ?? 0;
  const labMax = packetLab?.maxPoints ?? 0;

  const totalPoints = earned1a + earned1b + earned1c + labEarned + delivEarned;
  const maxPoints = max1a + max1b + max1c + labMax + delivMax;
  const overallPercent = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;

  const task1aBand = getBestFitBand(task1aPercent);
  const task1bBand = getBestFitBand(task1bPercent);
  const task1cBand = getBestFitBand(task1cPercent);
  const grade = getTLevelGrade(overallPercent);

  const budgetSpent = Object.values(task1c).reduce((sum, s) => sum + s.cost, 0);

  const inherentRisks = vulnNodes.map((n) =>
    calculateRiskScore(n.vulnerability!.likelihood, n.vulnerability!.impact)
  );
  const averageInherentRisk =
    inherentRisks.length > 0
      ? Number((inherentRisks.reduce((a, b) => a + b, 0) / inherentRisks.length).toFixed(1))
      : 0;

  const residualRisks = vulnNodes.map((n) => {
    const sub = task1c[n.id];
    return sub
      ? sub.residualRisk
      : calculateRiskScore(n.vulnerability!.likelihood, n.vulnerability!.impact);
  });
  const averageResidualRisk =
    residualRisks.length > 0
      ? Number((residualRisks.reduce((a, b) => a + b, 0) / residualRisks.length).toFixed(1))
      : 0;

  // Performance Outcomes mapping (authentic T-Level Cyber Security OS PO1, PO2, PO3)
  const complianceHits = Object.values(task1b).filter((s) => s.complianceMatch).length;
  const complianceRate = vulnNodes.length > 0 ? (complianceHits / vulnNodes.length) * 100 : 0;
  const band3Justifications = Object.values(task1c).filter((s) => s.justificationBand === 3).length;
  const justRate = vulnNodes.length > 0 ? (band3Justifications / vulnNodes.length) * 100 : 0;

  const po1 = packetLab
    ? Math.round(task1aPercent * 0.4 + task1cPercent * 0.3 + packetLab.percent * 0.3)
    : Math.round(task1aPercent * 0.55 + task1cPercent * 0.45);
  const po2 = Math.round(task1bPercent * 0.5 + task1cPercent * 0.5);
  const po3 = Math.round(complianceRate * 0.55 + justRate * 0.45);

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (task1aPercent >= 80) {
    strengths.push(
      'Strong Task 1a scoping: accurately distinguished real vulnerabilities from compliant controls with precise CIA triad mapping.'
    );
  } else {
    const falsePositives = Object.values(task1a).filter((s) => {
      const node = scenario.nodes.find((n) => n.id === s.nodeId);
      return node && !node.vulnerability && s.flaggedAsVulnerable;
    }).length;
    if (falsePositives > 0) {
      improvements.push(
        `Task 1a false positives (${falsePositives}): verify compliant evidence logs carefully before flagging secure assets.`
      );
    } else {
      improvements.push(
        'Task 1a precision: double-check the primary CIA pillar and exact threat vector against each log artifact.'
      );
    }
  }

  if (task1bPercent >= 80) {
    strengths.push(
      'Well-calibrated 5×5 risk scoring in Task 1b with accurate UK legislative and regulatory impact drivers.'
    );
  } else {
    improvements.push(
      'Task 1b calibration: weigh internet exposure & active attacks heavily for Likelihood, and Special Category/SLA penalties for Impact.'
    );
  }

  if (task1cPercent >= 80) {
    strengths.push(
      `Proportionate Task 1c remediation: reduced average risk from ${averageInherentRisk} to ${averageResidualRisk} while staying inside the ${formatCurrencyGbp(scenario.budgetGbp)} budget.`
    );
  } else {
    improvements.push(
      'Task 1c Distinction writing: select cost-effective NCSC Cyber Essentials controls and link each justification to mechanism, CIA pillar, and UK legislation.'
    );
  }

  if (packetLab) {
    if (packetLab.percent >= 80) {
      strengths.push(
        `Strong Practical Network & CLI Lab execution (${packetLab.objectivesMetCount}/${packetLab.totalObjectives} Cisco IOS hardening tasks verified; ${packetLab.probesPassedCount}/${packetLab.totalProbes} packet probes passing).`
      );
    } else {
      improvements.push(
        `Practical Network & CLI Lab (${packetLab.objectivesMetCount}/${packetLab.totalObjectives} verified): practise Cisco IOS ACLs, VLAN segmentation, SSHv2 hardening, and "wr" config saves before verifying packet flows.`
      );
    }
  }

  if (strengths.length === 0) {
    strengths.push(
      'Completed all three Occupational Specialism stages (1a, 1b, and 1c) end-to-end under structured exam workflow.'
    );
  }

  const evidenceBonusPoints = Object.values(task1a).reduce(
    (sum, s) => sum + (s.evidenceBonusPoints ?? 0),
    0
  );
  const pushbackBonusPoints = pushback?.bonusPoints ?? 0;
  const redTeamSummary = simulateRedTeamAttacks(scenario, task1c);

  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    mode,
    responseFormat: responseFormat ?? 'guided',
    totalPoints,
    maxPoints,
    overallPercent,
    grade,
    task1aPercent,
    task1aBand,
    task1bPercent,
    task1bBand,
    task1cPercent,
    task1cBand,
    budgetSpent,
    budgetLimit: scenario.budgetGbp,
    averageInherentRisk,
    averageResidualRisk,
    elapsedSeconds,
    evidenceBonusPoints,
    pushbackBonusPoints,
    packetLabPoints: packetLab?.pointsEarned,
    packetLabMax: packetLab?.maxPoints,
    packetLabBand: packetLab?.band,
    extendedDeliverablesPoints: extendedDeliverables?.totalPoints,
    extendedDeliverablesMax: extendedDeliverables?.maxPoints,
    extendedDeliverablesBand: extendedDeliverables?.overallBand,
    attacksBlocked: redTeamSummary.blockedCount,
    totalAttacks: redTeamSummary.waves.length,
    simulatedLossGbp: redTeamSummary.totalEstimatedLossGbp,
    poScores: { po1, po2, po3 },
    strengths,
    improvements,
  };
}
