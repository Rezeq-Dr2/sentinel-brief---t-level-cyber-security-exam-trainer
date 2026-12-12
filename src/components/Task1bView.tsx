import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Crosshair } from 'lucide-react';
import { NetworkNode, ResponseFormat, Scenario, Task1bSubmission } from '../game/types';
import { calculateRiskScore, getRiskLevel } from '../game/scoring';
import { soundFx } from '../game/sound';
import { getTask1bValidationError, getTaskGuidance } from '../game/taskGuidance';
import { evaluateWrittenTask1bRationale } from '../game/writtenEvaluator';
import { TaskInstructionBanner } from './TaskInstructionBanner';
import { ExaminerXRayBar } from './ExaminerXRayBar';

interface Task1bViewProps {
  scenario: Scenario;
  responseFormat: ResponseFormat;
  submissions: Record<string, Task1bSubmission>;
  onSubmitRisk: (
    node: NetworkNode,
    input: {
      likelihood: 1 | 2 | 3 | 4 | 5;
      impact: 1 | 2 | 3 | 4 | 5;
      complianceDriver: string;
      writtenRationale?: string;
      writtenBand?: 1 | 2 | 3;
      writtenFeedback?: string;
    }
  ) => void;
  onAdvanceTo1c: () => void;
}

const LIKELIHOOD_LABELS: Record<number, string> = {
  5: 'Almost Certain',
  4: 'Likely',
  3: 'Possible',
  2: 'Unlikely',
  1: 'Rare',
};

const IMPACT_LABELS: Record<number, string> = {
  1: 'Negligible',
  2: 'Minor',
  3: 'Moderate',
  4: 'Major',
  5: 'Severe',
};

function getMatrixCellClasses(score: number, isSelected: boolean): string {
  const base =
    score >= 16
      ? 'bg-rose-950/75 border-rose-800/70 hover:bg-rose-900/80 text-rose-200'
      : score >= 10
      ? 'bg-orange-950/70 border-orange-800/60 hover:bg-orange-900/75 text-orange-200'
      : score >= 5
      ? 'bg-amber-950/60 border-amber-800/50 hover:bg-amber-900/70 text-amber-200'
      : 'bg-emerald-950/60 border-emerald-800/50 hover:bg-emerald-900/70 text-emerald-200';

  if (isSelected) {
    return `${base} ring-2 ring-white border-white shadow-md z-10 scale-[1.03]`;
  }
  return base;
}

export function Task1bView({
  scenario,
  responseFormat,
  submissions,
  onSubmitRisk,
  onAdvanceTo1c,
}: Task1bViewProps) {
  const vulnNodes = scenario.nodes.filter((n) => n.vulnerability !== null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(vulnNodes[0].id);
  const [pickedCell, setPickedCell] = useState<{
    likelihood: 1 | 2 | 3 | 4 | 5;
    impact: 1 | 2 | 3 | 4 | 5;
  } | null>(null);
  const [complianceDriver, setComplianceDriver] = useState<string>('');
  const [writtenRationale, setWrittenRationale] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');

  const selectedNode = vulnNodes.find((n) => n.id === selectedNodeId) ?? vulnNodes[0];
  const vuln = selectedNode.vulnerability!;
  const existingSub = submissions[selectedNode.id];

  const ratedCount = Object.keys(submissions).length;
  const allRated = ratedCount >= vulnNodes.length;

  useEffect(() => {
    setValidationError('');
    const sub = submissions[selectedNodeId];
    if (sub) {
      setPickedCell({ likelihood: sub.likelihood, impact: sub.impact });
      setComplianceDriver(sub.complianceDriver);
      setWrittenRationale(sub.writtenRationale ?? '');
    } else {
      setPickedCell(null);
      setComplianceDriver('');
      setWrittenRationale('');
    }
  }, [selectedNodeId, submissions]);

  const handleCellClick = (likelihood: 1 | 2 | 3 | 4 | 5, impact: 1 | 2 | 3 | 4 | 5) => {
    if (existingSub) return;
    soundFx.playClick();
    setPickedCell({ likelihood, impact });
    setValidationError('');
  };

  const guidance = getTaskGuidance('1b', scenario, responseFormat);
  const rationaleWordCount = writtenRationale.trim()
    ? writtenRationale.trim().split(/\s+/).length
    : 0;
  const liveRationaleEval = evaluateWrittenTask1bRationale({
    text: writtenRationale,
    scenario,
    node: selectedNode,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (existingSub) return;

    const err = getTask1bValidationError({
      hasPickedCell: Boolean(pickedCell),
      complianceDriver,
    });
    if (err || !pickedCell) {
      setValidationError(
        err ??
          'Complete Question 1 (click a cell on the 5×5 matrix) and Question 2 (select the primary compliance driver) before locking.'
      );
      soundFx.playError();
      return;
    }

    if (responseFormat === 'written' && rationaleWordCount < 6) {
      setValidationError(
        'Complete Question 3: write a brief 1–2 sentence rationale explaining your Likelihood and Impact score.'
      );
      soundFx.playError();
      return;
    }

    setValidationError('');
    onSubmitRisk(selectedNode, {
      likelihood: pickedCell.likelihood,
      impact: pickedCell.impact,
      complianceDriver,
      ...(responseFormat === 'written'
        ? {
            writtenRationale: writtenRationale.trim(),
            writtenBand: liveRationaleEval.band,
            writtenFeedback: liveRationaleEval.summaryFeedback,
          }
        : {}),
    });
  };

  const handleSelectNextUnrated = () => {
    const next = vulnNodes.find((n) => !submissions[n.id] && n.id !== selectedNodeId);
    if (next) {
      soundFx.playScanSelect();
      setSelectedNodeId(next.id);
    }
  };

  const activeScore = pickedCell
    ? calculateRiskScore(pickedCell.likelihood, pickedCell.impact)
    : null;
  const activeLevel = activeScore !== null ? getRiskLevel(activeScore) : null;

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      <TaskInstructionBanner guidance={guidance} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
        {/* Left: Interactive 5x5 Risk Assessment Matrix */}
        <section className="lg:col-span-7 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 bg-[#152030]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Task 1b · 5×5 Security Risk Assessment Matrix
              </h2>
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                {ratedCount} / {vulnNodes.length} Risks Rated
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Click one cell below to score <strong className="text-slate-100">Inherent Risk</strong>{' '}
              (before any new controls are applied): pick <strong className="text-slate-100">Likelihood</strong>{' '}
              (rows L1–L5) × <strong className="text-slate-100">Impact</strong> (columns I1–I5) for{' '}
              <span className="text-amber-300 font-medium">{selectedNode.name}</span>.
            </p>
          </div>

        {/* Matrix Grid Area */}
        <div className="flex-1 p-5 flex flex-col justify-center">
          <div className="grid grid-cols-[92px_repeat(5,minmax(0,1fr))] gap-2 items-stretch">
            {/* Rows: Likelihood 5 down to 1 */}
            {([5, 4, 3, 2, 1] as const).map((likelihood) => (
              <div key={`row-${likelihood}`} className="contents">
                <div className="flex flex-col justify-center pr-2 text-right">
                  <span className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                    L{likelihood}
                  </span>
                  <span className="text-[11px] text-slate-400 leading-tight">
                    {LIKELIHOOD_LABELS[likelihood]}
                  </span>
                </div>

                {([1, 2, 3, 4, 5] as const).map((impact) => {
                  const score = calculateRiskScore(likelihood, impact);
                  const level = getRiskLevel(score);
                  const isPicked =
                    pickedCell?.likelihood === likelihood && pickedCell?.impact === impact;
                  const isBenchmark =
                    Boolean(existingSub) &&
                    vuln.likelihood === likelihood &&
                    vuln.impact === impact;

                  // Other already-plotted risks on this cell
                  const plottedTags = vulnNodes
                    .map((n, idx) => ({ node: n, tag: `R${idx + 1}`, sub: submissions[n.id] }))
                    .filter(
                      (item) =>
                        item.sub &&
                        item.sub.likelihood === likelihood &&
                        item.sub.impact === impact
                    );

                  return (
                    <button
                      key={`cell-${likelihood}-${impact}`}
                      type="button"
                      disabled={Boolean(existingSub)}
                      onClick={() => handleCellClick(likelihood, impact)}
                      aria-label={`Likelihood ${likelihood} ${LIKELIHOOD_LABELS[likelihood]}, Impact ${impact} ${IMPACT_LABELS[impact]}, Risk Score ${score} ${level}`}
                      aria-pressed={isPicked}
                      className={`relative min-h-[60px] rounded-lg border p-2 flex flex-col items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        existingSub ? 'cursor-default' : 'cursor-pointer'
                      } ${getMatrixCellClasses(score, isPicked)}`}
                    >
                      <span className="font-mono text-base font-semibold tabular-nums">
                        {score}
                      </span>
                      <span className="text-[10px] opacity-80 leading-none mt-0.5">{level}</span>

                      {plottedTags.length > 0 && (
                        <div className="mt-1 flex items-center gap-1 font-mono text-[10px] font-semibold text-white">
                          {plottedTags.map((t) => t.tag).join(' ')}
                        </div>
                      )}

                      {isBenchmark && (
                        <span
                          title="Examiner Benchmark"
                          className="absolute top-1 right-1 text-emerald-300"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            {/* Bottom Impact Axis Labels */}
            <div className="text-[11px] font-mono text-slate-500 text-right pr-2 pt-1">
              L ↑ / I →
            </div>
            {([1, 2, 3, 4, 5] as const).map((impact) => (
              <div key={`col-${impact}`} className="text-center pt-1">
                <div className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                  I{impact}
                </div>
                <div className="text-[11px] text-slate-400 leading-tight">
                  {IMPACT_LABELS[impact]}
                </div>
              </div>
            ))}
          </div>

          {/* Unboxed Legend & Scoring Calibration Guide */}
          <div className="mt-5 pt-3.5 border-t border-slate-800/90 space-y-2.5 text-xs text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-emerald-400">1–4 Low</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">5–9 Medium</span>
                <span aria-hidden="true">·</span>
                <span className="text-orange-400">10–15 High</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-400">16–25 Critical</span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-300">
                <Crosshair className="w-3.5 h-3.5" />
                <span>Benchmark target shown after rating</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800/70 text-[11px] text-slate-300 leading-relaxed">
              <div>
                <strong className="text-slate-100">Likelihood (Rows):</strong> L5 = actively
                attacked or internet-exposed · L4 = high risk from weak config/past incident · L3 =
                realistic access opportunity.
              </div>
              <div>
                <strong className="text-slate-100">Impact (Columns):</strong> I5 = mass sensitive
                data breach, domain takeover, or major SLA halt · I4 = major data loss, fraud, or
                service outage.
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#101824] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Scores within ±1 cell earn Merit calibration credit; exact hits earn full Band 3 marks.
          </div>
          {allRated ? (
            <button
              type="button"
              onClick={onAdvanceTo1c}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Task 1c: Remediation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <span className="font-mono text-xs text-amber-400 tabular-nums">
              {vulnNodes.length - ratedCount} threats remaining
            </span>
          )}
        </div>
      </section>

      {/* Right: Threat Evidence & Impact Calibration Panel */}
      <section className="lg:col-span-5 flex flex-col bg-[#121B28] border border-slate-800 rounded-xl overflow-hidden">
        {/* Risk Queue Selector */}
        <div className="p-3.5 border-b border-slate-800 bg-[#152030] space-y-2">
          <div className="text-xs font-medium text-slate-300">
            Select a vulnerability to score ({vulnNodes.length} found in Task 1a):
          </div>
          <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Vulnerabilities to rate">
            {vulnNodes.map((node, index) => {
              const sub = submissions[node.id];
              const isSelected = node.id === selectedNodeId;
              return (
                <button
                  key={node.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    soundFx.playScanSelect();
                    setSelectedNodeId(node.id);
                  }}
                  className={`py-2 px-2 rounded-lg text-center border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/20 border-sky-400 text-slate-100'
                      : sub
                      ? 'bg-[#122320] border-emerald-700/60 text-emerald-300'
                      : 'bg-[#0B111A] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="font-mono text-xs font-semibold">R{index + 1}</div>
                  <div className="text-[10px] truncate mt-0.5">
                    {sub ? `${sub.pointsEarned}pts` : 'Pending'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Vulnerability Context Summary */}
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-amber-400">
              {selectedNode.name} · {vuln.ciaPillar} Exposure
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-100 leading-snug">
              {vuln.shortTitle}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{vuln.examiner1aExplanation}</p>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs text-slate-300">
              <strong className="font-semibold text-slate-100">Evidence Recap:</strong> Look for
              exposure clues (Likelihood) and data or downtime harm (Impact).
            </div>
            <pre className="p-3 rounded-lg bg-[#0B111A] border border-slate-800 font-mono text-[11px] text-slate-300 leading-relaxed whitespace-pre-wrap max-h-44 overflow-y-auto">
              {selectedNode.evidence.content}
            </pre>
          </div>

          {/* Question 1: Plotted Matrix Rating Readout */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-100">
              Question 1 of {responseFormat === 'written' ? 3 : 2} · Plot Inherent Risk on the 5×5
              Matrix
            </div>
            <div
              className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                pickedCell
                  ? 'bg-[#0E1623] border-sky-500/60'
                  : 'bg-[#17191F] border-amber-500/50'
              }`}
            >
              <div>
                <div className="text-[11px] text-slate-400">Your Matrix Selection</div>
                {pickedCell ? (
                  <>
                    <div className="font-mono text-sm font-semibold text-slate-100 mt-0.5 tabular-nums">
                      L{pickedCell.likelihood} ({LIKELIHOOD_LABELS[pickedCell.likelihood]}) × I
                      {pickedCell.impact} ({IMPACT_LABELS[pickedCell.impact]})
                    </div>
                    {!existingSub && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Click another matrix cell on the left to adjust before locking.
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-amber-300 mt-0.5 leading-snug">
                    ← Click a cell on the 5×5 matrix on the left to choose Likelihood (row) and
                    Impact (column).
                  </div>
                )}
              </div>
              {activeScore !== null && activeLevel && (
                <div className="text-right shrink-0">
                  <div className="font-mono text-xl font-bold text-slate-100 tabular-nums">
                    {activeScore}
                  </div>
                  <div className="text-xs font-semibold text-amber-400">{activeLevel}</div>
                </div>
              )}
            </div>
          </div>

          {!existingSub ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="compliance-driver-select"
                  className="block text-xs font-semibold text-slate-100"
                >
                  Question 2 of {responseFormat === 'written' ? 3 : 2} · Which UK law, standard, or
                  business penalty is the main driver?
                </label>
                <p className="text-xs text-slate-400 mt-0.5 mb-1.5">
                  Match the primary compliance or operational consequence to {scenario.companyName} (
                  {scenario.sector}).
                </p>
                <select
                  id="compliance-driver-select"
                  value={complianceDriver}
                  onChange={(e) => {
                    setComplianceDriver(e.target.value);
                    setValidationError('');
                  }}
                  className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="">Select primary compliance or operational driver...</option>
                  {scenario.complianceDriverOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {responseFormat === 'written' && (
                <div className="space-y-2">
                  <div>
                    <label
                      htmlFor="task1b-written-rationale"
                      className="block text-xs font-semibold text-slate-100"
                    >
                      Question 3 of 3 · Justify your Likelihood × Impact score in writing
                    </label>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Write 1–2 concise sentences explaining why exploitation is likely and what
                      harm it causes {scenario.companyName}.
                    </p>
                  </div>
                  <textarea
                    id="task1b-written-rationale"
                    rows={3}
                    value={writtenRationale}
                    onChange={(e) => {
                      setWrittenRationale(e.target.value);
                      setValidationError('');
                    }}
                    placeholder="e.g. Likelihood is high because the service is internet-exposed under active attack, and Impact is severe because compromise exposes sensitive records under UK GDPR..."
                    className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 leading-relaxed"
                  />
                  <ExaminerXRayBar evaluation={liveRationaleEval} wordCount={rationaleWordCount} />
                </div>
              )}

              {validationError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{validationError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Lock Risk Assessment Rating
              </button>
            </form>
          ) : (
            <div
              className={`rounded-lg border p-4 space-y-3 ${
                existingSub.manhattanError === 0 && existingSub.complianceMatch
                  ? 'border-emerald-600/60 bg-emerald-950/25'
                  : existingSub.pointsEarned >= 15
                  ? 'border-amber-600/60 bg-amber-950/25'
                  : 'border-rose-600/60 bg-rose-950/25'
              }`}
              data-testid="task1b-feedback"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {existingSub.manhattanError === 0 && existingSub.complianceMatch ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300">Exact Band 3 Calibration</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span className="text-amber-300">Examiner Calibration Review</span>
                    </>
                  )}
                </div>
                <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                  {existingSub.pointsEarned} / {existingSub.maxPoints} pts
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">{existingSub.feedback}</p>

              {!allRated ? (
                <button
                  type="button"
                  onClick={handleSelectNextUnrated}
                  className="w-full py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs transition-colors cursor-pointer"
                >
                  Rate Next Vulnerability
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAdvanceTo1c}
                  className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Continue to Task 1c: Remediation
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
