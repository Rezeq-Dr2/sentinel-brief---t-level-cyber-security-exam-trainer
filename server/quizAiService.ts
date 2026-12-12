import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import mammoth from 'mammoth';
import { parseStructuredMcqDocument } from './docxMcqParser.ts';
import { lintMcqQuizDraft } from '../src/game/quizLinter.ts';

export type QuizDifficultyOption = 'foundation' | 'intermediate' | 'challenge' | 'mixed';
export type QuizStyleOption = 'recall' | 'scenario' | 'mixed';

export interface UploadedSourceFile {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export interface GeneratedMcqItem {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'foundation' | 'intermediate' | 'challenge';
  topicTag: string;
  answerDetected?: boolean;
}

export interface QuizAiResponse {
  title: string;
  description: string;
  topic: string;
  questions: GeneratedMcqItem[];
  warnings: string[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md', '.csv']);
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'AI quiz service is missing its server API key. Check Settings > Secrets for GEMINI_API_KEY.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function sanitizeDifficulty(value: unknown): 'foundation' | 'intermediate' | 'challenge' {
  if (value === 'foundation' || value === 'intermediate' || value === 'challenge') {
    return value;
  }
  return 'intermediate';
}

function normalizeMcqItems(
  rawQuestions: unknown,
  requireAnswerDetectionFlag = false
): { questions: GeneratedMcqItem[]; warnings: string[] } {
  const warnings: string[] = [];
  if (!Array.isArray(rawQuestions)) {
    return { questions: [], warnings: ['No questions were returned by the parser.'] };
  }

  const questions: GeneratedMcqItem[] = [];
  for (let i = 0; i < rawQuestions.length && questions.length < 50; i += 1) {
    const item = rawQuestions[i] as Record<string, unknown>;
    const prompt = String(item?.prompt ?? '').trim().slice(0, 600);
    if (!prompt) continue;

    const rawOpts = Array.isArray(item?.options)
      ? item.options.map((o) => String(o ?? '').trim().slice(0, 260)).filter(Boolean)
      : [];

    while (rawOpts.length < 4) {
      rawOpts.push(`Option ${String.fromCharCode(65 + rawOpts.length)} (edit before publishing)`);
      if (!warnings.includes('Some imported questions had fewer than 4 options; placeholder options were added for review.')) {
        warnings.push('Some imported questions had fewer than 4 options; placeholder options were added for review.');
      }
    }

    const rawIdx = Number(item?.correctIndex);
    const hasValidIdx = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx <= 3;
    const answerDetected =
      typeof item?.answerDetected === 'boolean' ? item.answerDetected : hasValidIdx;
    const correctIndex = (hasValidIdx ? rawIdx : 0) as 0 | 1 | 2 | 3;

    if (requireAnswerDetectionFlag && !answerDetected) {
      warnings.push(
        `Question ${questions.length + 1}: No answer key marker was detected—please verify the correct option before publishing.`
      );
    }

    questions.push({
      id: `q_${Date.now().toString(36)}_${questions.length + 1}`,
      prompt,
      options: [rawOpts[0], rawOpts[1], rawOpts[2], rawOpts[3]],
      correctIndex,
      explanation: String(item?.explanation ?? '').trim().slice(0, 500) ||
        'Review the core curriculum principle behind the correct option.',
      difficulty: sanitizeDifficulty(item?.difficulty),
      topicTag: String(item?.topicTag ?? 'Core T-Level').trim().slice(0, 48) || 'Core T-Level',
      answerDetected,
    });
  }

  return { questions, warnings };
}

function safeParseJsonResponse<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('The AI response was incomplete or could not be parsed. Please try again with fewer questions or a cleaner document.');
  }
}

async function prepareSourceContentParts(file?: UploadedSourceFile): Promise<{
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  extractedSummary: string;
  plainText?: string;
  wordHtml?: string;
  cleanName?: string;
}> {
  if (!file) return { parts: [], extractedSummary: '' };

  const cleanName = String(file.fileName ?? '').trim().slice(0, 160);
  const ext = getFileExtension(cleanName);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file format "${ext || 'unknown'}". Upload a PDF, DOCX, TXT, or Markdown (.md) document.`
    );
  }

  const base64Clean = String(file.base64Data ?? '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64Clean) {
    throw new Error('Uploaded file appears to be empty.');
  }

  const buffer = Buffer.from(base64Clean, 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_FILE_BYTES) {
    throw new Error('File must be non-empty and 10 MB or smaller.');
  }

  if (ext === '.pdf' || file.mimeType === 'application/pdf') {
    return {
      parts: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Clean,
          },
        },
      ],
      extractedSummary: `PDF document "${cleanName}" (${Math.round(buffer.byteLength / 1024)} KB)`,
      cleanName,
    };
  }

  if (
    ext === '.docx' ||
    file.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const [rawResult, htmlResult] = await Promise.all([
      mammoth.extractRawText({ buffer }),
      mammoth.convertToHtml({ buffer }).catch(() => ({ value: '' })),
    ]);
    const text = rawResult.value.trim();
    if (!text) {
      throw new Error('Could not extract readable text from the uploaded Word (.docx) document.');
    }
    return {
      parts: [{ text: `SOURCE DOCUMENT (${cleanName}):\n\n${text.slice(0, 120_000)}` }],
      extractedSummary: `Word document "${cleanName}" (${text.length.toLocaleString()} characters)`,
      plainText: text,
      wordHtml: htmlResult.value || undefined,
      cleanName,
    };
  }

  // Plain text / Markdown / CSV
  const decoded = buffer.toString('utf-8').trim();
  if (!decoded) {
    throw new Error('The uploaded text file contains no readable content.');
  }
  return {
    parts: [{ text: `SOURCE DOCUMENT (${cleanName}):\n\n${decoded.slice(0, 120_000)}` }],
    extractedSummary: `Text document "${cleanName}" (${decoded.length.toLocaleString()} characters)`,
    plainText: decoded,
    cleanName,
  };
}

const QUIZ_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise, professional assessment title suitable for Year 1 T-Level students.',
    },
    description: {
      type: Type.STRING,
      description: '1-2 sentence student-facing description of what the quiz assesses.',
    },
    topic: {
      type: Type.STRING,
      description: 'Primary curriculum topic or unit label (e.g., Networking Fundamentals).',
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          prompt: {
            type: Type.STRING,
            description: 'The complete multiple-choice question stem.',
          },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 4 distinct answer options (A, B, C, D) without letter prefixes.',
          },
          correctIndex: {
            type: Type.INTEGER,
            description: 'Zero-based index (0, 1, 2, or 3) of the single correct option.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Clear 1-2 sentence teaching explanation justifying why the correct answer is right.',
          },
          difficulty: {
            type: Type.STRING,
            description: 'One of: foundation, intermediate, challenge.',
          },
          topicTag: {
            type: Type.STRING,
            description: 'Short sub-topic label (2-4 words).',
          },
          answerDetected: {
            type: Type.BOOLEAN,
            description: 'For imported teacher documents: true if an answer key or marked answer was present in the source, false if guessed.',
          },
        },
        required: ['prompt', 'options', 'correctIndex', 'explanation', 'difficulty', 'topicTag'],
      },
    },
  },
  required: ['title', 'description', 'topic', 'questions'],
};

export async function generateMcqQuiz(params: {
  topic?: string;
  promptText?: string;
  questionCount: number;
  difficulty: QuizDifficultyOption;
  questionStyle: QuizStyleOption;
  extraInstructions?: string;
  file?: UploadedSourceFile;
}): Promise<QuizAiResponse> {
  const questionCount = Math.max(3, Math.min(50, Math.round(params.questionCount || 10)));
  const topic = String(params.topic ?? '').trim().slice(0, 120);
  const promptText = String(params.promptText ?? '').trim().slice(0, 12_000);
  const extraInstructions = String(params.extraInstructions ?? '').trim().slice(0, 1200);

  if (!params.file && !topic && !promptText) {
    throw new Error('Provide a curriculum topic, study notes/prompt, or upload a source document.');
  }

  const ai = createGeminiClient();
  const { parts } = await prepareSourceContentParts(params.file);

  const difficultyInstruction =
    params.difficulty === 'mixed'
      ? 'Use a balanced exam difficulty mix: ~30% foundation, ~50% intermediate, and ~20% challenge.'
      : `Set all questions to "${params.difficulty}" difficulty level.`;

  const styleInstruction =
    params.questionStyle === 'recall'
      ? 'Focus on clear technical definitions, concepts, standards, and factual recall.'
      : params.questionStyle === 'scenario'
        ? 'Frame questions as short, realistic Year 1 workplace or digital support scenarios.'
        : 'Mix concise conceptual recall questions with short workplace application scenarios.';

  const userDirective = [
    `Generate exactly ${questionCount} high-quality multiple-choice questions for Year 1 T-Level Digital Support & Security students (UK further education level 3).`,
    topic ? `Curriculum Topic: ${topic}` : '',
    promptText ? `Teacher Prompt / Notes:\n${promptText}` : '',
    difficultyInstruction,
    styleInstruction,
    extraInstructions ? `Additional Tutor Instructions: ${extraInstructions}` : '',
    'Rules:',
    '- Every question must have EXACTLY 4 plausible, distinct options without "A)", "B)", "C)", "D)" prefixes.',
    '- Exactly ONE option must be unambiguously correct (correctIndex 0-3).',
    '- Distribute correctIndex evenly across 0, 1, 2, and 3.',
    '- Ground all questions strictly in the uploaded document if a document was provided.',
    '- Include a crisp 1-sentence educational explanation for each question.',
    '- Avoid "All of the above" or "None of the above".',
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: {
      parts: [...parts, { text: userDirective }],
    },
    config: {
      systemInstruction:
        'You are an experienced UK T-Level Digital Support & Security lecturer writing rigorous, unambiguous, well-balanced multiple-choice assessments for Year 1 students.',
      responseMimeType: 'application/json',
      responseSchema: QUIZ_RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('AI returned an empty response. Please try again.');
  }

  const parsed = safeParseJsonResponse<{
    title?: string;
    description?: string;
    topic?: string;
    questions?: unknown[];
  }>(rawText);

  const { questions, warnings } = normalizeMcqItems(parsed.questions, false);
  if (questions.length === 0) {
    throw new Error('No valid questions could be generated from this input. Try providing more context.');
  }
  const lint = lintMcqQuizDraft(questions);
  const combinedWarnings = Array.from(new Set([...warnings, ...lint.summaryWarnings]));

  return {
    title: String(parsed.title ?? topic ?? 'Year 1 MCQ Quiz').trim().slice(0, 100),
    description:
      String(parsed.description ?? 'Auto-graded Year 1 T-Level multiple-choice assessment.')
        .trim()
        .slice(0, 320),
    topic: String(parsed.topic ?? topic ?? 'Year 1 Core').trim().slice(0, 80),
    questions,
    warnings: combinedWarnings,
  };
}

export async function parseTeacherMcqDocument(params: {
  rawText?: string;
  file?: UploadedSourceFile;
  defaultTitle?: string;
}): Promise<QuizAiResponse> {
  const rawText = String(params.rawText ?? '').trim().slice(0, 120_000);
  if (!params.file && !rawText) {
    throw new Error('Upload a teacher question document (PDF, DOCX, TXT, MD) or paste questions text.');
  }

  const prepared = await prepareSourceContentParts(params.file);

  // 1. Fast, deterministic local parser for Word (.docx), TXT, MD, and pasted questions:
  //    Extracts up to 50 questions verbatim in milliseconds with zero AI timeout/truncation.
  const combinedPlainText = [prepared.plainText, rawText].filter(Boolean).join('\n\n');
  if (combinedPlainText || prepared.wordHtml) {
    const localResult = parseStructuredMcqDocument({
      rawText: combinedPlainText,
      html: prepared.wordHtml,
      defaultTitle: params.defaultTitle,
      fileName: prepared.cleanName,
    });
    if (localResult.questions.length >= 1) {
      const lint = lintMcqQuizDraft(localResult.questions);
      return {
        title: localResult.title,
        description: `Imported ${localResult.questions.length} teacher-authored Year 1 multiple-choice questions.`,
        topic: 'Year 1 Core',
        questions: localResult.questions,
        warnings: Array.from(new Set([...localResult.warnings, ...lint.summaryWarnings])),
      };
    }
  }

  // 2. Fallback to Gemini AI parser for PDFs or non-standard layouts
  const ai = createGeminiClient();
  const extractionDirective = [
    'Extract ALL existing multiple-choice questions verbatim from the provided teacher quiz document (up to 50 questions).',
    'CRITICAL RULES:',
    '- Preserve the teacher’s exact question wording and answer choices as faithfully as possible. Do NOT invent new questions that are not in the document.',
    '- Strip option letter prefixes like "A.", "B)", "1." from the option strings themselves.',
    '- Look carefully for any indicated answer key (e.g., "Answer: C", asterisk "*", "(correct)", answer key table at the end, or inline markers).',
    '- Set answerDetected = true ONLY when the document explicitly marks or lists the correct answer for that question. Otherwise set answerDetected = false and pick your best technical estimate for correctIndex so the teacher can verify it.',
    '- Keep explanations very concise (1 short sentence max).',
    rawText ? `TEACHER PASTED TEXT:\n\n${rawText}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: {
      parts: [...prepared.parts, { text: extractionDirective }],
    },
    config: {
      systemInstruction:
        'You are a precise academic document parser extracting existing teacher-authored multiple-choice questions verbatim into structured JSON.',
      responseMimeType: 'application/json',
      responseSchema: QUIZ_RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Could not parse questions from this document. Please check the file content.');
  }

  const parsed = safeParseJsonResponse<{
    title?: string;
    description?: string;
    topic?: string;
    questions?: unknown[];
  }>(text);

  const { questions, warnings } = normalizeMcqItems(parsed.questions, true);
  if (questions.length === 0) {
    throw new Error(
      'No multiple-choice questions were found in that document. Ensure it contains numbered questions with A–D choices.'
    );
  }
  const lint = lintMcqQuizDraft(questions);

  return {
    title:
      String(parsed.title ?? params.defaultTitle ?? 'Imported Year 1 Quiz').trim().slice(0, 100),
    description:
      String(parsed.description ?? 'Teacher-provided multiple-choice assessment.')
        .trim()
        .slice(0, 320),
    topic: String(parsed.topic ?? 'Year 1 Assessment').trim().slice(0, 80),
    questions,
    warnings: Array.from(new Set([...warnings, ...lint.summaryWarnings])),
  };
}

export async function regenerateSingleMcqQuestion(params: {
  quizTitle: string;
  topic: string;
  existingStems: string[];
  difficulty: 'foundation' | 'intermediate' | 'challenge';
  currentPrompt?: string;
  instruction?: string;
}): Promise<GeneratedMcqItem> {
  const ai = createGeminiClient();
  const avoidList = params.existingStems
    .slice(0, 35)
    .map((s, idx) => `${idx + 1}. ${s.slice(0, 160)}`)
    .join('\n');

  const prompt = [
    `Create 1 brand-new replacement multiple-choice question for a Year 1 T-Level Digital Support & Security quiz titled "${params.quizTitle}" (Topic: ${params.topic}).`,
    `Target difficulty: ${params.difficulty}.`,
    params.currentPrompt ? `Question being replaced: ${params.currentPrompt}` : '',
    params.instruction ? `Tutor guidance: ${params.instruction}` : '',
    avoidList ? `Do NOT duplicate these existing questions:\n${avoidList}` : '',
    'Return exactly 1 question in the questions array with 4 distinct options (no A/B/C/D prefixes), correctIndex 0-3, and a crisp explanation.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a UK T-Level Digital Support & Security lecturer creating one sharp replacement multiple-choice question.',
      responseMimeType: 'application/json',
      responseSchema: QUIZ_RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const parsed = safeParseJsonResponse<{ questions?: unknown[] }>(response.text ?? '');
  const { questions } = normalizeMcqItems(parsed.questions, false);
  if (questions.length === 0) {
    throw new Error('Could not generate a replacement question. Please try again.');
  }
  return questions[0];
}
