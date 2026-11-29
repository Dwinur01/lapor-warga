import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';

const mockPrisma = vi.hoisted(() => ({
  setting: {
    findUnique: vi.fn(),
  },
  category: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  department: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  report: {
    count: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  reportPhoto: {
    createMany: vi.fn(),
    findMany: vi.fn(),
  },
  statusLog: {
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  support: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  comment: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../src/config/db.js', () => ({
  prisma: mockPrisma,
}));

vi.mock('../src/utils/image.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/utils/image.js')>();
  return {
    ...actual,
    processAndSaveImage: vi.fn().mockResolvedValue('/uploads/reports/mock-image.jpg'),
  };
});

import { createApp } from '../src/app.js';

describe('Reports, Reference & Notifications API', () => {
  const app = createApp();
  const citizenToken = jwt.sign(
    { sub: 'citizen-1', role: 'CITIZEN', departmentId: null },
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

  it('GET /api/v1/categories & /departments & /stats/region mengembalikan data referensi', async () => {
    mockPrisma.category.findMany.mockResolvedValue([
      { id: 1, slug: 'jalan-rusak', name: 'Jalan Rusak & Berlubang', icon: 'construction', departmentId: 1 },
    ]);
    mockPrisma.department.findMany.mockResolvedValue([
      { id: 1, code: 'PUPR', name: 'Dinas PUPR', description: '...' },
    ]);
    mockPrisma.report.count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(20);

    const catRes = await request(app).get('/api/v1/categories');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data).toHaveLength(1);

    const deptRes = await request(app).get('/api/v1/departments');
    expect(deptRes.status).toBe(200);
    expect(deptRes.body.data[0].code).toBe('PUPR');

    const statsRes = await request(app).get('/api/v1/stats/region');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toEqual({
      total: 20,
      incoming: 5,
      inProgress: 3,
      completed: 12,
    });
  });

  it('POST /api/v1/reports membuat laporan, tiket, SLA, StatusLog, dan notifikasi', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 0, g: 100, b: 200 } },
    })
      .png()
      .toBuffer();

    mockPrisma.setting.findUnique.mockResolvedValue({ key: 'max_reports_per_day', value: '10' });
    mockPrisma.report.count.mockResolvedValue(0);
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 1,
      slug: 'jalan-rusak',
      departmentId: 1,
      isActive: true,
    });
    mockPrisma.report.findFirst.mockResolvedValue(null);
    mockPrisma.report.create.mockResolvedValue({
      id: 'rep-1',
      ticketCode: 'LW-2026-000001',
      title: 'Jalan berlubang di Jl. Veteran',
      latitude: -7.1712,
      longitude: 112.6415,
      urgency: 'TINGGI',
      status: 'BARU',
    });
    mockPrisma.reportPhoto.findMany.mockResolvedValue([
      { id: 'photo-1', url: '/uploads/reports/mock-image.jpg', kind: 'REPORT', sortOrder: 0 },
    ]);

    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('manualMode', 'true')
      .field('title', 'Jalan berlubang di Jl. Veteran')
      .field('categoryId', '1')
      .field('urgency', 'TINGGI')
      .field('latitude', '-7.1712')
      .field('longitude', '112.6415')
      .attach('photos', pngBuffer, 'jalan.png');

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.ticketCode).toBe('LW-2026-000001');
    expect(mockPrisma.statusLog.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.notification.create).toHaveBeenCalledTimes(1);
  });

  it('POST /api/v1/reports menolak jika batas harian 10 laporan tercapai (429)', async () => {
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    mockPrisma.setting.findUnique.mockResolvedValue({ key: 'max_reports_per_day', value: '10' });
    mockPrisma.report.count.mockResolvedValue(10);
    mockPrisma.category.findFirst.mockResolvedValue({ id: 1, departmentId: 1, isActive: true });

    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('title', 'Laporan ke-11 hari ini')
      .field('categoryId', '1')
      .field('urgency', 'SEDANG')
      .field('latitude', '-7.155')
      .field('longitude', '112.657')
      .attach('photos', pngBuffer, 'foto.png');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('GET /api/v1/reports/public menyembunyikan identitas pelapor anonim', async () => {
    mockPrisma.report.findMany.mockResolvedValue([
      {
        id: 'rep-anon',
        ticketCode: 'LW-2026-000002',
        title: 'Sampah menumpuk',
        description: null,
        latitude: -7.155,
        longitude: 112.657,
        address: 'Gresik',
        district: 'Kebomas',
        village: 'Randuagung',
        urgency: 'SEDANG',
        status: 'BARU',
        isAnonymous: true,
        supportCount: 2,
        createdAt: new Date(),
        category: { id: 2, slug: 'sampah', name: 'Sampah', icon: 'trash-2' },
        department: { id: 2, code: 'DLH', name: 'Dinas Lingkungan Hidup' },
        reporter: { id: 'citizen-1', name: 'Budi Rahasia', avatarUrl: 'https://example.com/a.jpg' },
        photos: [],
      },
    ]);
    mockPrisma.report.count.mockResolvedValue(1);

    const res = await request(app).get('/api/v1/reports/public');

    expect(res.status).toBe(200);
    expect(res.body.data[0].reporter).toEqual({
      name: 'Warga Anonim',
      avatarUrl: null,
    });
  });

  it('POST /api/v1/reports/:id/support bersifat idempoten dan tidak menambah ganda', async () => {
    mockPrisma.report.findUnique.mockResolvedValue({ id: 'rep-1', supportCount: 3 });
    mockPrisma.support.findUnique.mockResolvedValue({ reportId: 'rep-1', userId: 'citizen-1' });

    const res = await request(app)
      .post('/api/v1/reports/rep-1/support')
      .set('Authorization', `Bearer ${citizenToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ supportCount: 3, hasSupported: true });
    expect(mockPrisma.support.create).not.toHaveBeenCalled();
    expect(mockPrisma.report.update).not.toHaveBeenCalled();
  });

  it('GET /api/v1/notifications/unread-count & POST /read-all bekerja', async () => {
    mockPrisma.notification.count.mockResolvedValue(4);
    mockPrisma.notification.updateMany.mockResolvedValue({ count: 4 });

    const countRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data).toEqual({ count: 4 });

    const readAllRes = await request(app)
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.body.data).toEqual({ updatedCount: 4 });
  });
});
