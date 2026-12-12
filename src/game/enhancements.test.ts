import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from './scenarios';
import {
  BOARDROOM_PUSHBACKS,
  getBoardroomPushback,
  getNodeSleuthSpec,
  NODE_SLEUTH_SPECS,
} from './enhancementsData';
import {
  evaluateWrittenPushback,
  evaluateWrittenTask1bRationale,
  evaluateWrittenTask1cJustification,
} from './writtenEvaluator';
import { simulateRedTeamAttacks } from './redTeamSimulation';
import { evaluateExaminerChallenge, EXAMINER_CHALLENGES } from './examinerChallenges';
import { calculateFinalReport, evaluateTask1aNode, evaluateTask1bRisk, evaluateTask1cDeployment } from './scoring';
import { buildPlainTextDossier, buildPrintableHtmlDossier } from './dossierExport';
import { Task1aSubmission, Task1bSubmission, Task1cSubmission } from './types';

test('Evidence Sleuth metadata covers every asset across all 3 scenarios with valid line indices', () => {
  for (const scenario of SCENARIOS) {
    assert.ok(BOARDROOM_PUSHBACKS[scenario.id], `${scenario.id} must have a Boardroom Pushback spec`);
    for (const node of scenario.nodes) {
      assert.ok(NODE_SLEUTH_SPECS[node.id], `Missing sleuth spec for ${node.id}`);
      const spec = getNodeSleuthSpec(node.id);
      const lines = node.evidence.content.split('\n');
      for (const idx of spec.smokingGunLines) {
        assert.ok(
          idx >= 0 && idx < lines.length,
          `${node.id} smokingGunLines index ${idx} out of bounds (${lines.length} lines)`
        );
      }
      if (node.vulnerability) {
        assert.ok(
          spec.smokingGunLines.length >= 1,
          `Vulnerable node ${node.id} should have at least 1 smoking-gun line`
        );
      }
    }
  }
});

test('Written Mode Examiner X-Ray accurately distinguishes Band 1, Band 2, and Band 3 justifications', () => {
  const scenario = SCENARIOS[0];
  const rdpNode = scenario.nodes.find((n) => n.id === 'pm-edge-fw')!;
  const ctrl = scenario.controlCatalog.find((c) => c.id === 'pm-ctrl-vpn-mfa')!;

  const band1 = evaluateWrittenTask1cJustification({
    text: 'Buy better security tools so hackers cannot get in.',
    node: rdpNode,
    control: ctrl,
  });
  assert.equal(band1.band, 1);

  const band2 = evaluateWrittenTask1cJustification({
    text: 'Close port 3389 and deploy a VPN with MFA to protect patient Confidentiality from brute-force attacks.',
    node: rdpNode,
    control: ctrl,
  });
  assert.equal(band2.band, 2);

  const band3 = evaluateWrittenTask1cJustification({
    text: 'Closing WAN port 3389 and deploying a TLS VPN with MFA protects patient Confidentiality, satisfies NCSC Cyber Essentials and UK GDPR Art. 32, and is proportionate at £4,200.',
    node: rdpNode,
    control: ctrl,
  });
  assert.equal(band3.band, 3);
  assert.equal(band3.matchedCount, 4);

  const rationale3 = evaluateWrittenTask1bRationale({
    text: 'Likelihood is 5 because RDP is exposed to the internet under active brute-force attack, and Impact is 5 because a breach of 24,000 patient records violates UK GDPR Art. 9 for Pennine.',
    scenario,
    node: rdpNode,
  });
  assert.equal(rationale3.band, 3);
});

test('Boardroom Pushback written evaluator rewards complete Distinction defences', () => {
  const spec = getBoardroomPushback('pennine-medtech');
  const weak = evaluateWrittenPushback('A sign is bad so we need locks.', spec);
  assert.equal(weak.band, 1);

  const strong = evaluateWrittenPushback(
    'A Staff Only sign is only a deterrent and ignores the broken keypad and cooling airflow root cause. RFID access, ventilation, and CCTV protect Availability for NHS DSPT and UK GDPR at a proportionate £4,800 compared to ICO fines.',
    spec
  );
  assert.equal(strong.band, 3);
});

test('Red Team simulation blocks all 4 waves for optimal remediation and breaches mismatched controls', () => {
  const scenario = SCENARIOS[0];
  const optimal1c: Record<string, Task1cSubmission> = {};
  const mismatch1c: Record<string, Task1cSubmission> = {};
  const weakCtrl = scenario.controlCatalog.find((c) => c.id === 'pm-ctrl-signage-weak')!;

  for (const node of scenario.nodes.filter((n) => n.vulnerability !== null)) {
    const rec = scenario.controlCatalog.find((c) =>
      node.vulnerability!.recommendedControlIds.includes(c.id)
    )!;
    const b3 = node.vulnerability!.justifications.find((j) => j.band === 3)!;
    optimal1c[node.id] = evaluateTask1cDeployment(node, rec, b3.id, scenario.budgetGbp);
    mismatch1c[node.id] = evaluateTask1cDeployment(node, weakCtrl, b3.id, scenario.budgetGbp);
  }

  const optimalSim = simulateRedTeamAttacks(scenario, optimal1c);
  assert.equal(optimalSim.blockedCount, 4);
  assert.equal(optimalSim.breachedCount, 0);
  assert.equal(optimalSim.totalEstimatedLossGbp, 0);

  const mismatchSim = simulateRedTeamAttacks(scenario, mismatch1c);
  assert.equal(mismatchSim.breachedCount, 4);
  assert.ok(mismatchSim.totalEstimatedLossGbp > 100000);
});

test('All 8 Be the Examiner cases (Tasks 1, 2 & 3) have valid flaws and award 50/50 for exact audit + Distinction rewrite', () => {
  assert.equal(EXAMINER_CHALLENGES.length, 8);

  for (const c of EXAMINER_CHALLENGES) {
    const flawedIds = c.segments.filter((s) => s.isFlawed).map((s) => s.id);
    assert.equal(flawedIds.length, 2, `${c.id} should have exactly 2 flawed segments`);

    const perfectGrade = evaluateExaminerChallenge({
      challenge: c,
      flaggedSegmentIds: flawedIds,
      selectedBand: c.actualBand,
      rewriteText: c.modelDistinctionAnswer,
    });

    assert.equal(perfectGrade.exactFlawsFound, true, `${c.id} exact flaws`);
    assert.equal(perfectGrade.exactBandMatch, true, `${c.id} exact band`);
    assert.equal(perfectGrade.rewriteEval.band, 3, `${c.id} model answer must score Band 3`);
    assert.equal(perfectGrade.totalPoints, 50, `${c.id} should achieve 50/50`);
  }
});

test('Mock Exam Dossier exports clean text and HTML containing cited evidence and written responses', () => {
  const scenario = SCENARIOS[0];
  const rdpNode = scenario.nodes.find((n) => n.id === 'pm-edge-fw')!;
  const rec = scenario.controlCatalog.find((c) => c.id === 'pm-ctrl-vpn-mfa')!;

  const t1a: Record<string, Task1aSubmission> = {
    [rdpNode.id]: evaluateTask1aNode(rdpNode, {
      flaggedAsVulnerable: true,
      vulnerabilityType: rdpNode.vulnerability!.vulnerabilityType,
      ciaPillar: rdpNode.vulnerability!.ciaPillar,
      threatVector: rdpNode.vulnerability!.threatVector,
      citedLineText: '3389/tcp open ms-wbt-server Remote Desktop (WAN-EXPOSED)',
      isSmokingGun: true,
    }),
  };
  const t1b: Record<string, Task1bSubmission> = {
    [rdpNode.id]: evaluateTask1bRisk(rdpNode, {
      likelihood: 5,
      impact: 5,
      complianceDriver: rdpNode.vulnerability!.complianceDriver,
      writtenRationale: 'Exposed RDP under active brute-force threatens 24,000 UK GDPR patient records.',
      writtenBand: 3,
    }),
  };
  const t1c: Record<string, Task1cSubmission> = {
    [rdpNode.id]: evaluateTask1cDeployment(rdpNode, rec, 'written-response', 18000, {
      text: 'Close port 3389 and deploy TLS VPN with MFA to protect patient Confidentiality under UK GDPR Art. 32 at £4,200.',
      band: 3,
      feedback: 'Band 3 Distinction.',
    }),
  };

  const report = calculateFinalReport({
    scenario,
    mode: 'study',
    responseFormat: 'written',
    task1a: t1a,
    task1b: t1b,
    task1c: t1c,
    elapsedSeconds: 320,
  });

  assert.equal(report.evidenceBonusPoints, 5);

  const plain = buildPlainTextDossier({ scenario, report, task1a: t1a, task1b: t1b, task1c: t1c, pushback: null });
  const html = buildPrintableHtmlDossier({ scenario, report, task1a: t1a, task1b: t1b, task1c: t1c, pushback: null });

  assert.match(plain, /WAN-EXPOSED/);
  assert.match(plain, /Written Exam Mode/);
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /UK GDPR Art\. 32/);
});
