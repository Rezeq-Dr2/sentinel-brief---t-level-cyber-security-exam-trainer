import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { verifyTutorBearerToken } from './server/firebaseTokenVerifier.ts';
import {
  generateMcqQuiz,
  parseTeacherMcqDocument,
  regenerateSingleMcqQuestion,
} from './server/quizAiService.ts';
import type {
  QuizDifficultyOption,
  QuizStyleOption,
  UploadedSourceFile,
} from './server/quizAiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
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
