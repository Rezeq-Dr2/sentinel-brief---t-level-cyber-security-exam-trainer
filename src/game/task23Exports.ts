/**
 * Printable A4 / PDF-ready HTML Submission Packs for CSDC Task 2 and Task 3.
 * Matches Task 1's clean print-ready exam layout so students can submit uniform PDFs.
 */

import {
  TASK2_SPEC,
  Task2ArtifactDecision,
  Task2Evaluation,
  Task2PolicyClause,
} from './task2Engine';
import {
  IcoDecision,
  TASK3_SPEC,
  Task3DrAssetPlan,
  Task3Evaluation,
  Task3EvaluationSections,
  Task3IncidentResponse,
} from './task3Engine';

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BASE_PRINT_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 28px; line-height: 1.5; font-size: 13px; }
  .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  .title { font-size: 20px; font-weight: 700; margin: 0; color: #0f172a; }
  .subtitle { font-size: 12px; color: #475569; margin-top: 4px; }
  .score-box { border: 1.5px solid #0f172a; border-radius: 6px; padding: 8px 14px; text-align: right; background: #f8fafc; }
  .score-main { font-size: 16px; font-weight: 700; }
  .score-sub { font-size: 11px; color: #475569; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
  .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
  .kpi-val { font-size: 14px; font-weight: 700; margin-top: 2px; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 22px 0 10px 0; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
  .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; }
  .card-title { font-weight: 700; color: #0f172a; margin-bottom: 4px; }
  .meta { font-size: 11px; color: #475569; margin-bottom: 6px; }
  .pass { color: #047857; font-weight: 700; }
  .warn { color: #b45309; font-weight: 700; }
  .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  .no-print { margin-bottom: 16px; }
  .print-btn { background: #0f172a; color: #ffffff; border: none; padding: 8px 14px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; }
  @media print { .no-print { display: none; } body { margin: 14mm; } }
`;

export function buildPrintableTask2PackHtml(params: {
  studentId?: string;
  decisions: Record<string, Task2ArtifactDecision>;
  selectedFixes: Record<string, string>;
  clauses: Task2PolicyClause[];
  evaluation: Task2Evaluation;
}): string {
  const { studentId, decisions, selectedFixes, clauses, evaluation } = params;
  const generated = new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const artifactRows = TASK2_SPEC.artifacts
    .map((art) => {
      const dec = decisions[art.id];
      const citedLine =
        dec && dec.citedLineIndex !== null ? art.lines[dec.citedLineIndex] ?? '' : '';
      const evRow = evaluation.activityA.perArtifact.find((p) => p.artifactId === art.id);
      return `
        <tr>
          <td class="mono"><strong>${escapeHtml(art.code)}</strong><br/>${escapeHtml(art.systemName)}</td>
          <td>${escapeHtml(dec?.verdict || 'Untriaged')}${dec?.verdict === 'defect' ? `<br/><span class="meta">Severity: ${escapeHtml(dec.severity)}</span>` : ''}</td>
          <td class="mono">${citedLine && dec?.citedLineIndex !== null ? `L${dec.citedLineIndex + 1}: ${escapeHtml(citedLine)}` : '—'}</td>
          <td>${escapeHtml(dec?.rationale || '(No rationale entered)')}</td>
          <td><span class="${evRow?.correctVerdict ? 'pass' : 'warn'}">${evRow?.correctVerdict ? 'MATCH' : 'REVIEW'}</span><br/><span class="meta">${escapeHtml(evRow?.feedback ?? '')}</span></td>
        </tr>
      `;
    })
    .join('');

  const remediationRows = TASK2_SPEC.remediationTasks
    .map((task) => {
      const picked = task.options.find((o) => o.id === selectedFixes[task.id]);
      const ev = evaluation.activityB.perTask.find((p) => p.taskId === task.id);
      return `
        <tr>
          <td><strong>${escapeHtml(task.title)}</strong><br/><span class="meta">${escapeHtml(task.systemName)}</span></td>
          <td>${escapeHtml(picked?.label ?? '(No fix selected)')}</td>
          <td class="mono">${escapeHtml(picked?.commandPreview ?? '—')}</td>
          <td><span class="${ev?.passed ? 'pass' : 'warn'}">${ev?.passed ? 'VERIFIED' : 'NEEDS FIX'}</span><br/><span class="meta">${escapeHtml(ev?.feedback ?? '')}</span></td>
        </tr>
      `;
    })
    .join('');

  const policyCards =
    clauses.length === 0
      ? '<p class="meta">(No policy clauses drafted)</p>'
      : clauses
          .map((c, idx) => {
            const linkedArt = TASK2_SPEC.artifacts.find((a) => a.id === c.linkedArtifactId);
            return `
          <div class="card">
            <div class="card-title">Policy Clause P${idx + 1} · ${escapeHtml(c.domain)} — ${escapeHtml(c.title || '(Untitled)')}</div>
            <div class="meta">Linked Defect: ${escapeHtml(linkedArt ? `${linkedArt.code} (${linkedArt.systemName})` : 'Unlinked')} · Review Cycle: ${escapeHtml(c.reviewCycle || 'Unspecified')}</div>
            <div><strong>Mandatory Policy Rule:</strong> ${escapeHtml(c.policyRule || '(Empty)')}</div>
            <div style="margin-top:4px;"><strong>Technical / Procedural Enforcement:</strong> ${escapeHtml(c.enforcement || '(Empty)')}</div>
          </div>
        `;
          })
          .join('');

  const feedbackList = [
    ...evaluation.activityA.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityB.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityC.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityA.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
    ...evaluation.activityB.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
    ...evaluation.activityC.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
  ].join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Task 2 Submission Pack — ${escapeHtml(studentId || 'Candidate')}</title>
  <style>${BASE_PRINT_STYLES}</style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <h1 class="title">T-Level Cyber Security · Task 2 Submission Pack</h1>
      <div class="subtitle">${escapeHtml(TASK2_SPEC.title)} · Candidate: <strong>${escapeHtml(studentId || 'Guest Candidate')}</strong> · Generated ${escapeHtml(generated)}</div>
    </div>
    <div class="score-box">
      <div class="score-main">${escapeHtml(evaluation.grade)} · ${evaluation.totalMarks}/45</div>
      <div class="score-sub">${evaluation.percent}% Overall</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Activity A · Defect Triage</div><div class="kpi-val">${evaluation.activityA.marks}/15 (Band ${evaluation.activityA.band})</div></div>
    <div class="kpi"><div class="kpi-label">Activity B · Patching &amp; Scan</div><div class="kpi-val">${evaluation.activityB.marks}/15 (Band ${evaluation.activityB.band})</div></div>
    <div class="kpi"><div class="kpi-label">Activity C · InfoSec Policy</div><div class="kpi-val">${evaluation.activityC.marks}/9 (Band ${evaluation.activityC.band})</div></div>
    <div class="kpi"><div class="kpi-label">Quality of Communication</div><div class="kpi-val">${evaluation.qoc.marks}/6 (${evaluation.qoc.matchedTerms.length} terms)</div></div>
  </div>

  <h2>Activity A · Vulnerability &amp; Defect Register</h2>
  <table>
    <thead>
      <tr>
        <th style="width:16%">Artifact</th>
        <th style="width:14%">Verdict</th>
        <th style="width:22%">Cited Evidence</th>
        <th style="width:28%">Candidate Rationale</th>
        <th style="width:20%">Examiner Check</th>
      </tr>
    </thead>
    <tbody>${artifactRows}</tbody>
  </table>

  <h2>Activity B · Technical Remediation &amp; Verification Rescan</h2>
  <table>
    <thead>
      <tr>
        <th style="width:22%">Target Defect</th>
        <th style="width:26%">Applied Remediation</th>
        <th style="width:28%">Configuration / Fix</th>
        <th style="width:24%">Verification Scan</th>
      </tr>
    </thead>
    <tbody>${remediationRows}</tbody>
  </table>

  <h2>Activity C · Information Security Policy Clauses</h2>
  ${policyCards}

  <h2>Examiner Feedback Summary</h2>
  <ul>${feedbackList}</ul>
  <p><strong>Quality of Communication (${evaluation.qoc.marks}/6):</strong> ${escapeHtml(evaluation.qoc.feedback)}</p>

  <div class="footer">
    <span>Sentinel Brief · CSDC Bristol Harbourside (${escapeHtml(TASK2_SPEC.mockCode)})</span>
    <span>Candidate: ${escapeHtml(studentId || 'Guest')}</span>
  </div>
</body>
</html>`;
}

export function buildPrintableTask3PackHtml(params: {
  studentId?: string;
  incidentResponses: Record<string, Task3IncidentResponse>;
  icoDecision: IcoDecision;
  icoJustification: string;
  drPlans: Record<string, Task3DrAssetPlan>;
  evaluationSections: Task3EvaluationSections;
  evaluation: Task3Evaluation;
}): string {
  const {
    studentId,
    incidentResponses,
    icoDecision,
    icoJustification,
    drPlans,
    evaluationSections,
    evaluation,
  } = params;
  const generated = new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const stageRows = TASK3_SPEC.incidentStages
    .map((st) => {
      const resp = incidentResponses[st.id];
      const chosen = st.actions.find((a) => a.id === resp?.selectedActionId);
      const ev = evaluation.activityA.perStage.find((p) => p.stageId === st.id);
      return `
        <tr>
          <td><strong>${escapeHtml(st.alertTitle)}</strong><br/><span class="mono">${escapeHtml(st.timestamp)} · ${escapeHtml(st.source)}</span></td>
          <td>${escapeHtml(resp?.selectedPhase || 'Unselected')}</td>
          <td>${escapeHtml(chosen?.label ?? '(No action selected)')}<br/><span class="meta">${escapeHtml(resp?.rationale || '')}</span></td>
          <td><span class="${ev?.actionCorrect && ev?.phaseCorrect ? 'pass' : 'warn'}">${ev?.actionCorrect && ev?.phaseCorrect ? 'OPTIMAL' : 'REVIEW'}</span><br/><span class="meta">${escapeHtml(ev?.feedback ?? '')}</span></td>
        </tr>
      `;
    })
    .join('');

  const icoLabel =
    icoDecision === 'notify_72h'
      ? 'Notify ICO within 72 hours & assess donor notification'
      : icoDecision === 'log_internal_only'
        ? 'Log internally only'
        : icoDecision === 'wait_for_ransom'
          ? 'Wait 14 days before deciding'
          : 'Unselected';

  const drRows = TASK3_SPEC.drAssets
    .map((spec) => {
      const plan = drPlans[spec.id];
      const ev = evaluation.activityB.perAsset.find((p) => p.assetId === spec.id);
      const isCalibrated = Boolean(ev?.rtoOk && ev?.rpoOk && ev?.backupOk);
      return `
        <tr>
          <td><strong>${escapeHtml(spec.name)}</strong><br/><span class="meta">${escapeHtml(spec.criticality)}</span></td>
          <td class="mono">RTO: ${escapeHtml(plan?.rto || '—')}<br/>RPO: ${escapeHtml(plan?.rpo || '—')}<br/>Tier: ${escapeHtml(plan?.backupTier || '—')}</td>
          <td>${escapeHtml(plan?.recoverySteps || '(No recovery runbook entered)')}<br/><span class="meta"><strong>Test:</strong> ${escapeHtml(plan?.verificationTest || '—')}</span></td>
          <td><span class="${isCalibrated ? 'pass' : 'warn'}">${isCalibrated ? 'CALIBRATED' : 'ADJUST'}</span><br/><span class="meta">${escapeHtml(ev?.feedback ?? '')}</span></td>
        </tr>
      `;
    })
    .join('');

  const evalCards = TASK3_SPEC.evaluationPrompts
    .map(
      (p) => `
      <div class="card">
        <div class="card-title">${escapeHtml(p.title)}</div>
        <div>${escapeHtml(evaluationSections[p.key] || '(Section left blank)')}</div>
      </div>
    `
    )
    .join('');

  const feedbackList = [
    ...evaluation.activityA.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityB.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityC.strengths.map((s) => `<li class="pass">Strength: ${escapeHtml(s)}</li>`),
    ...evaluation.activityA.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
    ...evaluation.activityB.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
    ...evaluation.activityC.improvements.map((i) => `<li class="warn">Improve: ${escapeHtml(i)}</li>`),
  ].join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Task 3 Submission Pack — ${escapeHtml(studentId || 'Candidate')}</title>
  <style>${BASE_PRINT_STYLES}</style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <h1 class="title">T-Level Cyber Security · Task 3 Submission Pack</h1>
      <div class="subtitle">${escapeHtml(TASK3_SPEC.title)} · Candidate: <strong>${escapeHtml(studentId || 'Guest Candidate')}</strong> · Generated ${escapeHtml(generated)}</div>
    </div>
    <div class="score-box">
      <div class="score-main">${escapeHtml(evaluation.grade)} · ${evaluation.totalMarks}/45</div>
      <div class="score-sub">${evaluation.percent}% Overall</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Activity A · Incident Response</div><div class="kpi-val">${evaluation.activityA.marks}/15 (Band ${evaluation.activityA.band})</div></div>
    <div class="kpi"><div class="kpi-label">Activity B · DR &amp; Continuity</div><div class="kpi-val">${evaluation.activityB.marks}/15 (Band ${evaluation.activityB.band})</div></div>
    <div class="kpi"><div class="kpi-label">Activity C · Evaluation</div><div class="kpi-val">${evaluation.activityC.marks}/9 (Band ${evaluation.activityC.band})</div></div>
    <div class="kpi"><div class="kpi-label">Quality of Communication</div><div class="kpi-val">${evaluation.qoc.marks}/6 (${evaluation.qoc.matchedTerms.length} terms)</div></div>
  </div>

  <h2>Activity A · Live Incident Response Timeline &amp; ICO Decision</h2>
  <table>
    <thead>
      <tr>
        <th style="width:24%">Incident Stage</th>
        <th style="width:14%">NCSC Phase</th>
        <th style="width:36%">Action &amp; Rationale</th>
        <th style="width:26%">Examiner Check</th>
      </tr>
    </thead>
    <tbody>${stageRows}</tbody>
  </table>
  <div class="card">
    <div class="card-title">UK GDPR Art. 33 · ICO 72-Hour Decision: <span class="${evaluation.activityA.icoCorrect ? 'pass' : 'warn'}">${escapeHtml(icoLabel)}</span></div>
    <div>${escapeHtml(icoJustification || '(No justification entered)')}</div>
  </div>

  <h2>Activity B · Disaster Recovery &amp; Business Continuity Plan</h2>
  <table>
    <thead>
      <tr>
        <th style="width:22%">System Asset</th>
        <th style="width:22%">RTO / RPO / Tier</th>
        <th style="width:34%">Recovery Runbook &amp; Verification</th>
        <th style="width:22%">Calibration</th>
      </tr>
    </thead>
    <tbody>${drRows}</tbody>
  </table>

  <h2>Activity C · Trustee Solution Evaluation Report</h2>
  ${evalCards}

  <h2>Examiner Feedback Summary</h2>
  <ul>${feedbackList}</ul>
  <p><strong>Quality of Communication (${evaluation.qoc.marks}/6):</strong> ${escapeHtml(evaluation.qoc.feedback)}</p>

  <div class="footer">
    <span>Sentinel Brief · CSDC Bristol Harbourside (${escapeHtml(TASK3_SPEC.mockCode)})</span>
    <span>Candidate: ${escapeHtml(studentId || 'Guest')}</span>
  </div>
</body>
</html>`;
}
