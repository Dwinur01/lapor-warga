import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const DEV_ACCESS_SECRET = 'dev-access-secret-ganti-di-produksi';
const DEV_REFRESH_SECRET = 'dev-refresh-secret-ganti-di-produksi';
const DEV_SUPERADMIN_PASSWORD = 'LaporWarga2026!';

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  OTP_PROVIDER: z.enum(['console', 'whatsapp']).default('console'),
  OTP_API_URL: z.string().url().default('https://api.fonnte.com/send'),
  OTP_API_KEY: z.string().optional(),
  OTP_DAILY_GLOBAL_LIMIT: z.coerce.number().int().positive().default(1000),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_DAILY_LIMIT: z.coerce.number().int().positive().default(500),
  SEED_SUPERADMIN_EMAIL: z.string().email().default('admin@laporwarga.local'),
  SEED_SUPERADMIN_PASSWORD: z.string().optional(),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(8),
});

export function parseEnv(raw: NodeJS.ProcessEnv) {
  const base = rawEnvSchema.safeParse(raw);
  if (!base.success) {
    return base;
  }

  const data = base.data;
  const isProd = data.NODE_ENV === 'production';

  const resolved = {
    ...data,
    JWT_ACCESS_SECRET: data.JWT_ACCESS_SECRET || (isProd ? '' : DEV_ACCESS_SECRET),
    JWT_REFRESH_SECRET: data.JWT_REFRESH_SECRET || (isProd ? '' : DEV_REFRESH_SECRET),
    SEED_SUPERADMIN_PASSWORD:
      data.SEED_SUPERADMIN_PASSWORD || (isProd ? '' : DEV_SUPERADMIN_PASSWORD),
  };

  const refinedSchema = rawEnvSchema
    .extend({
      JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET minimal 16 karakter'),
      JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET minimal 16 karakter'),
      SEED_SUPERADMIN_PASSWORD: z
        .string()
        .min(6, 'SEED_SUPERADMIN_PASSWORD minimal 6 karakter'),
    })
    .superRefine((val, ctx) => {
      if (val.NODE_ENV !== 'production') return;

      if (!val.DATABASE_URL?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: 'DATABASE_URL wajib diisi di production',
        });
      }
      if (val.JWT_ACCESS_SECRET.length < 32 || val.JWT_ACCESS_SECRET === DEV_ACCESS_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET wajib diisi minimal 32 karakter dan bukan nilai default',
        });
      }
      if (val.JWT_REFRESH_SECRET.length < 32 || val.JWT_REFRESH_SECRET === DEV_REFRESH_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET wajib diisi minimal 32 karakter dan bukan nilai default',
        });
      }
      if (
        val.SEED_SUPERADMIN_PASSWORD.length < 12 ||
        val.SEED_SUPERADMIN_PASSWORD === DEV_SUPERADMIN_PASSWORD ||
        val.SEED_SUPERADMIN_PASSWORD === 'ganti-saat-seed'
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SEED_SUPERADMIN_PASSWORD'],
          message:
            'SEED_SUPERADMIN_PASSWORD wajib diisi minimal 12 karakter dan bukan nilai default',
        });
      }
      if (val.OTP_PROVIDER === 'console') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['OTP_PROVIDER'],
          message: "OTP_PROVIDER tidak boleh 'console' pada mode production",
        });
      }
      if (val.OTP_PROVIDER === 'whatsapp' && !val.OTP_API_KEY?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['OTP_API_KEY'],
          message: 'OTP_API_KEY wajib diisi jika OTP_PROVIDER=whatsapp di production',
        });
      }
    });

  return refinedSchema.safeParse(resolved);
}

const parsed = parseEnv(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
