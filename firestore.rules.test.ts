import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildBatchCredentials,
  buildCredentialsCsv,
  buildStudentAuthEmail,
  DOSSIER_TEXT_MAX_LENGTH,
  isValidStudentCode,
  parseStudentIdFromAuthEmail,
  truncateDossierForFirestore,
  validateNewStudentPassword,
} from './src/game/accountValidation';

test('firestore.rules enforces all Eight Pillars and Dirty Dozen invariants', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');

  // Pillar 0: Default deny catch-all
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

  // Email spoofing protection: email_verified == true required for admin
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /rezeqnaim@gmail\.com/);

  // Validation helpers called on writes & updates
  assert.match(rules, /isValidStudentAccount\(incoming\(\)\)/);
  assert.match(rules, /isValidExamAttempt\(incoming\(\)\)/);
  assert.match(rules, /isValidDirectoryEntry\(incoming\(\)\)/);

  // Strict affectedKeys().hasOnly() on student password-change update
  assert.match(
    rules,
    /affectedKeys\(\)\.hasOnly\(\[\s*'mustChangePassword',\s*'lastLoginAt',\s*'updatedAt'\s*\]\)/
  );

  // Master Gate on examAttempts create
  assert.match(
    rules,
    /get\(\/databases\/\$\(database\)\/documents\/studentAccounts\/\$\(incoming\(\)\.studentId\)\)\.data\.authUid == request\.auth\.uid/
  );
  assert.match(
    rules,
    /get\(\/databases\/\$\(database\)\/documents\/studentAccounts\/\$\(incoming\(\)\.studentId\)\)\.data\.status == 'active'/
  );

  // Immutable examAttempts (terminal lock) & scoped list query
  assert.match(rules, /allow update: if false;/);
  assert.match(rules, /resource\.data\.authUid == request\.auth\.uid/);
  assert.match(rules, /dossierText\.size\(\) <= 45000/);
  assert.match(rules, /meridian-healthcare/);
  assert.match(rules, /Working Towards Pass/);

  // ExamDrafts validation & Master Gate
  assert.match(rules, /match \/examDrafts\/\{draftId\}/);
  assert.match(rules, /isValidExamDraft\(incoming\(\)\)/);
  assert.match(rules, /isValidDeliverableDrafts\(data\.deliverableDrafts\)/);

  // StudentPresence live classroom monitoring rules
  assert.match(rules, /match \/studentPresence\/\{studentId\}/);
  assert.match(rules, /isValidStudentPresence\(incoming\(\)\)/);
  assert.match(rules, /data\.state in \['active', 'idle', 'hidden', 'offline'\]/);

  // Year 1 Anti-leakage: Private quiz keys, deterministic attempt IDs, & yearGroup lock
  assert.match(rules, /match \/mcqQuizKeys\/\{quizId\}/);
  assert.match(rules, /serverGraded/);
  assert.match(rules, /yearGroup == 'year1'/);
  assert.match(rules, /incoming\(\)\.studentId \+ '_' \+ incoming\(\)\.quizId \+ '_a'/);
});

test('student code validation and synthetic auth email round-trip safely', () => {
  assert.equal(isValidStudentCode('Y2CYBER-01'), true);
  assert.equal(isValidStudentCode('bad code!'), false);
  assert.equal(isValidStudentCode('AB'), false);

  const emailV1 = buildStudentAuthEmail('y2cyber-01', 1);
  assert.equal(emailV1, 'y2cyber-01.v1@sentinel-brief.local');
  assert.equal(parseStudentIdFromAuthEmail(emailV1), 'Y2CYBER-01');

  const emailV2 = buildStudentAuthEmail('Y2CYBER-01', 2);
  assert.equal(emailV2, 'y2cyber-01.v2@sentinel-brief.local');
  assert.equal(parseStudentIdFromAuthEmail(emailV2), 'Y2CYBER-01');

  assert.equal(parseStudentIdFromAuthEmail('rezeqnaim@gmail.com'), null);
});

test('NCSC password validator rejects weak, short, ID-containing, and unchanged temp passwords', () => {
  const shortRes = validateNewStudentPassword({
    newPassword: 'short',
    confirmPassword: 'short',
    studentId: 'Y2CYBER-01',
  });
  assert.equal(shortRes.valid, false);

  const sameTemp = validateNewStudentPassword({
    newPassword: 'Cobalt-Raven-482',
    confirmPassword: 'Cobalt-Raven-482',
    currentTempPassword: 'Cobalt-Raven-482',
    studentId: 'Y2CYBER-01',
  });
  assert.equal(sameTemp.valid, false);

  const containsId = validateNewStudentPassword({
    newPassword: 'my-y2cyber-01-secret',
    confirmPassword: 'my-y2cyber-01-secret',
    studentId: 'Y2CYBER-01',
  });
  assert.equal(containsId.valid, false);

  const strong = validateNewStudentPassword({
    newPassword: 'Purple-Kettle-Harbor-42',
    confirmPassword: 'Purple-Kettle-Harbor-42',
    currentTempPassword: 'Cobalt-Raven-482',
    studentId: 'Y2CYBER-01',
  });
  assert.equal(strong.valid, true);
  assert.equal(strong.strengthLabel, 'Strong (NCSC Aligned)');
});

test('batch generator skips existing IDs and exports CSV with formula-injection protection', () => {
  const existing = new Set(['Y2CYBER-02']);
  const batch = buildBatchCredentials({
    prefix: 'y2cyber',
    startNumber: 1,
    count: 3,
    cohortLabel: 'Y2 Group A',
    existingIds: existing,
  });

  assert.deepEqual(
    batch.map((b) => b.studentId),
    ['Y2CYBER-01', 'Y2CYBER-03', 'Y2CYBER-04']
  );
  for (const item of batch) {
    assert.ok(item.temporaryPassword.length >= 10);
  }

  const csv = buildCredentialsCsv([
    {
      studentId: 'Y2CYBER-01',
      temporaryPassword: 'Cobalt-Raven-123',
      cohortLabel: '=SUM(A1:A2)',
      yearGroup: 'year2',
    },
  ]);
  assert.match(csv, /"'=SUM\(A1:A2\)"/);

  const huge = 'x'.repeat(DOSSIER_TEXT_MAX_LENGTH + 500);
  assert.ok(truncateDossierForFirestore(huge).length <= DOSSIER_TEXT_MAX_LENGTH);
});
