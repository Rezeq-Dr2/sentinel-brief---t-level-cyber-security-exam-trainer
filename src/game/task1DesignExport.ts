import {
  CSDC_TASK1_BRIEF,
  RiskAssessmentRow,
  SecurityRequirementRow,
  SiteWapState,
  Task1DesignEvaluation,
} from './task1DesignEngine';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeToken(value: string, fallback: string): string {
  const clean = value.trim().replace(/[^a-zA-Z0-9-]/g, '');
  return clean.length > 0 ? clean : fallback;
}

export interface Task1SubmissionIdentity {
  regNumber: string;
  surname: string;
  firstInitial: string;
}

export function buildTask1SubmissionFileNames(identity: Task1SubmissionIdentity): {
  riskAssessment: string;
  securityRequirements: string;
  networkSimulation: string;
  combinedDossier: string;
} {
  const reg = sanitizeToken(identity.regNumber, 'CAND001');
  const surname = sanitizeToken(identity.surname, 'Student');
  const initial = sanitizeToken(identity.firstInitial, 'X').slice(0, 1).toUpperCase();
  return {
    riskAssessment: `Task1_Risk_Assessment_${reg}_${surname}_${initial}.html`,
    securityRequirements: `Task1_Security_Requirements_${reg}_${surname}_${initial}.html`,
    networkSimulation: `Task1_Network_Simulation_${reg}_${surname}_${initial}.pkt`,
    combinedDossier: `Task1_Full_Examiner_Dossier_${reg}_${surname}_${initial}.html`,
  };
}

export function buildTask1PlainTextDossier(params: {
  identity: Task1SubmissionIdentity;
  risks: RiskAssessmentRow[];
  requirements: SecurityRequirementRow[];
  waps: SiteWapState[];
  evaluation: Task1DesignEvaluation;
}): string {
  const { identity, risks, requirements, waps, evaluation } = params;
  const names = buildTask1SubmissionFileNames(identity);
  const lines: string[] = [
    '====================================================================',
    `T-LEVEL CYBER SECURITY MOCK · ${CSDC_TASK1_BRIEF.taskTitle.toUpperCase()}`,
    `Scenario: ${CSDC_TASK1_BRIEF.title} (${CSDC_TASK1_BRIEF.mockCode})`,
    `Candidate: ${identity.regNumber || 'Guest'} · ${identity.surname || 'Student'}, ${identity.firstInitial || 'X'}`,
    `Export Reference: ${names.riskAssessment.replace('.html', '.pdf')}`,
    '====================================================================',
    `TOTAL SCORE: ${evaluation.totalMarks} / 51 (${evaluation.percent}% · ${evaluation.grade})`,
    `  - Activity A (Risk Assessment):       ${evaluation.activityA.marks} / 18 (Band ${evaluation.activityA.band})`,
    `  - Activity B (Security Requirements): ${evaluation.activityB.marks} / 18 (Band ${evaluation.activityB.band})`,
    `  - Activity C (Packet Tracer Sim):     ${evaluation.activityC.marks} / 9  (Band ${evaluation.activityC.band})`,
    `  - Quality of Communication:           ${evaluation.qoc.marks} / 6`,
    '',
    '--- ACTIVITY A: RISK ASSESSMENT ---',
  ];

  if (risks.length === 0) {
    lines.push('  (No risks entered)');
  } else {
    risks.forEach((r, idx) => {
      lines.push(
        `[R${idx + 1}] (${r.domainTag.toUpperCase()}) Threat: ${r.threat}`,
        `     Likelihood: ${r.likelihood} — ${r.likelihoodReason}`,
        `     Vulnerability: ${r.vulnerability}`,
        `     Assets: ${r.assets}`,
        `     Impact: ${r.impact}`,
        ...(r.additionalInfo ? [`     Notes: ${r.additionalInfo}`] : []),
        ''
      );
    });
  }

  lines.push('--- ACTIVITY B: SECURITY REQUIREMENTS ---');
  if (requirements.length === 0) {
    lines.push('  (No security requirements entered)');
  } else {
    requirements.forEach((req, idx) => {
      const riskIdx = risks.findIndex((r) => r.id === req.linkedRiskId);
      const linkLabel = riskIdx >= 0 ? `R${riskIdx + 1}` : 'Unlinked';
      lines.push(
        `[REQ${idx + 1}] (${req.category}) ${req.measureName} [Mitigates: ${linkLabel}]`,
        `       How Used: ${req.howUsed}`,
        `       Location/Device: ${req.locationOrDevice}`,
        `       Network Security Impact: ${req.securityImpact}`,
        ''
      );
    });
  }

  lines.push('--- ACTIVITY C: NETWORK & WIRELESS SIMULATION ---');
  evaluation.activityC.objectives.forEach((o) => {
    lines.push(
      `  [${o.met ? 'PASS' : 'MISS'}] ${o.title} (${o.deviceLabel}) · ${o.earned}/${o.marks}m — ${o.detail}`
    );
  });
  lines.push('');
  lines.push('Discovery Zone Wireless Access Points (WAP-A to WAP-D):');
  waps.forEach((w) => {
    lines.push(
      `  - ${w.label}: SSID="${w.ssid}" | Security=${w.securityMode} | VLAN=${w.assignedVlan} | TX=${w.txPower}`
    );
  });
  lines.push('');
  lines.push('Cisco IOS CLI Transcript:');
  if (evaluation.activityC.commandTranscript.length === 0) {
    lines.push('  (No commands entered)');
  } else {
    evaluation.activityC.commandTranscript.forEach((t) => lines.push(`  ${t}`));
  }

  lines.push('');
  lines.push('--- EXAMINER FEEDBACK RECEIVED BY STUDENT ---');
  lines.push(`Quality of Communication (${evaluation.qoc.marks}/6): ${evaluation.qoc.feedback}`);
  if (evaluation.qoc.matchedTerms.length > 0) {
    lines.push(`  Industry Vocabulary Detected: ${evaluation.qoc.matchedTerms.join(', ')}`);
  }
  const allStrengths = [
    ...evaluation.activityA.strengths,
    ...evaluation.activityB.strengths,
  ];
  const allImprovements = [
    ...evaluation.activityA.improvements,
    ...evaluation.activityB.improvements,
  ];
  if (allStrengths.length > 0) {
    lines.push('Strengths:');
    allStrengths.forEach((s) => lines.push(`  + ${s}`));
  }
  if (allImprovements.length > 0) {
    lines.push('Areas to Improve:');
    allImprovements.forEach((imp) => lines.push(`  > ${imp}`));
  }

  return lines.join('\n');
}

export function buildPrintableRiskAssessmentHtml(params: {
  identity: Task1SubmissionIdentity;
  risks: RiskAssessmentRow[];
  evaluation: Task1DesignEvaluation;
}): string {
  const { identity, risks, evaluation } = params;
  const rowsHtml =
    risks.length === 0
      ? `<tr><td colspan="6">No risk entries recorded.</td></tr>`
      : risks
          .map(
            (r, idx) => `<tr>
        <td><strong>R${idx + 1}</strong><br/><small>${escapeHtml(r.domainTag.toUpperCase())}</small></td>
        <td>${escapeHtml(r.threat)}</td>
        <td><strong>${escapeHtml(r.likelihood)}</strong><br/>${escapeHtml(r.likelihoodReason)}</td>
        <td>${escapeHtml(r.vulnerability)}</td>
        <td>${escapeHtml(r.assets)}</td>
        <td>${escapeHtml(r.impact)}${r.additionalInfo ? `<br/><small><em>Note: ${escapeHtml(r.additionalInfo)}</em></small>` : ''}</td>
      </tr>`
          )
          .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Task 1 Risk Assessment — CSDC Bristol Harbourside</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; line-height: 1.45; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { color: #475569; margin-bottom: 16px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; vertical-align: top; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <h1>Activity A – Risk Assessment (Task 1 Practice Mock)</h1>
  <div class="meta">
    ${escapeHtml(CSDC_TASK1_BRIEF.title)} · ${escapeHtml(CSDC_TASK1_BRIEF.mockCode)}<br/>
    Candidate: ${escapeHtml(identity.regNumber || 'Guest')} · ${escapeHtml(identity.surname || 'Student')}, ${escapeHtml(identity.firstInitial || 'X')} · Mock Score: ${evaluation.activityA.marks}/18 (QoC: ${evaluation.qoc.marks}/6)
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:7%">ID</th>
        <th style="width:18%">Threat that could cause harm</th>
        <th style="width:15%">Likelihood of threat occurring</th>
        <th style="width:20%">Vulnerabilities / weaknesses</th>
        <th style="width:17%">Assets to be protected</th>
        <th style="width:23%">Possible impact or damage</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;
}

export function buildPrintableRequirementsHtml(params: {
  identity: Task1SubmissionIdentity;
  risks: RiskAssessmentRow[];
  requirements: SecurityRequirementRow[];
  evaluation: Task1DesignEvaluation;
}): string {
  const { identity, risks, requirements, evaluation } = params;
  const rowsHtml =
    requirements.length === 0
      ? `<tr><td colspan="6">No security requirements recorded.</td></tr>`
      : requirements
          .map((req, idx) => {
            const riskIdx = risks.findIndex((r) => r.id === req.linkedRiskId);
            const linkLabel = riskIdx >= 0 ? `R${riskIdx + 1}` : '—';
            return `<tr>
        <td><strong>REQ${idx + 1}</strong><br/><small>${escapeHtml(req.category)}</small></td>
        <td>${escapeHtml(linkLabel)}</td>
        <td><strong>${escapeHtml(req.measureName)}</strong></td>
        <td>${escapeHtml(req.howUsed)}</td>
        <td>${escapeHtml(req.locationOrDevice)}</td>
        <td>${escapeHtml(req.securityImpact)}</td>
      </tr>`;
          })
          .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Task 1 Security Requirements — CSDC Bristol Harbourside</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; line-height: 1.45; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { color: #475569; margin-bottom: 16px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; vertical-align: top; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <h1>Activity B – Security Requirements (Task 1 Practice Mock)</h1>
  <div class="meta">
    ${escapeHtml(CSDC_TASK1_BRIEF.title)} · ${escapeHtml(CSDC_TASK1_BRIEF.mockCode)}<br/>
    Candidate: ${escapeHtml(identity.regNumber || 'Guest')} · ${escapeHtml(identity.surname || 'Student')}, ${escapeHtml(identity.firstInitial || 'X')} · Mock Score: ${evaluation.activityB.marks}/18 (QoC: ${evaluation.qoc.marks}/6)
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:11%">ID &amp; Type</th>
        <th style="width:8%">Risk Ref</th>
        <th style="width:18%">Name of specific security measure</th>
        <th style="width:24%">Description of how it can be used</th>
        <th style="width:17%">Location or device</th>
        <th style="width:22%">Impact on network security</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;
}
