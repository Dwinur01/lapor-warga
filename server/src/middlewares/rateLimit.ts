import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/response.js';

function rateLimitHandler(_req: Request, res: Response): void {
  sendError(
    res,
    429,
    'RATE_LIMITED',
    'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.',
  );
}

/**
 * Rate limiter untuk endpoint autentikasi (OTP & login): 5 permintaan / 15 menit per IP+identitas.
 */
export function createAuthRateLimiter(maxRequests = 5, windowMs = 15 * 60 * 1000) {
  return rateLimit({
    windowMs,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const body = req.body as Record<string, unknown> | undefined;
      const identifier =
        (typeof body?.phone === 'string' && body.phone) ||
        (typeof body?.email === 'string' && body.email) ||
        'anonymous';
      return `${req.ip ?? 'unknown'}:${identifier}`;
    },
    handler: rateLimitHandler,
  });
}

export const authRateLimiter = createAuthRateLimiter();

/**
 * Rate limiter umum API: 100 permintaan / menit per pengguna atau IP.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? 'unknown',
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
