import { Scenario, Task1cSubmission } from './types';
import { calculateRiskScore } from './scoring';

export type AttackOutcome = 'blocked' | 'contained' | 'breached';

export interface RedTeamAttackWave {
  waveNumber: number;
  nodeId: string;
  nodeName: string;
  attackName: string;
  threatVector: string;
  deployedControlName: string | null;
  outcome: AttackOutcome;
  inherentRisk: number;
  residualRisk: number;
  estimatedLossGbp: number;
  downtimeHours: number;
  recordsAffected: number;
  narrative: string;
}

export interface RedTeamSimulationSummary {
  waves: RedTeamAttackWave[];
  blockedCount: number;
  containedCount: number;
  breachedCount: number;
  totalEstimatedLossGbp: number;
  totalDowntimeHours: number;
  totalRecordsAffected: number;
}

const SCENARIO_IMPACT_SCALE: Record<
  string,
  { baseFinePerRisk: number; baseDowntimeHours: number; baseRecords: number }
> = {
  'pennine-medtech': { baseFinePerRisk: 3800, baseDowntimeHours: 6, baseRecords: 6000 },
  'severn-logistics': { baseFinePerRisk: 4500, baseDowntimeHours: 8, baseRecords: 1800 },
  'calder-finserve': { baseFinePerRisk: 6200, baseDowntimeHours: 5, baseRecords: 4200 },
  'meridian-healthcare': { baseFinePerRisk: 4900, baseDowntimeHours: 7, baseRecords: 9200 },
};

export function simulateRedTeamAttacks(
  scenario: Scenario,
  task1c: Record<string, Task1cSubmission>
): RedTeamSimulationSummary {
  const vulnNodes = scenario.nodes
    .filter((n) => n.vulnerability !== null)
    .sort((a, b) => {
      const ra = calculateRiskScore(a.vulnerability!.likelihood, a.vulnerability!.impact);
      const rb = calculateRiskScore(b.vulnerability!.likelihood, b.vulnerability!.impact);
      return rb - ra;
    });

  const scale = SCENARIO_IMPACT_SCALE[scenario.id] ?? {
    baseFinePerRisk: 4000,
    baseDowntimeHours: 6,
    baseRecords: 2500,
  };

  const waves: RedTeamAttackWave[] = vulnNodes.map((node, index) => {
    const vuln = node.vulnerability!;
    const inherentRisk = calculateRiskScore(vuln.likelihood, vuln.impact);
    const sub = task1c[node.id];
    const ctrl = sub ? scenario.controlCatalog.find((c) => c.id === sub.controlId) ?? null : null;

    if (sub && sub.controlFit === 'optimal') {
      return {
        waveNumber: index + 1,
        nodeId: node.id,
        nodeName: node.name,
        attackName: vuln.shortTitle,
        threatVector: vuln.threatVector,
        deployedControlName: ctrl?.name ?? null,
        outcome: 'blocked',
        inherentRisk,
        residualRisk: sub.residualRisk,
        estimatedLossGbp: 0,
        downtimeHours: 0,
        recordsAffected: 0,
        narrative: `REPELLED · ${ctrl?.name ?? 'Control'} blocked ${vuln.threatVector} before exploitation (risk reduced ${inherentRisk} → ${sub.residualRisk}).`,
      };
    }

    if (sub && sub.controlFit === 'partial') {
      const loss = Math.round(inherentRisk * scale.baseFinePerRisk * 0.35);
      const downtime = Math.max(2, Math.round(scale.baseDowntimeHours * 0.45));
      const records = Math.round(scale.baseRecords * 0.25);
      return {
        waveNumber: index + 1,
        nodeId: node.id,
        nodeName: node.name,
        attackName: vuln.shortTitle,
        threatVector: vuln.threatVector,
        deployedControlName: ctrl?.name ?? null,
        outcome: 'contained',
        inherentRisk,
        residualRisk: sub.residualRisk,
        estimatedLossGbp: loss,
        downtimeHours: downtime,
        recordsAffected: records,
        narrative: `PARTIAL IMPACT · ${ctrl?.name ?? 'Deployed control'} slowed ${vuln.threatVector}, but did not fully close the root flaw.`,
      };
    }

    const residualRisk = sub ? sub.residualRisk : inherentRisk;
    const loss = Math.round(inherentRisk * scale.baseFinePerRisk);
    const downtime = scale.baseDowntimeHours + Math.round(inherentRisk / 5);
    const records = scale.baseRecords;

    return {
      waveNumber: index + 1,
      nodeId: node.id,
      nodeName: node.name,
      attackName: vuln.shortTitle,
      threatVector: vuln.threatVector,
      deployedControlName: ctrl?.name ?? null,
      outcome: 'breached',
      inherentRisk,
      residualRisk,
      estimatedLossGbp: loss,
      downtimeHours: downtime,
      recordsAffected: records,
      narrative: ctrl
        ? `BREACHED · "${ctrl.name}" did not stop ${vuln.threatVector} on ${node.name}. Simulated incident triggered regulatory & downtime losses.`
        : `BREACHED · No effective remediation deployed on ${node.name}; ${vuln.threatVector} succeeded unchallenged.`,
    };
  });

  const blockedCount = waves.filter((w) => w.outcome === 'blocked').length;
  const containedCount = waves.filter((w) => w.outcome === 'contained').length;
  const breachedCount = waves.filter((w) => w.outcome === 'breached').length;
  const totalEstimatedLossGbp = waves.reduce((sum, w) => sum + w.estimatedLossGbp, 0);
  const totalDowntimeHours = waves.reduce((sum, w) => sum + w.downtimeHours, 0);
  const totalRecordsAffected = waves.reduce((sum, w) => sum + w.recordsAffected, 0);

  return {
    waves,
    blockedCount,
    containedCount,
    breachedCount,
    totalEstimatedLossGbp,
    totalDowntimeHours,
    totalRecordsAffected,
  };
}
