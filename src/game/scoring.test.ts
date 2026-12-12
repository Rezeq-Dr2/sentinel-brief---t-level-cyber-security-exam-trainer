import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from './scenarios';
import {
  calculateFinalReport,
  calculateRemainingBudget,
  calculateRiskScore,
  evaluateTask1aNode,
  evaluateTask1bRisk,
  evaluateTask1cDeployment,
  formatCurrencyGbp,
  formatTimeRemaining,
  getBestFitBand,
  getRiskLevel,
  getTLevelGrade,
} from './scoring';
import { Task1aSubmission, Task1bSubmission, Task1cSubmission } from './types';

test('risk matrix score and level thresholds follow standard 5x5 grid', () => {
  assert.equal(calculateRiskScore(1, 1), 1);
  assert.equal(getRiskLevel(4), 'Low');
  assert.equal(getRiskLevel(5), 'Medium');
  assert.equal(getRiskLevel(9), 'Medium');
  assert.equal(getRiskLevel(10), 'High');
  assert.equal(getRiskLevel(15), 'High');
  assert.equal(getRiskLevel(16), 'Critical');
  assert.equal(calculateRiskScore(5, 5), 25);
  assert.equal(getRiskLevel(25), 'Critical');
});

test('best-fit bands and T-Level grades map accurately across boundaries', () => {
  assert.equal(getBestFitBand(95), 3);
  assert.equal(getBestFitBand(80), 3);
  assert.equal(getBestFitBand(79), 2);
  assert.equal(getBestFitBand(60), 2);
  assert.equal(getBestFitBand(40), 1);
  assert.equal(getBestFitBand(39), 0);

  assert.equal(getTLevelGrade(85), 'Distinction');
  assert.equal(getTLevelGrade(70), 'Merit');
  assert.equal(getTLevelGrade(50), 'Pass');
  assert.equal(getTLevelGrade(30), 'Working Towards Pass');
});

test('formatters produce clean MM:SS and HH:MM:SS timers and GBP strings', () => {
  assert.equal(formatTimeRemaining(900), '15:00');
  assert.equal(formatTimeRemaining(65), '01:05');
  assert.equal(formatTimeRemaining(-5), '00:00');
  assert.equal(formatTimeRemaining(10800), '03:00:00');
  assert.equal(formatTimeRemaining(18000), '05:00:00');
  assert.equal(formatCurrencyGbp(18000), '£18,000');
});

test('all 4 scenarios have valid data integrity and optimal controls fit within client budget', () => {
  assert.equal(SCENARIOS.length, 4);

  for (const scenario of SCENARIOS) {
    const vulnNodes = scenario.nodes.filter((n) => n.vulnerability !== null);
    const compliantNodes = scenario.nodes.filter((n) => n.vulnerability === null);

    const expectedVuln = scenario.tier === 'exam' ? 7 : 4;
    const expectedCompliant = scenario.tier === 'exam' ? 3 : 2;
    assert.equal(vulnNodes.length, expectedVuln, `${scenario.id} should have ${expectedVuln} vulnerable nodes`);
    assert.equal(compliantNodes.length, expectedCompliant, `${scenario.id} should have ${expectedCompliant} compliant nodes`);
    if (scenario.tier === 'exam') {
      assert.equal(scenario.casePack?.length, 4, `${scenario.id} should have 4 casePack documents`);
    }

    let optimalBudgetTotal = 0;

    for (const node of vulnNodes) {
      const v = node.vulnerability!;
      assert.ok(
        scenario.vulnerabilityTypeOptions.includes(v.vulnerabilityType),
        `${scenario.id}/${node.id} vulnerabilityType must exist in dropdown options`
      );
      assert.ok(
        scenario.threatVectorOptions.includes(v.threatVector),
        `${scenario.id}/${node.id} threatVector must exist in dropdown options`
      );
      assert.ok(
        scenario.complianceDriverOptions.includes(v.complianceDriver),
        `${scenario.id}/${node.id} complianceDriver must exist in options`
      );
      assert.equal(v.justifications.length, 3, `${node.id} should have 3 justification bands`);
      const bands = v.justifications.map((j) => j.band).sort();
      assert.deepEqual(bands, [1, 2, 3], `${node.id} must have Band 1, 2, and 3 options`);

      const recControl = scenario.controlCatalog.find((c) =>
        v.recommendedControlIds.includes(c.id)
      );
      assert.ok(recControl, `${node.id} must have a recommended control in catalog`);
      optimalBudgetTotal += recControl!.cost;
    }

    assert.ok(
      optimalBudgetTotal <= scenario.budgetGbp,
      `${scenario.id} optimal control total (£${optimalBudgetTotal}) must fit within budget (£${scenario.budgetGbp})`
    );
  }
});

test('Task 1a rewards exact vulnerability classification and catches false positives on compliant nodes', () => {
  const scenario = SCENARIOS[0];
  const vulnNode = scenario.nodes.find((n) => n.vulnerability !== null)!;
  const compliantNode = scenario.nodes.find((n) => n.vulnerability === null)!;

  const exactVuln = evaluateTask1aNode(vulnNode, {
    flaggedAsVulnerable: true,
    vulnerabilityType: vulnNode.vulnerability!.vulnerabilityType,
    ciaPillar: vulnNode.vulnerability!.ciaPillar,
    threatVector: vulnNode.vulnerability!.threatVector,
  });
  assert.equal(exactVuln.pointsEarned, 30);
  assert.equal(exactVuln.isExact, true);

  const missedVuln = evaluateTask1aNode(vulnNode, { flaggedAsVulnerable: false });
  assert.equal(missedVuln.pointsEarned, 0);

  const verifiedCompliant = evaluateTask1aNode(compliantNode, { flaggedAsVulnerable: false });
  assert.equal(verifiedCompliant.pointsEarned, 20);
  assert.equal(verifiedCompliant.isExact, true);

  const falsePositive = evaluateTask1aNode(compliantNode, {
    flaggedAsVulnerable: true,
    vulnerabilityType: scenario.vulnerabilityTypeOptions[0],
    ciaPillar: 'Confidentiality',
    threatVector: scenario.threatVectorOptions[0],
  });
  assert.equal(falsePositive.pointsEarned, 0);
  assert.equal(falsePositive.isExact, false);
});

test('Task 1b scores Manhattan distance calibration and compliance driver accurately', () => {
  const vulnNode = SCENARIOS[0].nodes.find((n) => n.id === 'pm-edge-fw')!;

  const exact = evaluateTask1bRisk(vulnNode, {
    likelihood: 5,
    impact: 5,
    complianceDriver: vulnNode.vulnerability!.complianceDriver,
  });
  assert.equal(exact.pointsEarned, 30);
  assert.equal(exact.manhattanError, 0);
  assert.equal(exact.complianceMatch, true);

  const offByOne = evaluateTask1bRisk(vulnNode, {
    likelihood: 4,
    impact: 5,
    complianceDriver: vulnNode.vulnerability!.complianceDriver,
  });
  assert.equal(offByOne.pointsEarned, 25);
  assert.equal(offByOne.manhattanError, 1);

  const farOffWrongLaw = evaluateTask1bRisk(vulnNode, {
    likelihood: 1,
    impact: 2,
    complianceDriver: 'PCI-DSS v4.0 Cardholder Environment Compliance',
  });
  assert.equal(farOffWrongLaw.pointsEarned, 2);
  assert.equal(farOffWrongLaw.complianceMatch, false);
});

test('Task 1c enforces budget ceiling, penalises overkill traps, and reduces residual risk', () => {
  const scenario = SCENARIOS[0];
  const rdpNode = scenario.nodes.find((n) => n.id === 'pm-edge-fw')!;
  const optimalCtrl = scenario.controlCatalog.find((c) => c.id === 'pm-ctrl-vpn-mfa')!;
  const trapCtrl = scenario.controlCatalog.find((c) => c.id === 'pm-ctrl-siem-trap')!;
  const band3Just = rdpNode.vulnerability!.justifications.find((j) => j.band === 3)!;
  const band1Just = rdpNode.vulnerability!.justifications.find((j) => j.band === 1)!;

  const optimal = evaluateTask1cDeployment(rdpNode, optimalCtrl, band3Just.id, 18000);
  assert.equal(optimal.pointsEarned, 40);
  assert.equal(optimal.controlFit, 'optimal');
  assert.ok(optimal.residualRisk < optimal.inherentRisk);

  const trap = evaluateTask1cDeployment(rdpNode, trapCtrl, band1Just.id, 18000);
  assert.equal(trap.controlFit, 'partial');
  assert.equal(trap.pointsEarned, 14); // 9 partial trap + 5 band 1

  assert.throws(
    () => evaluateTask1cDeployment(rdpNode, optimalCtrl, band3Just.id, 1000),
    /exceeds remaining budget/
  );
});

test('perfect end-to-end run achieves 100% Distinction across all 4 scenarios', () => {
  for (const scenario of SCENARIOS) {
    const t1a: Record<string, Task1aSubmission> = {};
    const t1b: Record<string, Task1bSubmission> = {};
    const t1c: Record<string, Task1cSubmission> = {};

    for (const node of scenario.nodes) {
      if (node.vulnerability) {
        t1a[node.id] = evaluateTask1aNode(node, {
          flaggedAsVulnerable: true,
          vulnerabilityType: node.vulnerability.vulnerabilityType,
          ciaPillar: node.vulnerability.ciaPillar,
          threatVector: node.vulnerability.threatVector,
        });
        t1b[node.id] = evaluateTask1bRisk(node, {
          likelihood: node.vulnerability.likelihood,
          impact: node.vulnerability.impact,
          complianceDriver: node.vulnerability.complianceDriver,
        });
        const remaining = calculateRemainingBudget(scenario.budgetGbp, t1c);
        const recCtrl = scenario.controlCatalog.find((c) =>
          node.vulnerability!.recommendedControlIds.includes(c.id)
        )!;
        const b3Just = node.vulnerability.justifications.find((j) => j.band === 3)!;
        t1c[node.id] = evaluateTask1cDeployment(node, recCtrl, b3Just.id, remaining);
      } else {
        t1a[node.id] = evaluateTask1aNode(node, { flaggedAsVulnerable: false });
      }
    }

    const report = calculateFinalReport({
      scenario,
      mode: 'mock',
      task1a: t1a,
      task1b: t1b,
      task1c: t1c,
      elapsedSeconds: 420,
    });

    assert.equal(report.overallPercent, 100, `${scenario.id} perfect run should be 100%`);
    assert.equal(report.grade, 'Distinction');
    assert.equal(report.task1aBand, 3);
    assert.equal(report.task1bBand, 3);
    assert.equal(report.task1cBand, 3);
    assert.equal(report.poScores.po1, 100);
    assert.equal(report.poScores.po2, 100);
    assert.equal(report.poScores.po3, 100);
    assert.ok(report.averageResidualRisk < report.averageInherentRisk);
    assert.ok(report.budgetSpent <= scenario.budgetGbp);
  }
});
