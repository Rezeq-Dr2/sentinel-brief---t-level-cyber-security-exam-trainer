import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBatchCredentials,
  buildCredentialsCsv,
  buildPrintableHandoutSlipsHtml,
  buildStudentAuthEmail,
  DOSSIER_TEXT_MAX_LENGTH,
  generateTemporaryPassword,
  isValidStudentCode,
  normalizeStudentCode,
  parseStudentIdFromAuthEmail,
  truncateDossierForFirestore,
  validateNewStudentPassword,
} from './accountValidation';

describe('accountValidation — pseudonymous student ID & NCSC password policy', () => {
  it('normalizes and validates student codes cleanly', () => {
    assert.equal(normalizeStudentCode('  y2cyber 01 '), 'Y2CYBER-01');
    assert.equal(isValidStudentCode('Y2CYBER-01'), true);
    assert.equal(isValidStudentCode('AB'), false);
    assert.equal(isValidStudentCode('student@college.ac.uk'), false);
  });

  it('round-trips synthetic auth emails across credential versions', () => {
    const emailV1 = buildStudentAuthEmail('y2cyber-07', 1);
    assert.equal(emailV1, 'y2cyber-07.v1@sentinel-brief.local');
    assert.equal(parseStudentIdFromAuthEmail(emailV1), 'Y2CYBER-07');

    const emailV3 = buildStudentAuthEmail('Y2CYBER-07', 3);
    assert.equal(emailV3, 'y2cyber-07.v3@sentinel-brief.local');
    assert.equal(parseStudentIdFromAuthEmail(emailV3), 'Y2CYBER-07');

    assert.equal(parseStudentIdFromAuthEmail('rezeqnaim@gmail.com'), null);
  });

  it('enforces NCSC password policy and rejects weak/reused passwords', () => {
    const tooShort = validateNewStudentPassword({
      newPassword: 'short',
      confirmPassword: 'short',
      studentId: 'Y2CYBER-01',
    });
    assert.equal(tooShort.valid, false);

    const hasId = validateNewStudentPassword({
      newPassword: 'MyY2CYBER-01Password!',
      confirmPassword: 'MyY2CYBER-01Password!',
      studentId: 'Y2CYBER-01',
    });
    assert.equal(hasId.valid, false);

    const sameAsTemp = validateNewStudentPassword({
      newPassword: 'Amber-Falcon-482',
      confirmPassword: 'Amber-Falcon-482',
      currentTempPassword: 'Amber-Falcon-482',
      studentId: 'Y2CYBER-01',
    });
    assert.equal(sameAsTemp.valid, false);

    const strong = validateNewStudentPassword({
      newPassword: 'copper-kettle-glacier',
      confirmPassword: 'copper-kettle-glacier',
      currentTempPassword: 'Amber-Falcon-482',
      studentId: 'Y2CYBER-01',
    });
    assert.equal(strong.valid, true);
    assert.equal(strong.strengthLabel, 'Strong (NCSC Aligned)');
  });

  it('generates sequential batches skipping existing IDs and guards CSV cells', () => {
    const pwd = generateTemporaryPassword();
    assert.match(pwd, /^[A-Za-z]+-[A-Za-z]+-\d{3}$/);

    const batch = buildBatchCredentials({
      prefix: 'Y2CYBER',
      startNumber: 1,
      count: 3,
      cohortLabel: '=MaliciousFormula',
      existingIds: new Set(['Y2CYBER-02']),
    });
    assert.deepEqual(
      batch.map((b) => b.studentId),
      ['Y2CYBER-01', 'Y2CYBER-03', 'Y2CYBER-04']
    );

    const csv = buildCredentialsCsv(batch);
    assert.ok(csv.includes('"\'=MaliciousFormula"'), 'Formula-like cohort labels must be prefixed');
    assert.ok(csv.includes('Assigned_Student_Name_(Keep_On_College_Drive_Only)'));
  });

  it('generates non-sequential random IDs and XSS-safe A4 printable sign-in slips', () => {
    const randomBatch = buildBatchCredentials({
      prefix: 'Y1CYBER',
      startNumber: 1,
      count: 6,
      cohortLabel: '<script>Group</script>',
      yearGroup: 'year1',
      codeFormat: 'random',
    });
    assert.equal(randomBatch.length, 6);
    const ids = new Set(randomBatch.map((b) => b.studentId));
    assert.equal(ids.size, 6);
    for (const item of randomBatch) {
      assert.match(item.studentId, /^Y1CYBER-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
    }

    const slipsHtml = buildPrintableHandoutSlipsHtml(randomBatch, 'https://cyber-t-level.ai.studio/');
    assert.equal(slipsHtml.includes('<script>Group</script>'), false);
    assert.equal(slipsHtml.includes('&lt;script&gt;Group&lt;/script&gt;'), true);
    assert.ok(slipsHtml.includes('https://cyber-t-level.ai.studio/'));
  });

  it('truncates oversized dossiers within the 45,000-character Firestore rule limit', () => {
    const huge = 'A'.repeat(DOSSIER_TEXT_MAX_LENGTH + 5000);
    const result = truncateDossierForFirestore(huge);
    assert.ok(result.length <= DOSSIER_TEXT_MAX_LENGTH);
    assert.ok(result.includes('[Truncated to fit 45,000-character Firestore limit]'));
  });
});
