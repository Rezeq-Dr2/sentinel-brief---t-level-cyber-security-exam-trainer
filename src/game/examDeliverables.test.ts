import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAM_SCALE_SCENARIO } from './examScaleScenario';
import {
  buildExtendedDeliverablesSubmission,
  countWords,
  DELIVERABLE_SPECS,
  evaluateDeliverableSection,
} from './examDeliverables';
import { calculateFinalReport, formatTimeRemaining } from './scoring';
import { buildPlainTextDossier, buildPrintableHtmlDossier } from './dossierExport';
import { getNodeSleuthSpec, getBoardroomPushback } from './enhancementsData';

test('Meridian Diagnostics exam-scale brief has 10 assets, 4 casePack docs, and balanced £42k budget', () => {
  assert.equal(EXAM_SCALE_SCENARIO.tier, 'exam');
  assert.equal(EXAM_SCALE_SCENARIO.nodes.length, 10);

  const vulnNodes = EXAM_SCALE_SCENARIO.nodes.filter((n) => n.vulnerability !== null);
  const compNodes = EXAM_SCALE_SCENARIO.nodes.filter((n) => n.vulnerability === null);
  assert.equal(vulnNodes.length, 7);
  assert.equal(compNodes.length, 3);
  assert.equal(EXAM_SCALE_SCENARIO.casePack?.length, 4);

  // Every node must have a registered Evidence Sleuth spec
  for (const node of EXAM_SCALE_SCENARIO.nodes) {
    const sleuth = getNodeSleuthSpec(node.id);
    assert.ok(sleuth.scanCommand.length > 0, `Missing sleuth spec for ${node.id}`);
  }

  // Boardroom Pushback must be registered for Meridian Diagnostics
  const pushback = getBoardroomPushback(EXAM_SCALE_SCENARIO.id);
  assert.equal(pushback.scenarioId, 'meridian-healthcare');

  // Optimal recommended controls must fit cleanly inside £42,000 budget
  const optimalSum = vulnNodes.reduce((sum, n) => {
    const recId = n.vulnerability!.recommendedControlIds[0];
    const ctrl = EXAM_SCALE_SCENARIO.controlCatalog.find((c) => c.id === recId);
    assert.ok(ctrl, `Missing optimal control ${recId} for ${n.id}`);
    return sum + ctrl.cost;
  }, 0);
  assert.ok(
    optimalSum <= EXAM_SCALE_SCENARIO.budgetGbp,
    `Optimal sum £${optimalSum} exceeds budget £${EXAM_SCALE_SCENARIO.budgetGbp}`
  );
});

test('formatTimeRemaining formats sub-hour as MM:SS and 1h-5h exam clocks as HH:MM:SS', () => {
  assert.equal(formatTimeRemaining(900), '15:00');
  assert.equal(formatTimeRemaining(59), '00:59');
  assert.equal(formatTimeRemaining(3600), '01:00:00');
  assert.equal(formatTimeRemaining(10800), '03:00:00');
  assert.equal(formatTimeRemaining(18000), '05:00:00');
  assert.equal(formatTimeRemaining(3665), '01:01:05');
});

test('evaluateDeliverableSection distinguishes Band 1 weak drafts from Band 3 Distinction drafts', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  one   two three '), 3);

  for (const spec of DELIVERABLE_SPECS) {
    const weak = evaluateDeliverableSection({
      sectionId: spec.id,
      text: 'We should fix security soon.',
      scenario: EXAM_SCALE_SCENARIO,
    });
    assert.equal(weak.band, 1, `Expected Band 1 for weak ${spec.id}`);

    const strong = evaluateDeliverableSection({
      sectionId: spec.id,
      text: spec.modelAnswer,
      scenario: EXAM_SCALE_SCENARIO,
    });
    assert.equal(strong.band, 3, `Expected Band 3 for model answer ${spec.id}`);
    assert.equal(strong.matchedCount, 4);
  }
});

test('buildExtendedDeliverablesSubmission integrates into FinalExamReport and dossier exports', () => {
  const submission = buildExtendedDeliverablesSubmission({
    scenario: EXAM_SCALE_SCENARIO,
    drafts: {
      executiveSummary: DELIVERABLE_SPECS[0].modelAnswer,
      phasedRoadmap: DELIVERABLE_SPECS[1].modelAnswer,
      testingAndDr: DELIVERABLE_SPECS[2].modelAnswer,
    },
  });

  assert.equal(submission.totalPoints, 90);
  assert.equal(submission.maxPoints, 90);
  assert.equal(submission.overallBand, 3);

  const report = calculateFinalReport({
    scenario: EXAM_SCALE_SCENARIO,
    mode: 'mock',
    responseFormat: 'written',
    task1a: {},
    task1b: {},
    task1c: {},
    extendedDeliverables: submission,
    elapsedSeconds: 5400,
  });

  assert.equal(report.extendedDeliverablesPoints, 90);
  assert.equal(report.extendedDeliverablesMax, 90);
  assert.equal(report.extendedDeliverablesBand, 3);
  assert.equal(report.maxPoints, 7 * 30 + 3 * 20 + 7 * 30 + 7 * 40 + 90);

  const txt = buildPlainTextDossier({
    scenario: EXAM_SCALE_SCENARIO,
    report,
    task1a: {},
    task1b: {},
    task1c: {},
    pushback: null,
    extendedDeliverables: submission,
  });
  assert.match(txt, /FORMAL WRITTEN EXAM DELIVERABLES/);
  assert.match(txt, /Executive Summary & Risk Prioritisation/);

  const html = buildPrintableHtmlDossier({
    scenario: EXAM_SCALE_SCENARIO,
    report,
    task1a: {},
    task1b: {},
    task1c: {},
    pushback: null,
    extendedDeliverables: submission,
  });
  assert.match(html, /Formal Written Exam Deliverables/);
  assert.match(html, /Band 3/);
});
