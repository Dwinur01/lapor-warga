import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { LOG_REDACT_PATHS } from '../src/config/logger.js';
import {
  createAdminLoginLimiters,
  createOtpRequestLimiters,
  createOtpVerifyLimiter,
} from '../src/middlewares/rateLimit.js';
import { resetGeminiGuardForTests, triagePhotos } from '../src/modules/ai/gemini.service.js';
import { maskPhone } from '../src/modules/auth/otp.provider.js';

describe('Fase A: Keamanan & Konfigurasi Produksi', () => {
  beforeEach(() => {
    resetGeminiGuardForTests();
  });

  it('A4/A3: parseEnv menolak konfigurasi production yang tidak aman', () => {
    const res = parseEnv({
      NODE_ENV: 'production',
      OTP_PROVIDER: 'console',
      JWT_ACCESS_SECRET: 'pendek',
      JWT_REFRESH_SECRET: 'dev-refresh-secret-ganti-di-produksi',
      SEED_SUPERADMIN_PASSWORD: 'LaporWarga2026!',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      const fields = res.error.flatten().fieldErrors;
      expect(fields.DATABASE_URL).toBeDefined();
      expect(fields.JWT_ACCESS_SECRET).toBeDefined();
      expect(fields.JWT_REFRESH_SECRET).toBeDefined();
      expect(fields.SEED_SUPERADMIN_PASSWORD).toBeDefined();
      expect(fields.OTP_PROVIDER).toBeDefined();
    }
  });

  it('A4/A3: parseEnv menerima konfigurasi production yang valid', () => {
    const res = parseEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'mysql://app:strongpass@mysql:3306/laporwarga',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
      SEED_SUPERADMIN_PASSWORD: 'SuperStrongAdminPassword#2026',
      OTP_PROVIDER: 'whatsapp',
      OTP_API_URL: 'https://api.fonnte.com/send',
      OTP_API_KEY: 'fonnte-live-key',
    });

    expect(res.success).toBe(true);
  });

  it('A2: otpRequestLimiters membatasi per nomor, per IP, dan kuota global', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    app.post('/otp', ...createOtpRequestLimiters({ maxPerPhone: 2, maxPerIp: 3, maxDailyGlobal: 10 }), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    // 2 kali nomor sama sukses, ke-3 kena limit per nomor
    await request(app).post('/otp').set('X-Forwarded-For', '1.1.1.1').send({ phone: '081234567890' }).expect(200);
    await request(app).post('/otp').set('X-Forwarded-For', '1.1.1.1').send({ phone: '081234567890' }).expect(200);
    await request(app).post('/otp').set('X-Forwarded-For', '1.1.1.1').send({ phone: '081234567890' }).expect(429);

    // Nomor berbeda dari IP yang sama: 1x lagi masih boleh (total 3 dari IP 1.1.1.1), ke-4 kena limit IP
    await request(app).post('/otp').set('X-Forwarded-For', '1.1.1.1').send({ phone: '081234567891' }).expect(200);
    await request(app).post('/otp').set('X-Forwarded-For', '1.1.1.1').send({ phone: '081234567892' }).expect(429);
  });

  it('A2: otpVerifyLimiter lebih longgar namun tetap membatasi per nomor', async () => {
    const app = express();
    app.use(express.json());
    app.post('/verify', createOtpVerifyLimiter(3), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(app).post('/verify').send({ phone: '081200001111' }).expect(200);
    await request(app).post('/verify').send({ phone: '081200001111' }).expect(200);
    await request(app).post('/verify').send({ phone: '081200001111' }).expect(200);
    await request(app).post('/verify').send({ phone: '081200001111' }).expect(429);
  });

  it('A2: adminLoginLimiters membatasi per IP dan per email secara terpisah', async () => {
    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    app.post('/login', ...createAdminLoginLimiters({ maxPerIp: 4, maxPerEmail: 2 }), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(app).post('/login').set('X-Forwarded-For', '2.2.2.2').send({ email: 'a@gresik.go.id' }).expect(200);
    await request(app).post('/login').set('X-Forwarded-For', '2.2.2.2').send({ email: 'A@gresik.go.id' }).expect(200);
    await request(app).post('/login').set('X-Forwarded-For', '2.2.2.2').send({ email: 'a@gresik.go.id' }).expect(429);
  });

  it('A5: LOG_REDACT_PATHS meredaksi header sensitif dan maskPhone menyamarkan nomor', () => {
    expect(LOG_REDACT_PATHS).toContain('req.headers.authorization');
    expect(LOG_REDACT_PATHS).toContain('req.headers.cookie');
    expect(LOG_REDACT_PATHS).toContain('res.headers["set-cookie"]');
    expect(maskPhone('081234560001')).toBe('0812****001');
  });

  it('A7: triagePhotos menolak saat GEMINI_API_KEY tidak tersedia', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    await expect(
      triagePhotos({
        images: [{ mimeType: 'image/jpeg', base64: 'ZmFrZQ==' }],
        lat: -7.15,
        lng: 112.65,
      }),
    ).rejects.toThrow();
    vi.unstubAllEnvs();
  });
});
