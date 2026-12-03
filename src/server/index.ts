import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.routes.js';
import { interviewRouter } from './routes/interview.routes.js';
import { sessionRouter } from './routes/session.routes.js';
import { errorHandler } from './utils/errors.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser(env.COOKIE_SECRET));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'kivo',
    llmProvider: env.LLM_PROVIDER,
    mockElevenLabs: env.MOCK_ELEVENLABS,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/sessions', sessionRouter);
app.use('/api/interview', interviewRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan.',
    },
  });
});

const clientDistDir = path.resolve(process.cwd(), 'dist/client');
if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`Kivo berjalan di http://localhost:${env.PORT}`);
});
