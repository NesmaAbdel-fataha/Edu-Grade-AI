import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables from .env
dotenv.config();

const environmentSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGO_URI: z.string().default('mongodb://localhost:27017/edugrade'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000), // 15 minutes
  RATE_LIMIT_MAX: z.coerce.number().default(process.env.NODE_ENV === 'production' ? 100 : 1000),
  JWT_ACCESS_SECRET: z.string().default('super_secret_access_key_12345'),
  JWT_REFRESH_SECRET: z.string().default('super_secret_refresh_key_54321'),
  ACCESS_TOKEN_EXPIRES: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES: z.string().default('7d'),
  LLM_PROVIDER: z.enum(['mock', 'openai', 'gemini', 'openrouter']).default('mock'),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().default('gemini-2.5-flash-lite'),
  LLM_TIMEOUT_MS: z.coerce.number().default(30000),
  LLM_BASE_URL: z.string().url().optional(),
  OCR_PROVIDER: z
    .enum(['mock', 'gemini'])
    .default(process.env.NODE_ENV === 'test' ? 'mock' : 'gemini'),
  OCR_API_KEY: z.string().trim().optional().default(''),
  OCR_MODEL: z.string().default('gemini-2.5-flash-lite'),
  OCR_TIMEOUT_MS: z.coerce.number().default(60000),
  OCR_BASE_URL: z.string().url().optional(),
  FILE_STORAGE_PROVIDER: z.enum(['local', 'supabase']).default('local'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional(),
  SUPABASE_BUCKET: z.string().default('edugrade-private'),
});

const parsedEnv = environmentSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid environment configuration:', JSON.stringify(parsedEnv.error.format(), null, 2));
  process.exit(1);
}

export const env = parsedEnv.data;
export default env;
