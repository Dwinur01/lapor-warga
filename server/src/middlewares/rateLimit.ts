import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../utils/response.js';

function rateLimitHandler(_req: Request, res: Response): void {
  sendError(
    res,
    429,
    'RATE_LIMITED',
    'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.',
  );
}

function getBodyString(req: Request, field: string): string {
  const body = req.body as Record<string, unknown> | undefined;
  const val = body?.[field];
  return typeof val === 'string' ? val.trim() : '';
}

function normalizePhoneKey(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (!cleaned) return 'unknown';
  if (cleaned.startsWith('+62')) return `0${cleaned.slice(3)}`;
  if (cleaned.startsWith('62')) return `0${cleaned.slice(2)}`;
  return cleaned;
}

/**
 * Limiter permintaan OTP:
 * 1) per nomor HP, 2) per IP (mencegah OTP pumping lintas nomor), 3) kuota harian global.
 */
export function createOtpRequestLimiters(opts?: {
  maxPerPhone?: number;
  maxPerIp?: number;
  maxDailyGlobal?: number;
  windowMs?: number;
}) {
  const windowMs = opts?.windowMs ?? 15 * 60 * 1000;
  const perPhone = rateLimit({
    windowMs,
    max: opts?.maxPerPhone ?? 5,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `otp-req-phone:${normalizePhoneKey(getBodyString(req, 'phone'))}`,
    handler: rateLimitHandler,
  });

  const perIp = rateLimit({
    windowMs,
    max: opts?.maxPerIp ?? 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `otp-req-ip:${req.ip ?? 'unknown'}`,
    handler: rateLimitHandler,
  });

  const dailyGlobal = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    max: opts?.maxDailyGlobal ?? env.OTP_DAILY_GLOBAL_LIMIT,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: () => 'otp-req-global',
    handler: rateLimitHandler,
  });

  return [perPhone, perIp, dailyGlobal];
}

/**
 * Limiter verifikasi OTP: lebih longgar per nomor agar warga yang salah ketik tidak langsung terkunci 15 menit.
 */
export function createOtpVerifyLimiter(maxPerPhone = 15, windowMs = 15 * 60 * 1000) {
  return rateLimit({
    windowMs,
    max: maxPerPhone,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `otp-verify:${normalizePhoneKey(getBodyString(req, 'phone'))}`,
    handler: rateLimitHandler,
  });
}

/**
 * Limiter login admin: terpisah per IP dan per email.
 */
export function createAdminLoginLimiters(opts?: {
  maxPerIp?: number;
  maxPerEmail?: number;
  windowMs?: number;
}) {
  const windowMs = opts?.windowMs ?? 15 * 60 * 1000;
  const perIp = rateLimit({
    windowMs,
    max: opts?.maxPerIp ?? 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `admin-login-ip:${req.ip ?? 'unknown'}`,
    handler: rateLimitHandler,
  });

  const perEmail = rateLimit({
    windowMs,
    max: opts?.maxPerEmail ?? 5,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) =>
      `admin-login-email:${getBodyString(req, 'email').toLowerCase() || 'anonymous'}`,
    handler: rateLimitHandler,
  });

  return [perIp, perEmail];
}

export function createAuthRateLimiter(maxRequests = 5, windowMs = 15 * 60 * 1000) {
  return rateLimit({
    windowMs,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const identifier = getBodyString(req, 'phone') || getBodyString(req, 'email') || 'anonymous';
      return `${req.ip ?? 'unknown'}:${identifier}`;
    },
    handler: rateLimitHandler,
  });
}

export const otpRequestLimiters = createOtpRequestLimiters();
export const otpVerifyLimiter = createOtpVerifyLimiter();
export const adminLoginLimiters = createAdminLoginLimiters();

/**
 * Rate limiter umum API: 100 permintaan / menit per IP klien (memanfaatkan trust proxy).
 */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ip ?? 'unknown',
  handler: rateLimitHandler,
});

/**
 * Rate limiter analisis AI: 10 permintaan / jam per pengguna.
 */
export const analyzeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? 'unknown',
  handler: rateLimitHandler,
});
