import * as v from 'valibot';
import type { McqQuestion } from './mcqTypes';

/**
 * Runtime + compile-time Valibot schemas matching Firestore limits for Year 1 MCQs.
 */
export const McqQuestionSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(48)),
  prompt: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(600)),
  options: v.tuple([
    v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(260)),
    v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(260)),
    v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(260)),
    v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(260)),
  ]),
  correctIndex: v.union([v.literal(0), v.literal(1), v.literal(2), v.literal(3)]),
  explanation: v.pipe(v.string(), v.trim(), v.maxLength(500)),
  difficulty: v.picklist(['foundation', 'intermediate', 'challenge']),
  topicTag: v.pipe(v.string(), v.trim(), v.maxLength(48)),
  answerDetected: v.optional(v.boolean()),
});

export const McqQuizDraftSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120)),
  description: v.pipe(v.string(), v.trim(), v.maxLength(400)),
  topic: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(80)),
  questions: v.pipe(v.array(McqQuestionSchema), v.minLength(1), v.maxLength(50)),
});

export type LintSeverity = 'error' | 'warning';

export interface McqLintIssue {
  code: string;
  severity: LintSeverity;
  questionIndex: number | null;
  message: string;
}

export interface McqLintReport {
  issues: McqLintIssue[];
  errors: McqLintIssue[];
  warnings: McqLintIssue[];
  byQuestionIndex: Record<number, McqLintIssue[]>;
  summaryWarnings: string[];
}

const PROHIBITED_OPTION_REGEX = /^(all|none)\s+of\s+the\s+above\.?$/i;
const US_SPELLING_REGEX =
  /\b(analyze|behavior|color|colors|defense|defenses|minimize|minimizes|modernize|optimize|organization|organizations|programing|recognize|specialize|standardize|unauthorized|utilization|virtualization)\b/i;

function normalizeForDup(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Pedagogical linter adapted from CBL Canvas / Syllatra gates:
 * - Errors: empty prompt/options, duplicate stems, duplicate options within an item, "All/None of the above".
 * - Warnings: length bias (W01), weak explanation (W02), key distribution skew (W03),
 *   unconfirmed key (W04), US spelling cue (W05).
 */
export function lintMcqQuizDraft(questions: McqQuestion[]): McqLintReport {
  const issues: McqLintIssue[] = [];
  const seenStems = new Map<string, number>();
  const keyCounts = [0, 0, 0, 0];

  questions.forEach((q, idx) => {
    const qLabel = `Q${idx + 1}`;
    const trimmedPrompt = (q.prompt ?? '').trim();

    if (!trimmedPrompt) {
      issues.push({
        code: 'E01',
        severity: 'error',
        questionIndex: idx,
        message: `${qLabel}: Prompt cannot be blank.`,
      });
    } else {
      const stemKey = normalizeForDup(trimmedPrompt);
      if (stemKey.length >= 12) {
        const priorIdx = seenStems.get(stemKey);
        if (priorIdx !== undefined) {
          issues.push({
            code: 'E02',
            severity: 'error',
            questionIndex: idx,
            message: `${qLabel}: Duplicate question stem matches Q${priorIdx + 1}.`,
          });
        } else {
          seenStems.set(stemKey, idx);
        }
      }
    }

    const optNorms = new Set<string>();
    q.options.forEach((opt, optIdx) => {
      const clean = (opt ?? '').trim();
      if (!clean) {
        issues.push({
          code: 'E01',
          severity: 'error',
          questionIndex: idx,
          message: `${qLabel} option ${String.fromCharCode(65 + optIdx)}: Option text is empty.`,
        });
        return;
      }
      const norm = normalizeForDup(clean);
      if (optNorms.has(norm)) {
        issues.push({
          code: 'E03',
          severity: 'error',
          questionIndex: idx,
          message: `${qLabel}: Contains duplicate answer options.`,
        });
      } else {
        optNorms.add(norm);
      }

      if (PROHIBITED_OPTION_REGEX.test(clean)) {
        issues.push({
          code: 'E04',
          severity: 'error',
          questionIndex: idx,
          message: `${qLabel}: Avoid "All of the above" / "None of the above" options.`,
        });
      }
    });

    // W01: Length bias — correct option significantly longer than average distractor
    const corrIdx = q.correctIndex;
    if (corrIdx === 0 || corrIdx === 1 || corrIdx === 2 || corrIdx === 3) {
      keyCounts[corrIdx] += 1;
      const corrLen = (q.options[corrIdx] ?? '').trim().length;
      const distLens = q.options
        .filter((_, oIdx) => oIdx !== corrIdx)
        .map((o) => o.trim().length)
        .filter((len) => len > 0);
      if (distLens.length === 3 && corrLen > 0) {
        const avgDist = distLens.reduce((a, b) => a + b, 0) / distLens.length;
        if (corrLen > avgDist * 1.35 && corrLen - avgDist >= 25) {
          issues.push({
            code: 'W01',
            severity: 'warning',
            questionIndex: idx,
            message: `${qLabel}: Length bias (correct option ${corrLen} chars vs distractor avg ${Math.round(avgDist)} chars — students may guess by length).`,
          });
        }
      }
    }

    // W02: Explanation presence check
    if ((q.explanation ?? '').trim().length < 15) {
      issues.push({
        code: 'W02',
        severity: 'warning',
        questionIndex: idx,
        message: `${qLabel}: Explanation is missing or too brief (<15 chars).`,
      });
    }

    // W04: Answer key missing check
    if (q.answerDetected === false) {
      issues.push({
        code: 'W04',
        severity: 'warning',
        questionIndex: idx,
        message: `${qLabel}: Answer key was estimated — verify the marked option.`,
      });
    }

    // W05: UK English check
    const combinedText = [trimmedPrompt, ...q.options, q.explanation ?? ''].join(' ');
    const usMatch = combinedText.match(US_SPELLING_REGEX);
    if (usMatch) {
      issues.push({
        code: 'W05',
        severity: 'warning',
        questionIndex: idx,
        message: `${qLabel}: Contains US spelling "${usMatch[1]}" — prefer UK English for T-Level exam parity.`,
      });
    }
  });

  // W03: Quiz-wide key skew check
  if (questions.length >= 10) {
    const maxBucket = Math.max(...keyCounts);
    const maxPct = Math.round((maxBucket / questions.length) * 100);
    if (maxPct > 55) {
      const letter = String.fromCharCode(65 + keyCounts.indexOf(maxBucket));
      issues.push({
        code: 'W03',
        severity: 'warning',
        questionIndex: null,
        message: `Answer key distribution skew: ${maxPct}% of questions share Option ${letter} — balance keys evenly across A–D.`,
      });
    }
  }

  const byQuestionIndex: Record<number, McqLintIssue[]> = {};
  for (const issue of issues) {
    if (issue.questionIndex !== null) {
      if (!byQuestionIndex[issue.questionIndex]) {
        byQuestionIndex[issue.questionIndex] = [];
      }
      byQuestionIndex[issue.questionIndex].push(issue);
    }
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const summaryWarnings = issues.map((i) => `[${i.code}] ${i.message}`);

  return {
    issues,
    errors,
    warnings,
    byQuestionIndex,
    summaryWarnings,
  };
}

export function validateMcqQuizPayload(input: {
  title: string;
  description: string;
  topic: string;
  questions: McqQuestion[];
}): { valid: true } | { valid: false; message: string } {
  const result = v.safeParse(McqQuizDraftSchema, input);
  if (result.success) return { valid: true };
  const first = result.issues[0];
  return {
    valid: false,
    message: first?.message || 'Quiz payload violates schema constraints.',
  };
}
