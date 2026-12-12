/**
 * Pure, deterministic parser for teacher-authored multiple-choice question documents
 * (Word .docx via mammoth HTML/text, .txt, and .md).
 *
 * Parses up to 50 structured MCQs in milliseconds with zero LLM timeout or truncation,
 * detecting inline answer keys, bottom Answer Key / Mark Scheme tables, asterisk/check markers,
 * and bold/underlined correct options in Word documents.
 */

export interface ParsedMcqItem {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'foundation' | 'intermediate' | 'challenge';
  topicTag: string;
  answerDetected: boolean;
}

export interface DeterministicParseResult {
  title: string;
  questions: ParsedMcqItem[];
  warnings: string[];
  detectedAnswerCount: number;
}

const LETTER_TO_INDEX: Record<string, 0 | 1 | 2 | 3> = {
  A: 0,
  B: 1,
  C: 2,
  D: 3,
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&rdquo;/gi, '"')
    .replace(/&ldquo;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

/**
 * Converts mammoth HTML output into clean lines while preserving a `[BOLD]` hint
 * when an entire option or option text was bolded/underlined by the teacher in Word.
 */
export function htmlToStructuredLines(html: string): string[] {
  // Split block elements into newlines
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|tr|h[1-6])\s*>/gi, '\n')
    .replace(/<\s*td[^>]*>/gi, ' | ');

  const rawLines = withBreaks.split(/\r?\n/);
  const cleaned: string[] = [];

  for (const rawLine of rawLines) {
    const trimmedHtml = rawLine.trim();
    if (!trimmedHtml) continue;

    // Detect if the line's substantive content is wrapped in <strong>, <b>, or <u>
    const withoutOuterTags = trimmedHtml
      .replace(/^<(p|li|div|span)[^>]*>/i, '')
      .replace(/<\/(p|li|div|span)>$/i, '')
      .trim();

    const strongMatches = Array.from(
      withoutOuterTags.matchAll(/<(strong|b|u)\b[^>]*>([\s\S]*?)<\/\1>/gi)
    );
    const plain = decodeHtmlEntities(withoutOuterTags.replace(/<[^>]+>/g, ''))
      .replace(/\s+/g, ' ')
      .trim();

    if (!plain) continue;

    let isMostlyBold = false;
    if (strongMatches.length > 0) {
      const boldText = strongMatches
        .map((m) => decodeHtmlEntities(m[2].replace(/<[^>]+>/g, '')).trim())
        .join(' ')
        .trim();
      // Only treat as an answer-key bold hint if the option text itself (not just "A)") is bolded
      const optionBody = plain.replace(/^\(?[A-Da-d][).:\-]\s*/, '').trim();
      if (
        optionBody.length >= 2 &&
        boldText.length >= Math.max(3, Math.floor(optionBody.length * 0.7))
      ) {
        isMostlyBold = true;
      }
    }

    cleaned.push(isMostlyBold ? `${plain} [[WORD_BOLD_HINT]]` : plain);
  }

  return cleaned;
}

function cleanOptionText(raw: string): {
  text: string;
  markedCorrect: boolean;
  boldHint: boolean;
} {
  let working = raw.trim();
  let boldHint = false;
  if (working.includes('[[WORD_BOLD_HINT]]')) {
    boldHint = true;
    working = working.replace(/\[\[WORD_BOLD_HINT\]\]/g, '').trim();
  }

  let markedCorrect = false;
  // Detect explicit correct markers: leading *, trailing *, (correct), [correct], ✓, ✔, (answer)
  if (/^\*+\s*/.test(working)) {
    markedCorrect = true;
    working = working.replace(/^\*+\s*/, '');
  }
  if (/\s*\*+$/.test(working)) {
    markedCorrect = true;
    working = working.replace(/\s*\*+$/, '');
  }
  if (/\(\s*(correct|answer|key)\s*\)$/i.test(working) || /\[\s*(correct|answer|key)\s*\]$/i.test(working)) {
    markedCorrect = true;
    working = working
      .replace(/\s*\(\s*(correct|answer|key)\s*\)$/i, '')
      .replace(/\s*\[\s*(correct|answer|key)\s*\]$/i, '');
  }
  if (/[✓✔✅]/.test(working)) {
    markedCorrect = true;
    working = working.replace(/[✓✔✅]/g, '');
  }

  return {
    text: working.replace(/\s+/g, ' ').trim(),
    markedCorrect,
    boldHint,
  };
}

function extractAnswerKeySection(lines: string[]): {
  bodyLines: string[];
  answerKeyMap: Map<number, { index: 0 | 1 | 2 | 3; explanation?: string }>;
} {
  const answerKeyMap = new Map<number, { index: 0 | 1 | 2 | 3; explanation?: string }>();
  let keyStartIdx = -1;

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const clean = lines[i].replace(/\[\[WORD_BOLD_HINT\]\]/g, '').trim();
    if (
      /^(answer\s*key|answers|mark\s*scheme|correct\s*answers|solutions|key)\s*:?$/i.test(clean)
    ) {
      keyStartIdx = i;
      break;
    }
  }

  if (keyStartIdx < 0) {
    return { bodyLines: lines, answerKeyMap };
  }

  const keyLines = lines.slice(keyStartIdx + 1);
  for (const rawLine of keyLines) {
    const clean = rawLine.replace(/\[\[WORD_BOLD_HINT\]\]/g, '').trim();
    if (!clean) continue;

    // Support multiple entries on one line like "1. B  2. C  3. A" or "1: B, 2: D"
    const multiMatches = Array.from(
      clean.matchAll(/(?:^|[\s,;|])(?:Q\s*)?(\d{1,3})\s*[).:\-–—]?\s*(?:Answer\s*[:\-]?\s*)?\(?([A-D])\)?(?=$|[\s,;|).:\-–—])/gi)
    );

    if (multiMatches.length >= 2) {
      for (const m of multiMatches) {
        const qNum = Number(m[1]);
        const letter = m[2].toUpperCase();
        const idx = LETTER_TO_INDEX[letter];
        if (qNum >= 1 && qNum <= 200 && idx !== undefined) {
          answerKeyMap.set(qNum, { index: idx });
        }
      }
      continue;
    }

    // Single entry per line with optional explanation: "1. B - Explanation text" or "Question 1: C (Reason)"
    const single = clean.match(
      /^(?:Question\s+|Q\s*)?(\d{1,3})\s*[).:\-–—]\s*(?:Answer\s*[:\-]?\s*)?\(?([A-D])\)?(?:\s*[\-–—:.)]?\s*(.*))?$/i
    );
    if (single) {
      const qNum = Number(single[1]);
      const letter = single[2].toUpperCase();
      const idx = LETTER_TO_INDEX[letter];
      const trailing = (single[3] ?? '').trim();
      if (qNum >= 1 && qNum <= 200 && idx !== undefined) {
        answerKeyMap.set(qNum, {
          index: idx,
          explanation: trailing.length >= 8 ? trailing : undefined,
        });
      }
    }
  }

  return {
    bodyLines: lines.slice(0, keyStartIdx),
    answerKeyMap,
  };
}

/**
 * Splits inline options on a single line like: "A) Foo  B) Bar  C) Baz  D) Qux"
 */
function splitInlineOptions(line: string): Array<{ letter: string; rawText: string }> | null {
  const clean = line.replace(/\[\[WORD_BOLD_HINT\]\]/g, '').trim();
  const matches = Array.from(clean.matchAll(/(?:^|\s)\*?(\(?[A-Da-d]\))[).:\-]?\s+/g));
  if (matches.length >= 2) {
    // Fallback below handles standard A) / A.
  }

  const stdMatches = Array.from(clean.matchAll(/(?:^|\s{1,})([*]?)\(?([A-D])\)?[).:]\s+/g));
  if (stdMatches.length < 2) return null;

  const letters = stdMatches.map((m) => m[2].toUpperCase());
  // Ensure sequential A, B...
  if (letters[0] !== 'A' || letters[1] !== 'B') return null;

  const results: Array<{ letter: string; rawText: string }> = [];
  for (let i = 0; i < stdMatches.length; i += 1) {
    const start = (stdMatches[i].index ?? 0) + stdMatches[i][0].length;
    const end = i + 1 < stdMatches.length ? (stdMatches[i + 1].index ?? clean.length) : clean.length;
    const prefixStar = stdMatches[i][1] || '';
    results.push({
      letter: stdMatches[i][2].toUpperCase(),
      rawText: `${prefixStar}${clean.slice(start, end).trim()}`,
    });
  }
  return results;
}

interface WorkingQuestion {
  number: number;
  promptLines: string[];
  options: Array<{ letter: string; text: string; markedCorrect: boolean; boldHint: boolean }>;
  explicitAnswerLetter: string | null;
  explanationLines: string[];
}

export function parseStructuredMcqDocument(params: {
  rawText: string;
  html?: string;
  defaultTitle?: string;
  fileName?: string;
}): DeterministicParseResult {
  const sourceLines = params.html
    ? htmlToStructuredLines(params.html)
    : params.rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

  const { bodyLines, answerKeyMap } = extractAnswerKeySection(sourceLines);

  const parsedQuestions: WorkingQuestion[] = [];
  let current: WorkingQuestion | null = null;
  let detectedTitle = '';
  let inExplanation = false;

  const questionStartRegex = /^(?:Question\s+|Q\.?\s*)?(\d{1,3})\s*[).:\-–—]\s+(.+)$/i;
  const standaloneQuestionHeaderRegex = /^(?:Question\s+|Q\.?\s*)(\d{1,3})\s*[:.\-–—]?$/i;
  const optionLineRegex = /^(\*?)\s*\(?([A-Da-d])\)?[).:\-]\s+(.+)$/;
  const answerLineRegex =
    /^(?:Correct\s+Answer|Correct\s+Option|Answer|Ans|Key)\s*[:\-–—]?\s*\(?([A-Da-d])\)?(?:\s*[\-–—:.)]\s*(.*))?$/i;
  const explanationLineRegex = /^(?:Explanation|Feedback|Rationale|Note)\s*[:\-–—]\s*(.+)$/i;

  for (let i = 0; i < bodyLines.length; i += 1) {
    const rawLine = bodyLines[i];
    const plainLine = rawLine.replace(/\[\[WORD_BOLD_HINT\]\]/g, '').trim();
    if (!plainLine) continue;

    // 1. Check explicit Answer line inside a question
    if (current) {
      const ansMatch = plainLine.match(answerLineRegex);
      if (ansMatch) {
        current.explicitAnswerLetter = ansMatch[1].toUpperCase();
        const trailing = (ansMatch[2] ?? '').trim();
        if (trailing.length >= 6) {
          current.explanationLines.push(trailing);
        }
        inExplanation = false;
        continue;
      }

      const expMatch = plainLine.match(explanationLineRegex);
      if (expMatch) {
        current.explanationLines.push(expMatch[1].trim());
        inExplanation = true;
        continue;
      }
    }

    // 2. Check inline multiple options on one line (e.g., "A) Foo  B) Bar  C) Baz  D) Qux")
    if (current) {
      const inlineOpts = splitInlineOptions(rawLine);
      if (inlineOpts && inlineOpts.length >= 2) {
        for (const opt of inlineOpts) {
          const cleaned = cleanOptionText(opt.rawText);
          current.options.push({
            letter: opt.letter,
            text: cleaned.text,
            markedCorrect: cleaned.markedCorrect,
            boldHint: cleaned.boldHint,
          });
        }
        inExplanation = false;
        continue;
      }
    }

    // 3. Check single option line (A. / B) / (C) / *D.)
    if (current) {
      const optMatch = rawLine.match(optionLineRegex);
      if (optMatch) {
        const leadingStar = optMatch[1];
        const letter = optMatch[2].toUpperCase();
        const rest = optMatch[3];
        // Guard against starting a new question that happens to have "A:" in prose before options
        const expectedNextIndex = current.options.length;
        const letterIdx = LETTER_TO_INDEX[letter];
        if (
          letterIdx !== undefined &&
          (letterIdx === expectedNextIndex ||
            (expectedNextIndex === 0 && letter === 'A') ||
            (expectedNextIndex > 0 && letterIdx >= expectedNextIndex && letterIdx <= 3))
        ) {
          const cleaned = cleanOptionText(`${leadingStar}${rest}`);
          current.options.push({
            letter,
            text: cleaned.text,
            markedCorrect: cleaned.markedCorrect || Boolean(leadingStar),
            boldHint: cleaned.boldHint,
          });
          inExplanation = false;
          continue;
        }
      }
    }

    // 4. Check start of a numbered question
    const qMatch = plainLine.match(questionStartRegex);
    const qHeaderOnly = !qMatch ? plainLine.match(standaloneQuestionHeaderRegex) : null;
    if (qMatch || qHeaderOnly) {
      const num = Number((qMatch ?? qHeaderOnly)![1]);
      // Avoid mistaking a year like "2026." or weird list inside an explanation for Q1
      const isPlausibleNextNumber =
        parsedQuestions.length === 0
          ? num >= 1 && num <= 5
          : current
            ? num === current.number + 1 || (num >= 1 && num <= 100 && current.options.length >= 2)
            : num >= 1 && num <= 100;

      if (isPlausibleNextNumber) {
        if (current) {
          parsedQuestions.push(current);
        }
        current = {
          number: num,
          promptLines: qMatch ? [qMatch[2].trim()] : [],
          options: [],
          explicitAnswerLetter: null,
          explanationLines: [],
        };
        inExplanation = false;
        continue;
      }
    }

    // 5. Continuation lines or pre-question document title
    if (!current) {
      if (
        !detectedTitle &&
        plainLine.length >= 4 &&
        plainLine.length <= 120 &&
        !/^(instructions|name|date|time|total marks|read carefully)/i.test(plainLine)
      ) {
        detectedTitle = plainLine;
      }
    } else if (inExplanation) {
      current.explanationLines.push(plainLine);
    } else if (current.options.length === 0) {
      current.promptLines.push(plainLine);
    } else {
      // Continuation of the most recent option (multi-line option)
      const lastOpt = current.options[current.options.length - 1];
      const cleanedCont = cleanOptionText(rawLine);
      lastOpt.text = `${lastOpt.text} ${cleanedCont.text}`.trim();
      if (cleanedCont.markedCorrect) lastOpt.markedCorrect = true;
      if (cleanedCont.boldHint) lastOpt.boldHint = true;
    }
  }

  if (current) {
    parsedQuestions.push(current);
  }

  const warnings: string[] = [];
  const finalQuestions: ParsedMcqItem[] = [];
  let detectedAnswerCount = 0;

  if (parsedQuestions.length > 50) {
    warnings.push(
      `Your document contained ${parsedQuestions.length} questions. The first 50 questions were imported (maximum 50 per quiz).`
    );
  }

  const limited = parsedQuestions.slice(0, 50);
  const nowSlug = Date.now().toString(36);

  for (let i = 0; i < limited.length; i += 1) {
    const q = limited[i];
    const prompt = q.promptLines.join(' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!prompt || q.options.length < 2) continue;

    const optionTexts: string[] = q.options.slice(0, 4).map((o) => o.text.slice(0, 260));
    while (optionTexts.length < 4) {
      optionTexts.push(`Option ${String.fromCharCode(65 + optionTexts.length)} (edit before publishing)`);
      if (
        !warnings.includes(
          'Some imported questions had fewer than 4 options; placeholder options were added for review.'
        )
      ) {
        warnings.push(
          'Some imported questions had fewer than 4 options; placeholder options were added for review.'
        );
      }
    }

    // Resolve correct answer priority:
    // 1. Inline "Answer: X"
    // 2. Bottom Answer Key section
    // 3. Explicit marker (*, (correct), ✓) on exactly one option
    // 4. Word bold/underline hint on exactly one option
    let correctIndex: 0 | 1 | 2 | 3 = 0;
    let answerDetected = false;
    let keyExplanation: string | undefined;

    if (q.explicitAnswerLetter && LETTER_TO_INDEX[q.explicitAnswerLetter] !== undefined) {
      correctIndex = LETTER_TO_INDEX[q.explicitAnswerLetter];
      answerDetected = true;
    } else if (answerKeyMap.has(q.number)) {
      const entry = answerKeyMap.get(q.number)!;
      correctIndex = entry.index;
      keyExplanation = entry.explanation;
      answerDetected = true;
    } else {
      const markedIndices = q.options
        .slice(0, 4)
        .map((o, idx) => (o.markedCorrect ? idx : -1))
        .filter((idx) => idx >= 0);
      if (markedIndices.length === 1) {
        correctIndex = markedIndices[0] as 0 | 1 | 2 | 3;
        answerDetected = true;
      } else {
        const boldIndices = q.options
          .slice(0, 4)
          .map((o, idx) => (o.boldHint ? idx : -1))
          .filter((idx) => idx >= 0);
        if (boldIndices.length === 1) {
          correctIndex = boldIndices[0] as 0 | 1 | 2 | 3;
          answerDetected = true;
        }
      }
    }

    if (answerDetected) {
      detectedAnswerCount += 1;
    }

    const combinedExplanation = [
      ...q.explanationLines,
      ...(keyExplanation ? [keyExplanation] : []),
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);

    finalQuestions.push({
      id: `q_${nowSlug}_${finalQuestions.length + 1}`,
      prompt,
      options: [optionTexts[0], optionTexts[1], optionTexts[2], optionTexts[3]],
      correctIndex,
      explanation:
        combinedExplanation ||
        'Review the core curriculum principle behind the correct option.',
      difficulty: 'intermediate',
      topicTag: 'Year 1 Core',
      answerDetected,
    });
  }

  const missingKeyCount = finalQuestions.length - detectedAnswerCount;
  if (missingKeyCount > 0) {
    warnings.push(
      `${missingKeyCount} of ${finalQuestions.length} question(s) did not have a detected answer key marker—use the "Needs Key Check" filter in Step 2 to confirm the correct A–D option before publishing.`
    );
  }

  const cleanFileNameTitle = params.fileName
    ? params.fileName
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';

  const title = (
    params.defaultTitle?.trim() ||
    detectedTitle ||
    cleanFileNameTitle ||
    'Imported Year 1 MCQ Quiz'
  ).slice(0, 120);

  return {
    title,
    questions: finalQuestions,
    warnings,
    detectedAnswerCount,
  };
}
