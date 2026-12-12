import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTask2FinalReport,
  buildTask2PlainTextDossier,
  createInitialTask2Decisions,
  evaluateTask2,
  evaluateTask2PolicyRowChecklist,
  TASK2_SPEC,
  Task2PolicyClause,
} from './task2Engine';

test('Empty Task 2 submission scores 0 marks and guides student with improvements', () => {
  const ev = evaluateTask2({
    decisions: createInitialTask2Decisions(),
    selectedFixes: {},
    clauses: [],
  });
  assert.equal(ev.totalMarks, 0);
  assert.equal(ev.grade, 'Working Towards Pass');
  assert.ok(ev.activityA.improvements.length > 0);
  assert.ok(ev.activityB.improvements.length > 0);
});

test('Complete Distinction Task 2 run earns 45/45 marks and generates rich Tutor Console dossier', () => {
  const decisions = createInitialTask2Decisions();
  for (const art of TASK2_SPEC.artifacts) {
    decisions[art.id] = {
      artifactId: art.id,
      verdict: art.isVulnerable ? 'defect' : 'compliant',
      citedLineIndex: art.isVulnerable ? art.evidenceLineIndices[0] : null,
      severity: art.expectedSeverity ?? 'Low',
      rationale: art.isVulnerable
        ? `Exploitable defect affecting confidentiality and integrity under UK GDPR & PCI-DSS: ${art.defectSummary}`
        : `Verified hardened compliant control following NCSC least privilege and patching baselines.`,
    };
  }

  const selectedFixes: Record<string, string> = {};
  for (const task of TASK2_SPEC.remediationTasks) {
    const good = task.options.find((o) => o.isCorrect);
    assert.ok(good);
    selectedFixes[task.id] = good.id;
  }

  const clauses: Task2PolicyClause[] = [
    ...TASK2_SPEC.exampleClauses,
    {
      id: 'p3',
      domain: 'Endpoint & Kiosk Hardening',
      linkedArtifactId: 't2-kiosk-gpo',
      title: 'Public Kiosk Hardening & Removable USB Prohibition Standard',
      policyRule:
        'All Discovery Zone touch-kiosks must enforce GPO USB storage lockout, run under non-privileged standard kiosk accounts, and block PowerShell/CMD.',
      enforcement: 'Enforced via Active Directory GPO, AppLocker policies, and weekly endpoint compliance checks.',
      reviewCycle: 'Quarterly GPO audit & annual review',
    },
    {
      id: 'p4',
      domain: 'Patch & Vulnerability Management',
      linkedArtifactId: 't2-web-tls',
      title: 'TLS Hardening & Critical Vulnerability Patching SLA',
      policyRule:
        'Public-facing services must disable deprecated TLS protocols, enforce TLS 1.3 and HSTS, and remediate critical CVEs within 14 days per NCSC Cyber Essentials.',
      enforcement: 'Weekly automated vulnerability scans reviewed by IT Security with change-control sign-off.',
      reviewCycle: 'Monthly patch metrics & annual review',
    },
  ];

  const validDefectIds = new Set(TASK2_SPEC.artifacts.filter((a) => a.isVulnerable).map((a) => a.id));
  for (const clause of clauses) {
    const check = evaluateTask2PolicyRowChecklist(clause, validDefectIds);
    assert.equal(check.readyForBand3, true, check.nextTip);
  }

  const ev = evaluateTask2({ decisions, selectedFixes, clauses });
  assert.equal(ev.activityA.marks, 15);
  assert.equal(ev.activityB.marks, 15);
  assert.equal(ev.activityC.marks, 9);
  assert.equal(ev.qoc.marks, 6);
  assert.equal(ev.totalMarks, 45);
  assert.equal(ev.grade, 'Distinction');

  const report = buildTask2FinalReport(ev, 'study', 900);
  assert.equal(report.scenarioId, 'csdc-bristol-task2');
  assert.equal(report.totalPoints, 45);
  assert.equal(report.maxPoints, 45);

  const dossier = buildTask2PlainTextDossier({
    decisions,
    selectedFixes,
    clauses,
    evaluation: ev,
  });
  assert.match(dossier, /TOTAL SCORE: 45 \/ 45/);
  assert.match(dossier, /EXAMINER FEEDBACK RECEIVED BY STUDENT/);
});
