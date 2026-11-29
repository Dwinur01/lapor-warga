import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';

const mockPrisma = vi.hoisted(() => ({
  report: {
    findUnique: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
  },
  statusLog: {
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
  setting: {
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../src/config/db.js', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app.js';

describe('Admin API & Status Transitions', () => {
  const app = createApp();
  const adminToken = jwt.sign(
    { sub: 'admin-1', role: 'ADMIN', departmentId: 1 },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );
  const superAdminToken = jwt.sign(
    { sub: 'sa-1', role: 'SUPER_ADMIN', departmentId: null },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
      }
      return Promise.all(arg as Array<Promise<unknown>>);
    });
  });

  it('menolak transisi status tidak valid (409 CONFLICT)', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      status: 'BARU',
      departmentId: 1,
      photos: [],
    });

    const res = await request(app)
      .patch('/api/v1/admin/reports/rep-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SELESAI' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('menolak transisi ke SELESAI jika belum ada foto bukti PROOF (400)', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      status: 'DIPROSES',
      departmentId: 1,
      photos: [],
    });

    const res = await request(app)
      .patch('/api/v1/admin/reports/rep-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SELESAI' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('berhasil mengubah DIPROSES -> SELESAI jika bukti ada dan membuat StatusLog + Notification', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      ticketCode: 'LW-2026-000001',
      reporterId: 'citizen-1',
      status: 'DIPROSES',
      departmentId: 1,
      photos: [{ id: 'proof-1', kind: 'PROOF', url: '/uploads/proofs/a.jpg' }],
    });
    mockPrisma.report.update.mockResolvedValue({
      id: 'rep-1',
      status: 'SELESAI',
      latitude: -7.155,
      longitude: 112.657,
    });

    const res = await request(app)
      .patch('/api/v1/admin/reports/rep-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SELESAI', note: 'Lubang sudah ditambal.' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('SELESAI');
    expect(mockPrisma.statusLog.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.notification.create).toHaveBeenCalledTimes(1);
  });

  it('membatasi ADMIN hanya untuk dinasnya sendiri (403 untuk dinas lain)', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-2',
      status: 'BARU',
      departmentId: 2,
      photos: [],
    });

    const res = await request(app)
      .patch('/api/v1/admin/reports/rep-2/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'DIVERIFIKASI' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('hanya SUPER_ADMIN yang dapat mengakses /admin/settings (403 untuk ADMIN)', async () => {
    const adminRes = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(403);

    mockPrisma.setting.findMany.mockResolvedValue([{ key: 'ai_confidence_threshold', value: '0.60' }]);
    const saRes = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(saRes.status).toBe(200);
    expect(saRes.body.data.ai_confidence_threshold).toBe('0.60');
  });
});
