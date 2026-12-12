import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from './scenarios';
import {
  CIA_PILLAR_GUIDANCE,
  getTask1aValidationError,
  getTask1bValidationError,
  getTask1cValidationError,
  getTaskGuidance,
} from './taskGuidance';

test('getTaskGuidance returns 3 clear scenario-aware steps for every task phase', () => {
  for (const scenario of SCENARIOS) {
    const total = scenario.nodes.length;
    const vulnCount = scenario.nodes.filter((n) => n.vulnerability !== null).length;
    const compCount = total - vulnCount;

    const g1a = getTaskGuidance('1a', scenario);
    assert.equal(g1a.steps.length, 3);
    assert.match(g1a.steps[0].detail, new RegExp(`${total} assets`));
    assert.match(
      g1a.steps[1].detail,
      new RegExp(`${vulnCount} assets have real flaws and ${compCount} are already compliant`)
    );

    const g1b = getTaskGuidance('1b', scenario);
    assert.equal(g1b.steps.length, 3);
    assert.match(g1b.steps[0].detail, new RegExp(`R1–R${vulnCount}`));
    assert.match(
      g1b.steps[2].detail,
      new RegExp(scenario.companyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    );

    const g1c = getTaskGuidance('1c', scenario);
    assert.equal(g1c.steps.length, 3);
    assert.match(g1c.steps[1].detail, /£/);
  }
});

test('CIA_PILLAR_GUIDANCE covers all 3 CIA pillars with non-empty plain-language cues', () => {
  const pillars = CIA_PILLAR_GUIDANCE.map((item) => item.pillar);
  assert.deepEqual(pillars, ['Confidentiality', 'Integrity', 'Availability']);
  for (const item of CIA_PILLAR_GUIDANCE) {
    assert.ok(item.shortCue.length > 0);
    assert.ok(item.description.length > 10);
  }
});

test('Task 1a validation helper identifies exact missing numbered questions', () => {
  assert.equal(
    getTask1aValidationError({
      vulnType: 'Exposed Remote Service',
      ciaPillar: 'Confidentiality',
      threatVector: 'Brute-Force',
    }),
    null
  );

  assert.equal(
    getTask1aValidationError({ vulnType: '', ciaPillar: 'Integrity', threatVector: 'Spoofing' }),
    'Please complete Question 2 (Vulnerability) before submitting your finding.'
  );

  assert.equal(
    getTask1aValidationError({ vulnType: '', ciaPillar: '', threatVector: '' }),
    'Please complete Question 2 (Vulnerability), Question 3 (Primary CIA Pillar) and Question 4 (Threat Vector) before submitting your finding.'
  );
});

test('Task 1b and Task 1c validation helpers identify exact missing steps', () => {
  assert.equal(
    getTask1bValidationError({ hasPickedCell: true, complianceDriver: 'UK GDPR' }),
    null
  );
  assert.match(
    getTask1bValidationError({ hasPickedCell: false, complianceDriver: 'UK GDPR' }) ?? '',
    /Question 1/
  );
  assert.match(
    getTask1bValidationError({ hasPickedCell: true, complianceDriver: '' }) ?? '',
    /Question 2/
  );

  assert.equal(
    getTask1cValidationError({ hasSelectedControl: true, hasSelectedJustification: true }),
    null
  );
  assert.match(
    getTask1cValidationError({ hasSelectedControl: false, hasSelectedJustification: true }) ?? '',
    /Question 1/
  );
  assert.match(
    getTask1cValidationError({ hasSelectedControl: true, hasSelectedJustification: false }) ?? '',
    /Question 2/
  );
});
