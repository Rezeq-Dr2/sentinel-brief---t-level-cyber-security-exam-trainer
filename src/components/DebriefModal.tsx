import { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Home,
  RotateCcw,
  Target,
} from 'lucide-react';
import {
  BoardroomPushbackSubmission,
  ExtendedDeliverablesSubmission,
  FinalExamReport,
  PacketLabSubmission,
  Scenario,
  Task1aSubmission,
  Task1bSubmission,
  Task1cSubmission,
} from '../game/types';
import { formatCurrencyGbp, formatTimeRemaining } from '../game/scoring';
import { buildPlainTextDossier, buildPrintableHtmlDossier } from '../game/dossierExport';
import { soundFx } from '../game/sound';

interface DebriefModalProps {
  scenario: Scenario;
  report: FinalExamReport;
  task1a: Record<string, Task1aSubmission>;
  task1b: Record<string, Task1bSubmission>;
  task1c: Record<string, Task1cSubmission>;
  pushback: BoardroomPushbackSubmission | null;
  packetLab?: PacketLabSubmission | null;
  extendedDeliverables?: ExtendedDeliverablesSubmission | null;
  hasNextScenario: boolean;
  studentId?: string;
  cloudSaveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onPlayAgain: () => void;
  onNextScenario: () => void;
  onReturnToTitle: () => void;
}

export function DebriefModal({
  scenario,
  report,
  task1a,
  task1b,
  task1c,
  pushback,
  packetLab,
  extendedDeliverables,
  hasNextScenario,
  studentId,
  cloudSaveStatus = 'idle',
  onPlayAgain,
  onNextScenario,
  onReturnToTitle,
}: DebriefModalProps) {
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopyScript = async () => {
    soundFx.playClick();
    const text = buildPlainTextDossier({
      scenario,
      report,
      task1a,
      task1b,
      task1c,
      pushback,
      packetLab,
      extendedDeliverables,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownloadDossier = () => {
    soundFx.playClick();
    const html = buildPrintableHtmlDossier({
      scenario,
      report,
      task1a,
      task1b,
      task1c,
      pushback,
      packetLab,
      extendedDeliverables,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sentinel-brief-${scenario.id}-dossier.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const gradeAccent =
    report.grade === 'Distinction'
      ? 'text-emerald-400'
      : report.grade === 'Merit'
      ? 'text-sky-400'
      : report.grade === 'Pass'
      ? 'text-amber-400'
      : 'text-rose-400';

  const taskRows = [
    {
      label: 'Task 1a · Asset & Vulnerability Audit',
      percent: report.task1aPercent,
      band: report.task1aBand,
    },
    {
      label: 'Task 1b · 5×5 Risk Matrix & Compliance',
      percent: report.task1bPercent,
      band: report.task1bBand,
    },
    {
      label: 'Task 1c · Budgeted Remediation & Justification',
      percent: report.task1cPercent,
      band: report.task1cBand,
    },
    ...(report.packetLabMax && report.packetLabMax > 0
      ? [
          {
            label: 'Task 1c (Practical Lab) · Cisco IOS CLI & Packet Verification',
            percent: Math.round(((report.packetLabPoints ?? 0) / report.packetLabMax) * 100),
            band: report.packetLabBand ?? 0,
          },
        ]
      : []),
    ...(report.extendedDeliverablesMax && report.extendedDeliverablesMax > 0
      ? [
          {
            label: 'Formal Written Exam Deliverables (3 Sections)',
            percent: Math.round(
              ((report.extendedDeliverablesPoints ?? 0) / report.extendedDeliverablesMax) * 100
            ),
            band: report.extendedDeliverablesBand ?? 0,
          },
        ]
      : []),
  ];

  const poRows = [
    {
      code: 'PO1',
      title: 'Apply procedures & controls to maintain digital security',
      score: report.poScores.po1,
    },
    {
      code: 'PO2',
      title: 'Propose remediation advice for a security risk assessment',
      score: report.poScores.po2,
    },
    {
      code: 'PO3',
      title: 'Evaluate & apply UK standards and legislation (GDPR / NCSC)',
      score: report.poScores.po3,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/90 overflow-y-auto p-4 md:p-8 flex items-start md:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debrief-title"
    >
      <div className="w-full max-w-4xl bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl overflow-hidden my-auto">
        {/* Top Result Header */}
        <div className="px-6 py-6 border-b border-slate-800 bg-[#152030] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0B111A] border border-slate-700 flex items-center justify-center shrink-0">
              <Award className={`w-7 h-7 ${gradeAccent}`} />
            </div>
            <div>
              <div className="text-xs text-slate-400">
                Examiner Debrief · {report.scenarioTitle} ·{' '}
                {report.mode === 'mock' ? 'Timed Mock' : 'Study Mode'}
                {studentId && (
                  <span className="ml-2 font-mono text-emerald-300">
                    · {studentId}{' '}
                    {cloudSaveStatus === 'saving'
                      ? '(Syncing...)'
                      : cloudSaveStatus === 'saved'
                      ? '(Saved to Cloud)'
                      : cloudSaveStatus === 'error'
                      ? '(Saved Locally)'
                      : ''}
                  </span>
                )}
              </div>
              <h2
                id="debrief-title"
                className={`font-display text-3xl font-bold leading-tight mt-0.5 ${gradeAccent}`}
                data-testid="final-grade"
              >
                {report.grade}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-6 text-right">
            <div>
              <div className="text-xs text-slate-400">Overall Score</div>
              <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {report.overallPercent}%
              </div>
              <div className="font-mono text-xs text-slate-400 tabular-nums">
                {report.totalPoints} / {report.maxPoints} pts
              </div>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-6">
          {/* 4 Key Run Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800">
              <div className="text-xs text-slate-400">Residual Risk Reduction</div>
              <div className="mt-1 font-mono text-base font-semibold text-emerald-400 tabular-nums">
                {report.averageInherentRisk} → {report.averageResidualRisk} / 25
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800">
              <div className="text-xs text-slate-400">Red Team Resilience</div>
              <div className="mt-1 font-mono text-base font-semibold text-sky-300 tabular-nums">
                {report.attacksBlocked ?? 0} / {report.totalAttacks ?? 4} Blocked
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Est. Loss {formatCurrencyGbp(report.simulatedLossGbp ?? 0)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800">
              <div className="text-xs text-slate-400">Budget Utilisation</div>
              <div className="mt-1 font-mono text-base font-semibold text-amber-400 tabular-nums">
                {formatCurrencyGbp(report.budgetSpent)} / {formatCurrencyGbp(report.budgetLimit)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#0E1623] border border-slate-800">
              <div className="text-xs text-slate-400">Sleuth &amp; Board Bonuses</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                +{(report.evidenceBonusPoints ?? 0) + (report.pushbackBonusPoints ?? 0)} pts
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Time {formatTimeRemaining(report.elapsedSeconds)}
              </div>
            </div>
          </div>

          {/* Two-Column Breakdown: Tasks 1a-1c Bands & Performance Outcomes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-4 rounded-lg bg-[#0E1623] border border-slate-800 space-y-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-200">
                Best-Fit Banding by Task (Bands 0–3)
              </h3>
              {taskRows.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200 font-medium">{row.label}</span>
                    <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                      Band {row.band} · {row.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#152030] overflow-hidden">
                    <div
                      className={`h-full ${
                        row.band === 3
                          ? 'bg-emerald-500'
                          : row.band === 2
                          ? 'bg-sky-500'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-lg bg-[#0E1623] border border-slate-800 space-y-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-200">
                T-Level Performance Outcomes Mastery
              </h3>
              {poRows.map((po) => (
                <div key={po.code} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200">
                      <strong className="font-mono text-sky-300">{po.code}</strong> · {po.title}
                    </span>
                    <span className="font-mono font-semibold text-slate-100 tabular-nums shrink-0">
                      {po.score}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#152030] overflow-hidden">
                    <div
                      className="h-full bg-sky-500"
                      style={{ width: `${po.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Examiner Commentary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-emerald-950/20 border border-emerald-800/50 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Demonstrated Strengths</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {report.strengths.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-amber-950/20 border border-amber-800/50 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Target className="w-4 h-4" />
                <span>Next Steps for Distinction (Band 3)</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {report.improvements.length > 0 ? (
                  report.improvements.map((imp) => <li key={imp}>• {imp}</li>)
                ) : (
                  <li>
                    • Distinction standard reached across all tasks! Try the next employer brief
                    under Timed Mock conditions.
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Action Row with Mock Dossier Export */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onReturnToTitle}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Scenario Menu</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadDossier}
                data-testid="download-dossier-btn"
                className="px-3.5 py-2 rounded-lg border border-sky-500/50 bg-sky-950/35 hover:border-sky-400 text-sky-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Dossier (.html)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyScript}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-[#152030] hover:border-slate-500 text-slate-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied Script!' : 'Copy Script'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className="px-4 py-2 rounded-lg border border-slate-600 bg-[#182538] hover:border-slate-400 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry Brief</span>
              </button>

              {hasNextScenario && (
                <button
                  type="button"
                  onClick={onNextScenario}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Next Employer Brief</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
