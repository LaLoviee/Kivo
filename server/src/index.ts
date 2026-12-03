import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.routes.js';
import { interviewRouter } from './routes/interview.routes.js';
import { sessionRouter } from './routes/session.routes.js';
import { errorHandler } from './utils/errors.js';

const app = express();

// Trust proxy agar req.ip akurat di belakang reverse proxy (Render/Railway/Fly)
app.set('trust proxy', 1);

app.use(helmet());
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
    service: 'kivo-server',
    llmProvider: env.LLM_PROVIDER,
    mockElevenLabs: env.MOCK_ELEVENLABS,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/sessions', sessionRouter);
app.use('/api/interview', interviewRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan.',
    },
  });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`🚀 Kivo server berjalan di http://localhost:${env.PORT}`);
});
