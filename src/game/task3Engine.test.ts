import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTask3FinalReport,
  buildTask3PlainTextDossier,
  createInitialTask3DrPlans,
  createInitialTask3EvaluationSections,
  createInitialTask3IncidentResponses,
  evaluateTask3,
  evaluateTask3EvalSectionChecklist,
  TASK3_SPEC,
} from './task3Engine';

test('Empty Task 3 submission scores low and flags missing ICO notification & DR calibration', () => {
  const ev = evaluateTask3({
    incidentResponses: createInitialTask3IncidentResponses(),
    icoDecision: '',
    icoJustification: '',
    drPlans: createInitialTask3DrPlans(),
    evaluationSections: createInitialTask3EvaluationSections(),
  });
  assert.equal(ev.activityA.marks, 0);
  assert.equal(ev.activityA.icoCorrect, false);
  assert.equal(ev.activityC.marks, 0);
  assert.equal(ev.grade, 'Working Towards Pass');
});

test('Complete Distinction Task 3 run earns 45/45 marks and generates rich Tutor Console dossier', () => {
  const incidentResponses = createInitialTask3IncidentResponses();
  for (const st of TASK3_SPEC.incidentStages) {
    const good = st.actions.find((a) => a.isOptimal);
    assert.ok(good);
    incidentResponses[st.id] = {
      stageId: st.id,
      selectedPhase: st.expectedPhase,
      selectedActionId: good.id,
      rationale: `Preserves forensic chain of custody and applies NCSC ${st.expectedPhase.toLowerCase()} controls to protect CSDC.`,
    };
  }

  const drPlans = createInitialTask3DrPlans();
  for (const spec of TASK3_SPEC.drAssets) {
    drPlans[spec.id] = {
      assetId: spec.id,
      rto: spec.recommendedRto[0],
      rpo: spec.recommendedRpo[0],
      backupTier: spec.recommendedBackup,
      recoverySteps: `Rebuild ${spec.name} from verified clean media and restore immutable 3-2-1 backup snapshots in priority order.`,
      verificationTest: 'Run checksum validation, login check, and failover smoke test.',
    };
  }

  const evaluationSections = TASK3_SPEC.exampleEvaluation;
  for (const prompt of TASK3_SPEC.evaluationPrompts) {
    const check = evaluateTask3EvalSectionChecklist(evaluationSections[prompt.key]);
    assert.equal(check.readyForBand3, true, check.nextTip);
  }

  const ev = evaluateTask3({
    incidentResponses,
    icoDecision: 'notify_72h',
    icoJustification:
      'Under UK GDPR Art. 33, exposure of 380 donor Gift Aid personal records requires notifying the ICO within 72 hours and informing affected donors.',
    drPlans,
    evaluationSections,
  });

  assert.equal(ev.activityA.marks, 15);
  assert.equal(ev.activityB.marks, 15);
  assert.equal(ev.activityC.marks, 9);
  assert.equal(ev.qoc.marks, 6);
  assert.equal(ev.totalMarks, 45);
  assert.equal(ev.grade, 'Distinction');

  const report = buildTask3FinalReport(ev, 'study', 1200);
  assert.equal(report.scenarioId, 'csdc-bristol-task3');
  assert.equal(report.totalPoints, 45);
  assert.equal(report.maxPoints, 45);

  const dossier = buildTask3PlainTextDossier({
    incidentResponses,
    icoDecision: 'notify_72h',
    icoJustification: 'UK GDPR Art. 33 72-hour ICO reporting.',
    drPlans,
    evaluationSections,
    evaluation: ev,
  });
  assert.match(dossier, /TOTAL SCORE: 45 \/ 45/);
  assert.match(dossier, /EXAMINER FEEDBACK RECEIVED BY STUDENT/);
});
