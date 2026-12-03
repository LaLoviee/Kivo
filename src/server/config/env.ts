import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const candidateEnvs = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../../../.env'),
];
const envPath = candidateEnvs.find((p) => fs.existsSync(p));
dotenv.config(envPath ? { path: envPath } : undefined);

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),

  COOKIE_SECRET: z.string().min(16, 'COOKIE_SECRET minimal 16 karakter'),
  INVITE_CODE_PEPPER: z.string().min(16, 'INVITE_CODE_PEPPER minimal 16 karakter'),
  CV_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'CV_ENCRYPTION_KEY harus tepat 64 karakter hex (32 bytes)'),
  ADMIN_API_KEY: z.string().min(8).default('dev-admin-key'),

  SUPABASE_URL: z.string().url('SUPABASE_URL harus berupa URL valid'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, 'SUPABASE_SERVICE_ROLE_KEY wajib diisi'),

  LLM_PROVIDER: z.enum(['gemini', 'openrouter']).default('gemini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().default('google/gemma-4-31b-it:free'),

  ELEVENLABS_API_KEY: z.string().optional().default(''),
  ELEVENLABS_MODEL_ID: z.string().default('eleven_flash_v2_5'),
  ELEVENLABS_VOICE_ID_ID: z.string().default('21m00Tcm4TlvDq8ikWAM'),
  ELEVENLABS_VOICE_ID_EN: z.string().default('21m00Tcm4TlvDq8ikWAM'),
  MOCK_ELEVENLABS: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),

  DAILY_TTS_CHAR_LIMIT: z.coerce.number().int().nonnegative().default(10000),
  DAILY_LLM_TOKEN_LIMIT: z.coerce.number().int().nonnegative().default(500000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Konfigurasi environment server tidak valid:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
