import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { authenticate } from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/error.js';
import { createAuthRateLimiter } from '../src/middlewares/rateLimit.js';
import { requireRoles, resolveDepartmentScope } from '../src/middlewares/rbac.js';

const mockPrisma = vi.hoisted(() => ({
  otpCode: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  refreshToken: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../src/config/db.js', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app.js';

describe('Auth & RBAC API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
      }
      return Promise.all(arg as Array<Promise<unknown>>);
    });
  });

  it('POST /api/v1/auth/otp/request berhasil mengirim OTP dan memvalidasi format HP', async () => {
    mockPrisma.otpCode.findFirst.mockResolvedValue(null);
    mockPrisma.otpCode.create.mockResolvedValue({ id: 'otp-1' });

    const res = await request(app).post('/api/v1/auth/otp/request').send({
      phone: '081234567890',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mockPrisma.otpCode.create).toHaveBeenCalledTimes(1);
    const createCall = mockPrisma.otpCode.create.mock.calls[0]?.[0] as {
      data: { phone: string };
    };
    expect(createCall.data.phone).toBe('+6281234567890');
  });

  it('POST /api/v1/auth/otp/request menolak kirim ulang dalam 60 detik (429)', async () => {
    mockPrisma.otpCode.findFirst.mockResolvedValue({ id: 'otp-recent' });

    const res = await request(app).post('/api/v1/auth/otp/request').send({
      phone: '+6281234567890',
    });

    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('POST /api/v1/auth/otp/verify sukses untuk pengguna baru dan set cookie refresh', async () => {
    const codeHash = await bcrypt.hash('123456', 10);
    mockPrisma.otpCode.findFirst.mockResolvedValue({
      id: 'otp-1',
      phone: '+6281234567891',
      codeHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      usedAt: null,
    });
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'user-1',
      name: 'Budi Santoso',
      phone: '+6281234567891',
      email: null,
      avatarUrl: null,
      role: 'CITIZEN',
      departmentId: null,
      isActive: true,
    });
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

    const res = await request(app).post('/api/v1/auth/otp/verify').send({
      phone: '081234567891',
      code: '123456',
      name: 'Budi Santoso',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.accessToken).toBe('string');
    expect(res.body.data.user.name).toBe('Budi Santoso');
    expect(res.headers['set-cookie']?.[0]).toContain('refreshToken=');
    expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
  });

  it('POST /api/v1/auth/otp/verify gagal bila OTP salah dan menambah attempts', async () => {
    const codeHash = await bcrypt.hash('123456', 10);
    mockPrisma.otpCode.findFirst.mockResolvedValue({
      id: 'otp-2',
      phone: '+6281234567892',
      codeHash,
      attempts: 1,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      usedAt: null,
    });

    const res = await request(app).post('/api/v1/auth/otp/verify').send({
      phone: '+6281234567892',
      code: '999999',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(mockPrisma.otpCode.update).toHaveBeenCalledWith({
      where: { id: 'otp-2' },
      data: { attempts: { increment: 1 } },
    });
  });

  it('POST /api/v1/auth/otp/verify gagal bila OTP sudah kedaluwarsa', async () => {
    const codeHash = await bcrypt.hash('123456', 10);
    mockPrisma.otpCode.findFirst.mockResolvedValue({
      id: 'otp-3',
      phone: '+6281234567893',
      codeHash,
      attempts: 0,
      expiresAt: new Date(Date.now() - 1000),
      usedAt: null,
    });

    const res = await request(app).post('/api/v1/auth/otp/verify').send({
      phone: '+6281234567893',
      code: '123456',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/auth/admin/login sukses untuk ADMIN dengan password valid', async () => {
    const passwordHash = await bcrypt.hash('Rahasia123!', 10);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      name: 'Admin PUPR',
      phone: null,
      email: 'admin.pupr@laporwarga.local',
      passwordHash,
      avatarUrl: null,
      role: 'ADMIN',
      departmentId: 1,
      isActive: true,
    });
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-admin' });

    const res = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'admin.pupr@laporwarga.local',
      password: 'Rahasia123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.headers['set-cookie']?.[0]).toContain('refreshToken=');
  });

  it('POST /api/v1/auth/refresh melakukan rotasi refresh token', async () => {
    mockPrisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-old',
      userId: 'user-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'user-1',
        name: 'Budi',
        phone: '+6281234567890',
        email: null,
        avatarUrl: null,
        role: 'CITIZEN',
        departmentId: null,
        isActive: true,
      },
    });
    mockPrisma.refreshToken.update.mockResolvedValue({ id: 'rt-old' });
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-new' });

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', ['refreshToken=valid-raw-token']);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.accessToken).toBe('string');
    expect(mockPrisma.refreshToken.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('GET /api/v1/me menolak akses tanpa token (401) dan mengizinkan token valid', async () => {
    const unauthRes = await request(app).get('/api/v1/me');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe('UNAUTHORIZED');

    const token = jwt.sign(
      { sub: 'user-1', role: 'CITIZEN', departmentId: null },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' },
    );
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      name: 'Budi',
      phone: '+6281234567890',
      email: null,
      avatarUrl: null,
      role: 'CITIZEN',
      departmentId: null,
      isActive: true,
    });

    const authRes = await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${token}`);
    expect(authRes.status).toBe(200);
    expect(authRes.body.data.id).toBe('user-1');
  });

  it('Rate limiter mengembalikan 429 RATE_LIMITED saat batas terlampaui', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.post('/limited', createAuthRateLimiter(2, 60_000), (_req, res) => {
      res.json({ success: true });
    });

    await request(testApp).post('/limited').send({ phone: '+628111111111' }).expect(200);
    await request(testApp).post('/limited').send({ phone: '+628111111111' }).expect(200);
    const blocked = await request(testApp).post('/limited').send({ phone: '+628111111111' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('RBAC middleware mengembalikan 403 FORBIDDEN untuk peran dan dinas yang tidak berhak', async () => {
    const testApp = express();
    testApp.get('/admin-only', authenticate, requireRoles('ADMIN', 'SUPER_ADMIN'), (_req, res) => {
      res.json({ success: true });
    });
    testApp.use(errorHandler);

    const citizenToken = jwt.sign(
      { sub: 'user-1', role: 'CITIZEN', departmentId: null },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' },
    );

    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${citizenToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    expect(() =>
      resolveDepartmentScope({ id: 'adm-1', role: 'ADMIN', departmentId: 1 }, 2),
    ).toThrow();
    expect(
      resolveDepartmentScope({ id: 'sa-1', role: 'SUPER_ADMIN', departmentId: null }, 2),
    ).toBe(2);
  });
});
