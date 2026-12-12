import {
  BoardroomPushbackSubmission,
  ExtendedDeliverablesSubmission,
  FinalExamReport,
  PacketLabSubmission,
  Scenario,
  Task1aSubmission,
  Task1bSubmission,
  Task1cSubmission,
} from './types';
import { calculateRiskScore, formatCurrencyGbp, formatTimeRemaining } from './scoring';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface DossierParams {
  scenario: Scenario;
  report: FinalExamReport;
  task1a: Record<string, Task1aSubmission>;
  task1b: Record<string, Task1bSubmission>;
  task1c: Record<string, Task1cSubmission>;
  pushback: BoardroomPushbackSubmission | null;
  packetLab?: PacketLabSubmission | null;
  extendedDeliverables?: ExtendedDeliverablesSubmission | null;
}

export function buildPlainTextDossier(params: DossierParams): string {
  const { scenario, report, task1a, task1b, task1c, pushback, packetLab, extendedDeliverables } = params;
  const lines: string[] = [];

  lines.push('====================================================================');
  lines.push(`SENTINEL BRIEF — T-LEVEL CYBER SECURITY MOCK ASSESSMENT DOSSIER`);
  lines.push('====================================================================');
  lines.push(`Employer Brief: ${scenario.title} (${scenario.companyName})`);
  lines.push(`Mode: ${report.mode === 'mock' ? 'Timed Mock' : 'Study Mode'} · Format: ${report.responseFormat === 'written' ? 'Written Exam Mode' : 'Guided Options'}`);
  lines.push(`Overall Grade: ${report.grade} (${report.overallPercent}% — ${report.totalPoints}/${report.maxPoints} pts)`);
  lines.push(`Completion Time: ${formatTimeRemaining(report.elapsedSeconds)} · Budget Used: ${formatCurrencyGbp(report.budgetSpent)} / ${formatCurrencyGbp(report.budgetLimit)}`);
  lines.push(`Bands: Task 1a Band ${report.task1aBand} (${report.task1aPercent}%) | Task 1b Band ${report.task1bBand} (${report.task1bPercent}%) | Task 1c Band ${report.task1cBand} (${report.task1cPercent}%)`);
  lines.push('');

  lines.push('--- TASK 1A: ASSET SCOPING & VULNERABILITY AUDIT ---');
  for (const node of scenario.nodes) {
    const sub = task1a[node.id];
    if (!sub) continue;
    lines.push(`• ${node.name} (${node.ipOrZone}): ${sub.flaggedAsVulnerable ? 'FLAGGED VULNERABLE' : 'VERIFIED COMPLIANT'} [${sub.pointsEarned}/${sub.maxPoints} pts]`);
    if (sub.flaggedAsVulnerable) {
      lines.push(`  Student Answer: Vulnerability: ${sub.vulnerabilityType ?? '-'} | CIA: ${sub.ciaPillar ?? '-'} | Vector: ${sub.threatVector ?? '-'}`);
    }
    if (sub.citedLineText) {
      lines.push(`  Cited Evidence Line: "${sub.citedLineText}" (+${sub.evidenceBonusPoints ?? 0} sleuth bonus)`);
    }
    if (sub.feedback) {
      lines.push(`  Feedback Received: ${sub.feedback}`);
    }
  }
  lines.push('');

  lines.push('--- TASK 1B: 5x5 RISK ASSESSMENT & COMPLIANCE ---');
  for (const node of scenario.nodes.filter((n) => n.vulnerability !== null)) {
    const sub = task1b[node.id];
    if (!sub) continue;
    const score = calculateRiskScore(sub.likelihood, sub.impact);
    const target = node.vulnerability!;
    lines.push(`• ${node.name} (${target.shortTitle}): Student L${sub.likelihood} × I${sub.impact} = ${score}/25 (Benchmark: L${target.likelihood}×I${target.impact}) | Driver: ${sub.complianceDriver} [${sub.pointsEarned}/${sub.maxPoints} pts]`);
    if (sub.writtenRationale) {
      lines.push(`  Written Rationale (Band ${sub.writtenBand ?? '-'}): ${sub.writtenRationale}`);
    }
    if (sub.feedback) {
      lines.push(`  Feedback Received: ${sub.feedback}`);
    }
  }
  lines.push('');

  lines.push('--- TASK 1C: BUDGETED REMEDIATION & BOARD JUSTIFICATION ---');
  for (const node of scenario.nodes.filter((n) => n.vulnerability !== null)) {
    const sub = task1c[node.id];
    if (!sub) continue;
    const ctrl = scenario.controlCatalog.find((c) => c.id === sub.controlId);
    const chosenOpt = node.vulnerability!.justifications.find((j) => j.id === sub.justificationId);
    lines.push(`• ${node.name}: ${ctrl?.name ?? sub.controlId} (${formatCurrencyGbp(sub.cost)}) | Fit: ${sub.controlFit.toUpperCase()} | Risk ${sub.inherentRisk} → ${sub.residualRisk} | Justification Band ${sub.justificationBand} [${sub.pointsEarned}/${sub.maxPoints} pts]`);
    lines.push(`  Justification: ${sub.writtenJustification ?? chosenOpt?.text ?? '-'}`);
    if (sub.feedback) {
      lines.push(`  Feedback Received: ${sub.feedback}`);
    }
  }
  lines.push('');

  if (pushback) {
    lines.push('--- BOARDROOM PUSHBACK DEFENCE ---');
    lines.push(`Result: Band ${pushback.band} (+${pushback.bonusPoints}/${pushback.maxBonusPoints} bonus pts)`);
    if (pushback.writtenResponse) {
      lines.push(`Student Rebuttal: ${pushback.writtenResponse}`);
    }
    lines.push(`Executive Reply: ${pushback.executiveReply}`);
    lines.push('');
  }

  if (packetLab) {
    lines.push('--- TASK 1C (PRACTICAL LAB): CISCO IOS CLI & PACKET VERIFICATION ---');
    lines.push(
      `Lab Score: Band ${packetLab.band} (${packetLab.pointsEarned}/${packetLab.maxPoints} pts · ${packetLab.objectivesMetCount}/${packetLab.totalObjectives} objectives · ${packetLab.probesPassedCount}/${packetLab.totalProbes} packet probes)`
    );
    for (const obj of packetLab.objectiveSummaries) {
      lines.push(
        `• [${obj.met ? 'VERIFIED' : 'PENDING'}] ${obj.deviceHostname} — ${obj.title}: ${obj.detail}`
      );
    }
    if (packetLab.commandTranscript.length > 0) {
      lines.push('CLI Command Transcript:');
      for (const entry of packetLab.commandTranscript) {
        lines.push(`  ${entry}`);
      }
    }
    lines.push('');
  }

  if (extendedDeliverables) {
    lines.push('--- FORMAL WRITTEN EXAM DELIVERABLES (EXAM-SCALE REPORT) ---');
    lines.push(
      `Overall Deliverables Band: Band ${extendedDeliverables.overallBand} (${extendedDeliverables.totalPoints}/${extendedDeliverables.maxPoints} pts)`
    );
    const sections = [
      extendedDeliverables.executiveSummary,
      extendedDeliverables.phasedRoadmap,
      extendedDeliverables.testingAndDr,
    ];
    for (const sec of sections) {
      lines.push(`\n[${sec.title}] · Band ${sec.band} · ${sec.wordCount} words (${sec.pointsEarned}/${sec.maxPoints} pts)`);
      lines.push(sec.text || '(No response provided)');
      lines.push(`Examiner Note: ${sec.feedback}`);
    }
    lines.push('');
  }

  lines.push('--- EXAMINER SUMMARY ---');
  for (const s of report.strengths) lines.push(`+ ${s}`);
  for (const imp of report.improvements) lines.push(`> ${imp}`);

  return lines.join('\n');
}

export function buildPrintableHtmlDossier(params: DossierParams): string {
  const { scenario, report, task1a, task1b, task1c, pushback, packetLab, extendedDeliverables } = params;

  const task1aRows = scenario.nodes
    .map((node) => {
      const sub = task1a[node.id];
      if (!sub) return '';
      return `<tr>
        <td><strong>${escapeHtml(node.name)}</strong><br/><span class="muted">${escapeHtml(node.ipOrZone)}</span></td>
        <td>${sub.flaggedAsVulnerable ? 'Vulnerable' : 'Compliant'}</td>
        <td>${sub.flaggedAsVulnerable ? `${escapeHtml(sub.vulnerabilityType ?? '-')} · <strong>${escapeHtml(sub.ciaPillar ?? '-')}</strong><br/><span class="muted">${escapeHtml(sub.threatVector ?? '')}</span>` : 'Verified secure'}${sub.citedLineText ? `<br/><code class="cite">Cited: ${escapeHtml(sub.citedLineText)}</code>` : ''}</td>
        <td class="num">${sub.pointsEarned}/${sub.maxPoints}</td>
      </tr>`;
    })
    .join('');

  const task1bRows = scenario.nodes
    .filter((n) => n.vulnerability !== null)
    .map((node) => {
      const sub = task1b[node.id];
      if (!sub) return '';
      const score = calculateRiskScore(sub.likelihood, sub.impact);
      return `<tr>
        <td><strong>${escapeHtml(node.name)}</strong><br/><span class="muted">${escapeHtml(node.vulnerability!.shortTitle)}</span></td>
        <td class="num">L${sub.likelihood} × I${sub.impact} = <strong>${score}</strong></td>
        <td>${escapeHtml(sub.complianceDriver)}${sub.writtenRationale ? `<div class="written"><strong>Written Rationale (Band ${sub.writtenBand ?? '-'}):</strong> ${escapeHtml(sub.writtenRationale)}</div>` : ''}</td>
        <td class="num">${sub.pointsEarned}/${sub.maxPoints}</td>
      </tr>`;
    })
    .join('');

  const task1cRows = scenario.nodes
    .filter((n) => n.vulnerability !== null)
    .map((node) => {
      const sub = task1c[node.id];
      if (!sub) return '';
      const ctrl = scenario.controlCatalog.find((c) => c.id === sub.controlId);
      const chosenOpt = node.vulnerability!.justifications.find((j) => j.id === sub.justificationId);
      const justText = sub.writtenJustification ?? chosenOpt?.text ?? '-';
      return `<tr>
        <td><strong>${escapeHtml(node.name)}</strong><br/><span class="muted">${escapeHtml(ctrl?.name ?? sub.controlId)} (${formatCurrencyGbp(sub.cost)})</span></td>
        <td class="num">${sub.inherentRisk} → ${sub.residualRisk}</td>
        <td><div class="written"><strong>Band ${sub.justificationBand} Justification:</strong> ${escapeHtml(justText)}</div></td>
        <td class="num">${sub.pointsEarned}/${sub.maxPoints}</td>
      </tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Sentinel Brief Mock Dossier — ${escapeHtml(scenario.title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 24px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; color: #1e293b; }
  .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .box .lbl { font-size: 11px; color: #64748b; text-transform: uppercase; }
  .box .val { font-size: 18px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 14px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 600; }
  .num { text-align: right; white-space: nowrap; font-family: ui-monospace, monospace; }
  .muted { color: #64748b; font-size: 11.5px; }
  .cite { display: inline-block; margin-top: 4px; font-size: 11px; background: #fef3c7; padding: 2px 5px; border-radius: 4px; }
  .written { margin-top: 4px; background: #f8fafc; padding: 6px 8px; border-radius: 4px; border: 1px solid #e2e8f0; }
</style>
</head>
<body>
  <h1>Sentinel Brief — T-Level Cyber Security Mock Dossier</h1>
  <div class="meta">
    <strong>${escapeHtml(scenario.title)}</strong> (${escapeHtml(scenario.companyName)}) ·
    ${report.mode === 'mock' ? 'Timed Mock Conditions' : 'Study Mode'} ·
    ${report.responseFormat === 'written' ? 'Written Exam Mode' : 'Guided Options'} ·
    Time: ${formatTimeRemaining(report.elapsedSeconds)}
  </div>
  <div class="summary">
    <div class="box"><div class="lbl">Overall Grade</div><div class="val">${escapeHtml(report.grade)} (${report.overallPercent}%)</div></div>
    <div class="box"><div class="lbl">Task Bands</div><div class="val">1a: B${report.task1aBand} · 1b: B${report.task1bBand} · 1c: B${report.task1cBand}</div></div>
    <div class="box"><div class="lbl">Budget Used</div><div class="val">${formatCurrencyGbp(report.budgetSpent)} / ${formatCurrencyGbp(report.budgetLimit)}</div></div>
    <div class="box"><div class="lbl">Risk Reduction</div><div class="val">${report.averageInherentRisk} → ${report.averageResidualRisk} / 25</div></div>
  </div>

  <h2>Task 1a · Asset Scoping &amp; Evidence Citations</h2>
  <table><thead><tr><th>Asset</th><th>Decision</th><th>Classification &amp; Cited Evidence</th><th class="num">Pts</th></tr></thead><tbody>${task1aRows}</tbody></table>

  <h2>Task 1b · 5×5 Risk Assessment &amp; Rationales</h2>
  <table><thead><tr><th>Vulnerability</th><th class="num">Score</th><th>Compliance Driver &amp; Rationale</th><th class="num">Pts</th></tr></thead><tbody>${task1bRows}</tbody></table>

  <h2>Task 1c · Proportionate Remediation &amp; Board Justifications</h2>
  <table><thead><tr><th>Asset &amp; Control</th><th class="num">Risk</th><th>Board Justification</th><th class="num">Pts</th></tr></thead><tbody>${task1cRows}</tbody></table>

  ${
    pushback
      ? `<h2>Boardroom Pushback Executive Defence</h2>
         <div class="written">
           <strong>Result:</strong> Band ${pushback.band} (+${pushback.bonusPoints}/${pushback.maxBonusPoints} pts)<br/>
           ${pushback.writtenResponse ? `<strong>Written Rebuttal:</strong> ${escapeHtml(pushback.writtenResponse)}<br/>` : ''}
           <strong>Executive Reply:</strong> ${escapeHtml(pushback.executiveReply)}
         </div>`
      : ''
  }
  ${
    packetLab
      ? `<h2>Task 1c (Practical Lab) · Cisco IOS Network &amp; Packet Verification (Band ${packetLab.band} · ${packetLab.pointsEarned}/${packetLab.maxPoints} pts)</h2>
         <table><thead><tr><th>Device &amp; Objective</th><th>Status</th><th>Verification Detail</th></tr></thead><tbody>
         ${packetLab.objectiveSummaries
           .map(
             (o) =>
               `<tr><td><strong>${escapeHtml(o.deviceHostname)}</strong><br/><span class="muted">${escapeHtml(o.title)}</span></td><td>${o.met ? 'VERIFIED' : 'PENDING'}</td><td>${escapeHtml(o.detail)}</td></tr>`
           )
           .join('')}
         </tbody></table>
         ${
           packetLab.commandTranscript.length > 0
             ? `<div class="written"><strong>CLI Command Transcript:</strong><br/><code>${packetLab.commandTranscript.map(escapeHtml).join('<br/>')}</code></div>`
             : ''
         }`
      : ''
  }
  ${
    extendedDeliverables
      ? `<h2>Formal Written Exam Deliverables (Band ${extendedDeliverables.overallBand} · ${extendedDeliverables.totalPoints}/${extendedDeliverables.maxPoints} pts)</h2>
         ${[
           extendedDeliverables.executiveSummary,
           extendedDeliverables.phasedRoadmap,
           extendedDeliverables.testingAndDr,
         ]
           .map(
             (sec) => `<div class="written" style="margin-bottom:10px;">
               <strong>${escapeHtml(sec.title)}</strong> (Band ${sec.band} · ${sec.wordCount} words · ${sec.pointsEarned}/${sec.maxPoints} pts)<br/>
               <p style="margin:6px 0;">${escapeHtml(sec.text || '(No response provided)')}</p>
               <div class="muted">${escapeHtml(sec.feedback)}</div>
             </div>`
           )
           .join('')}`
      : ''
  }
</body>
</html>`;
}
