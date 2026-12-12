import { CiaPillar, ResponseFormat, Scenario, TaskPhase } from './types';
import { formatCurrencyGbp } from './scoring';

export interface TaskInstructionStep {
  stepNumber: number;
  title: string;
  detail: string;
}

export interface TaskGuidanceSpec {
  heading: string;
  steps: TaskInstructionStep[];
}

export const CIA_PILLAR_GUIDANCE: {
  pillar: CiaPillar;
  shortCue: string;
  description: string;
}[] = [
  {
    pillar: 'Confidentiality',
    shortCue: 'Data leaked',
    description: 'Unauthorised people can read or steal sensitive data.',
  },
  {
    pillar: 'Integrity',
    shortCue: 'Data altered',
    description: 'Data, accounts, or messages can be tampered with or spoofed.',
  },
  {
    pillar: 'Availability',
    shortCue: 'System offline',
    description: 'Critical systems, hardware, or backups could be disrupted or wiped.',
  },
];

export function getTaskGuidance(
  phase: TaskPhase,
  scenario: Scenario,
  responseFormat: ResponseFormat = 'guided'
): TaskGuidanceSpec {
  const totalNodes = scenario.nodes.length;
  const vulnCount = scenario.nodes.filter((n) => n.vulnerability !== null).length;
  const compliantCount = totalNodes - vulnCount;

  if (phase === '1a') {
    return {
      heading: 'How to complete Task 1a',
      steps: [
        {
          stepNumber: 1,
          title: 'Pick an asset on the map',
          detail: `Click each of the ${totalNodes} assets below to inspect it on the right.`,
        },
        {
          stepNumber: 2,
          title: 'Run scan & cite proof',
          detail: `Run the diagnostic scan and click the smoking-gun line (+5 bonus). ${vulnCount} assets have real flaws and ${compliantCount} are already compliant.`,
        },
        {
          stepNumber: 3,
          title: 'Answer Questions 1–4',
          detail: 'Decide if it is vulnerable or compliant, classify any flaw, and submit to unlock Task 1b.',
        },
      ],
    };
  }

  if (phase === '1b') {
    return {
      heading: 'How to complete Task 1b',
      steps: [
        {
          stepNumber: 1,
          title: 'Review each vulnerability',
          detail: `Select R1–R${vulnCount} on the right and check the evidence log for exposure and impact clues.`,
        },
        {
          stepNumber: 2,
          title: 'Plot Inherent Risk (5×5)',
          detail: 'Click one matrix cell for Likelihood × Impact BEFORE any new security controls are added.',
        },
        {
          stepNumber: 3,
          title: responseFormat === 'written' ? 'Link law & write rationale' : 'Match compliance driver',
          detail:
            responseFormat === 'written'
              ? `Pick the UK compliance driver for ${scenario.companyName}, then draft a 1–2 sentence rationale using Examiner X-Ray.`
              : `Choose the main UK law, standard, or operational penalty for ${scenario.companyName}, then lock.`,
        },
      ],
    };
  }

  return {
    heading: 'How to complete Task 1c',
    steps: [
      {
        stepNumber: 1,
        title: 'Work down the priority list',
        detail: `Select each of the ${vulnCount} risks on the left (sorted highest Inherent Risk first).`,
      },
      {
        stepNumber: 2,
        title: 'Choose a proportionate fix',
        detail: `Stay within the ${formatCurrencyGbp(scenario.budgetGbp)} total budget — avoid overkill traps or weak fixes.`,
      },
      {
        stepNumber: 3,
        title: responseFormat === 'written' ? 'Draft a Band 3 justification' : 'Pick the Band 3 justification',
        detail:
          responseFormat === 'written'
            ? 'Write your board justification covering fix mechanism, CIA impact, UK law/standard, and cost value with live Examiner X-Ray.'
            : 'Choose the board statement that names the fix, CIA impact, UK law/standard, and cost value.',
      },
    ],
  };
}

export function getTask1aValidationError(input: {
  vulnType: string;
  ciaPillar: CiaPillar | '';
  threatVector: string;
}): string | null {
  const missing: string[] = [];
  if (!input.vulnType) missing.push('Question 2 (Vulnerability)');
  if (!input.ciaPillar) missing.push('Question 3 (Primary CIA Pillar)');
  if (!input.threatVector) missing.push('Question 4 (Threat Vector)');

  if (missing.length === 0) return null;
  if (missing.length === 1) {
    return `Please complete ${missing[0]} before submitting your finding.`;
  }
  const last = missing.pop();
  return `Please complete ${missing.join(', ')} and ${last} before submitting your finding.`;
}

export function getTask1bValidationError(input: {
  hasPickedCell: boolean;
  complianceDriver: string;
}): string | null {
  if (!input.hasPickedCell && !input.complianceDriver) {
    return 'Complete Question 1 (click a cell on the 5×5 matrix) and Question 2 (select the primary compliance driver) before locking.';
  }
  if (!input.hasPickedCell) {
    return 'Complete Question 1: click a Likelihood × Impact cell on the 5×5 matrix on the left.';
  }
  if (!input.complianceDriver) {
    return 'Complete Question 2: select the primary compliance or business impact driver from the dropdown.';
  }
  return null;
}

export function getTask1cValidationError(input: {
  hasSelectedControl: boolean;
  hasSelectedJustification: boolean;
}): string | null {
  if (!input.hasSelectedControl && !input.hasSelectedJustification) {
    return 'Complete Question 1 (select a remediation control card) and Question 2 (choose a board justification) before deploying.';
  }
  if (!input.hasSelectedControl) {
    return 'Complete Question 1: select one remediation control card from the list above.';
  }
  if (!input.hasSelectedJustification) {
    return 'Complete Question 2: select Option A, B, or C for the board justification.';
  }
  return null;
}
