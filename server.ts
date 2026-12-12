import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { verifyFirebaseBearerToken, verifyTutorBearerToken } from './server/firebaseTokenVerifier.ts';
import {
  deleteServerQuizKeys,
  fetchAuthorizedQuizReview,
  getServerQuizKeys,
  gradeAndRecordMcqAttempt,
  isServerGradingConfigured,
  saveServerQuizKeys,
  ServerQuizKeyItem,
} from './server/serverQuizGrader.ts';
import {
  generateMcqQuiz,
  parseTeacherMcqDocument,
  regenerateSingleMcqQuestion,
} from './server/quizAiService.ts';
import { evaluateWrittenResponseWithAi } from './server/writtenAiGrader.ts';
import type {
  QuizDifficultyOption,
  QuizStyleOption,
  UploadedSourceFile,
} from './server/quizAiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const rateLimitBuckets = new Map<string, { count: number; resetAtMs: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateLimitBuckets.get(key);
  if (!existing || existing.resetAtMs <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (while keeping /ca7/ standalone CSP intact)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (!req.path.startsWith('/ca7')) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }
    next();
  });

  // Require Bearer token header before parsing multi-MB payloads on protected AI routes
  app.use(['/api/quizzes/generate', '/api/quizzes/parse', '/api/quizzes/regenerate-item'], (req, res, next) => {
    if (!req.headers.authorization?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing tutor authentication token. Please sign in as Tutor Admin.' });
      return;
    }
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`ai:${clientIp}`, 35, 10 * 60_000)) {
      res.status(429).json({ error: 'Too many quiz requests. Wait a few minutes and try again.' });
      return;
    }
    next();
  });

  app.use(express.json({ limit: '16mb' }));

  // Health & capability discovery check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      serverGradingReady: isServerGradingConfigured(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Protected Tutor endpoint: Generate Year 1 MCQ quiz from study document and/or prompt
  app.post('/api/quizzes/generate', async (req, res) => {
    try {
      await verifyTutorBearerToken(req.headers.authorization);

      const body = (req.body ?? {}) as {
        topic?: string;
        promptText?: string;
        questionCount?: number;
        difficulty?: QuizDifficultyOption;
        questionStyle?: QuizStyleOption;
        extraInstructions?: string;
        file?: UploadedSourceFile;
      };

      const result = await generateMcqQuiz({
        topic: body.topic,
        promptText: body.promptText,
        questionCount: Number(body.questionCount ?? 10),
        difficulty: body.difficulty ?? 'mixed',
        questionStyle: body.questionStyle ?? 'mixed',
        extraInstructions: body.extraInstructions,
        file: body.file,
      });

      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Quiz generation failed.';
      const status =
        msg.includes('token') || msg.includes('Authorised') || msg.includes('authorised') || msg.includes('session expired')
          ? 401
          : msg.includes('Unsupported') || msg.includes('Provide a') || msg.includes('empty') || msg.includes('10 MB')
            ? 400
            : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Protected Tutor endpoint: Parse an uploaded teacher MCQ question document
  app.post('/api/quizzes/parse', async (req, res) => {
    try {
      await verifyTutorBearerToken(req.headers.authorization);

      const body = (req.body ?? {}) as {
        rawText?: string;
        defaultTitle?: string;
        file?: UploadedSourceFile;
      };

      const result = await parseTeacherMcqDocument({
        rawText: body.rawText,
        defaultTitle: body.defaultTitle,
        file: body.file,
      });

      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Document parsing failed.';
      const status =
        msg.includes('token') || msg.includes('authorised') || msg.includes('session expired')
          ? 401
          : msg.includes('Upload') || msg.includes('Unsupported') || msg.includes('10 MB') || msg.includes('empty')
            ? 400
            : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Protected Tutor endpoint: Regenerate a single MCQ item cleanly
  app.post('/api/quizzes/regenerate-item', async (req, res) => {
    try {
      await verifyTutorBearerToken(req.headers.authorization);

      const body = (req.body ?? {}) as {
        quizTitle?: string;
        topic?: string;
        existingStems?: string[];
        difficulty?: 'foundation' | 'intermediate' | 'challenge';
        currentPrompt?: string;
        instruction?: string;
      };

      const item = await regenerateSingleMcqQuestion({
        quizTitle: String(body.quizTitle ?? 'Year 1 MCQ Quiz').slice(0, 120),
        topic: String(body.topic ?? 'Year 1 Core').slice(0, 120),
        existingStems: Array.isArray(body.existingStems) ? body.existingStems.map(String) : [],
        difficulty: body.difficulty ?? 'intermediate',
        currentPrompt: body.currentPrompt ? String(body.currentPrompt).slice(0, 600) : undefined,
        instruction: body.instruction ? String(body.instruction).slice(0, 500) : undefined,
      });

      res.json({ question: item });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not regenerate question.';
      const status =
        msg.includes('token') || msg.includes('authorised') || msg.includes('session expired')
          ? 401
          : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Tutor-only: store/read/delete private answer keys in /mcqQuizKeys/{quizId}
  app.get('/api/mcq/keys/:quizId', async (req, res) => {
    try {
      await verifyTutorBearerToken(req.headers.authorization);
      const quizId = String(req.params.quizId ?? '').trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
        res.status(400).json({ error: 'Invalid quiz ID.' });
        return;
      }
      const keys = await getServerQuizKeys(quizId);
      res.json({ quizId, keys: keys ?? [] });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to fetch quiz keys.';
      res.status(/token|authorised|expired/i.test(msg) ? 401 : 500).json({ error: msg });
    }
  });

  app.put('/api/mcq/keys/:quizId', async (req, res) => {
    try {
      const tutor = await verifyTutorBearerToken(req.headers.authorization);
      const quizId = String(req.params.quizId ?? '').trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
        res.status(400).json({ error: 'Invalid quiz ID.' });
        return;
      }
      const rawQuestions = (req.body as { questions?: ServerQuizKeyItem[] })?.questions;
      if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
        res.status(400).json({ error: 'Provide non-empty question keys.' });
        return;
      }
      await saveServerQuizKeys({ quizId, tutorUid: tutor.uid, questions: rawQuestions });
      res.json({ ok: true, quizId });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to save server quiz keys.';
      res.status(/token|authorised|expired/i.test(msg) ? 401 : 500).json({ error: msg });
    }
  });

  app.delete('/api/mcq/keys/:quizId', async (req, res) => {
    try {
      await verifyTutorBearerToken(req.headers.authorization);
      const quizId = String(req.params.quizId ?? '').trim();
      if (/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
        await deleteServerQuizKeys(quizId);
      }
      res.json({ ok: true });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to delete quiz keys.';
      res.status(/token|authorised|expired/i.test(msg) ? 401 : 500).json({ error: msg });
    }
  });

  // Student-authenticated: server-side grading & deterministic attempt recording
  app.post('/api/mcq/submit', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`mcq-sub:${clientIp}`, 60, 10 * 60_000)) {
        res.status(429).json({ error: 'Submission rate limit exceeded. Wait a moment and retry.' });
        return;
      }
      const token = await verifyFirebaseBearerToken(req.headers.authorization);
      const body = (req.body ?? {}) as {
        quizId?: string;
        attemptNumber?: number;
        answers?: Record<string, number>;
        elapsedSeconds?: number;
        autoSubmitted?: boolean;
      };
      const quizId = String(body.quizId ?? '').trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
        res.status(400).json({ error: 'Invalid quiz ID.' });
        return;
      }
      const result = await gradeAndRecordMcqAttempt({
        authUid: token.uid,
        quizId,
        attemptNumber: Number(body.attemptNumber ?? 1),
        answers: (body.answers ?? {}) as Record<string, number>,
        elapsedSeconds: Number(body.elapsedSeconds ?? 0),
        autoSubmitted: Boolean(body.autoSubmitted),
      });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Server quiz submission failed.';
      const status = /token|expired|sign in/i.test(msg)
        ? 401
        : /closed|attempts|not found|Invalid/i.test(msg)
          ? 400
          : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Student-authenticated: fetch answer keys & explanations ONLY when reveal policy unlocks
  app.get('/api/mcq/review/:quizId', async (req, res) => {
    try {
      await verifyFirebaseBearerToken(req.headers.authorization);
      const quizId = String(req.params.quizId ?? '').trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
        res.status(400).json({ error: 'Invalid quiz ID.' });
        return;
      }
      const result = await fetchAuthorizedQuizReview({ quizId });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to fetch quiz review.';
      res.status(/token|expired|sign in/i.test(msg) ? 401 : 500).json({ error: msg });
    }
  });

  // Authenticated Study-Mode AI Examiner rubric evaluation for Year 2 written responses
  app.post('/api/written/evaluate', async (req, res) => {
    try {
      const token = await verifyFirebaseBearerToken(req.headers.authorization);
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`written-ai:${token.uid}:${clientIp}`, 25, 10 * 60_000)) {
        res.status(429).json({ error: 'AI rubric rate limit exceeded. Wait a few minutes before retrying.' });
        return;
      }
      const body = (req.body ?? {}) as {
        taskPrompt?: string;
        rubricChecklist?: unknown;
        candidateResponse?: string;
        selfAssessedBand?: number;
      };
      const taskPrompt = String(body.taskPrompt ?? '').trim().slice(0, 1200);
      if (!taskPrompt) {
        res.status(400).json({ error: 'Missing task prompt for rubric evaluation.' });
        return;
      }
      const rubricChecklist = Array.isArray(body.rubricChecklist)
        ? body.rubricChecklist.slice(0, 12).map((item) => String(item ?? '').trim()).filter(Boolean)
        : [];
      const rawBand = Number(body.selfAssessedBand ?? 2);
      const selfAssessedBand: 1 | 2 | 3 = rawBand === 1 ? 1 : rawBand === 3 ? 3 : 2;

      const result = await evaluateWrittenResponseWithAi({
        taskPrompt,
        rubricChecklist,
        candidateResponse: String(body.candidateResponse ?? ''),
        selfAssessedBand,
      });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to evaluate response right now.';
      const status = /token|expired|sign in/i.test(msg)
        ? 401
        : /missing GEMINI_API_KEY|unavailable/i.test(msg)
          ? 503
          : /Write at least/i.test(msg)
            ? 400
            : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Clean redirect so CA7 standalone revision portal opens whether requested as /ca7 or /ca7/
  app.get('/ca7', (_req, res) => {
    res.redirect(302, '/ca7/index.html');
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sentinel Brief server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sentinel Brief server:', err);
  process.exit(1);
});
