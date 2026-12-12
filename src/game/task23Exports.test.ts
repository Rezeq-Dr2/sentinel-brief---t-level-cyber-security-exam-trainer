import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTask2Decisions,
  evaluateTask2,
  TASK2_SPEC,
} from './task2Engine';
import {
  createInitialTask3DrPlans,
  createInitialTask3EvaluationSections,
  createInitialTask3IncidentResponses,
  evaluateTask3,
  TASK3_SPEC,
} from './task3Engine';
import {
  buildPrintableTask2PackHtml,
  buildPrintableTask3PackHtml,
} from './task23Exports';

test('buildPrintableTask2PackHtml escapes HTML and renders all 3 activities cleanly', () => {
  const decisions = createInitialTask2Decisions();
  const firstArtId = TASK2_SPEC.artifacts[0].id;
  decisions[firstArtId] = {
    artifactId: firstArtId,
    verdict: 'defect',
    severity: 'Critical',
    citedLineIndex: 2,
    rationale: '<script>alert(1)</script> TLSv1 & RC4 expose cardholder data under PCI-DSS.',
  };
  const ev = evaluateTask2({
    decisions,
    selectedFixes: {},
    clauses: TASK2_SPEC.exampleClauses,
  });

  const html = buildPrintableTask2PackHtml({
    studentId: 'Y2CYBER-07',
    decisions,
    selectedFixes: {},
    clauses: TASK2_SPEC.exampleClauses,
    evaluation: ev,
  });

  assert.match(html, /Task 2 Submission Pack/);
  assert.match(html, /Y2CYBER-07/);
  assert.match(html, /Activity A · Vulnerability &amp; Defect Register/);
  assert.match(html, /Activity C · Information Security Policy Clauses/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('buildPrintableTask3PackHtml escapes HTML and renders incident, DR, and evaluation sections', () => {
  const incidentResponses = createInitialTask3IncidentResponses();
  const drPlans = createInitialTask3DrPlans();
  const evaluationSections = createInitialTask3EvaluationSections();
  evaluationSections.fitnessToBrief = '<b>CSDC</b> VLAN 10/20/30/40 isolation verified.';

  const ev = evaluateTask3({
    incidentResponses,
    icoDecision: 'notify_72h',
    icoJustification: 'UK GDPR Art. 33 requires 72-hour ICO notification.',
    drPlans,
    evaluationSections,
  });

  const html = buildPrintableTask3PackHtml({
    studentId: 'Y2CYBER-09',
    incidentResponses,
    icoDecision: 'notify_72h',
    icoJustification: 'UK GDPR Art. 33 requires 72-hour ICO notification.',
    drPlans,
    evaluationSections,
    evaluation: ev,
  });

  assert.match(html, /Task 3 Submission Pack/);
  assert.match(html, /Y2CYBER-09/);
  assert.match(html, /Activity A · Live Incident Response Timeline/);
  assert.match(html, /Activity B · Disaster Recovery/);
  assert.match(html, /Activity C · Trustee Solution Evaluation Report/);
  assert.doesNotMatch(html, /<b>CSDC<\/b>/);
  assert.match(html, /&lt;b&gt;CSDC&lt;\/b&gt;/);
  assert.match(html, new RegExp(TASK3_SPEC.mockCode));
});
