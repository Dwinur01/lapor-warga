import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';

const mockPrisma = vi.hoisted(() => ({
  reportDraft: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  reportPhoto: {
    findMany: vi.fn(),
  },
  report: {
    findMany: vi.fn(),
  },
  user: {
    findMany: vi.fn(),
  },
  notification: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../src/config/db.js', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app.js';
import { cleanupExpiredDrafts, notifyOverdueSlaReports } from '../src/jobs/maintenance.job.js';

describe('Maintenance Jobs & CSV Export', () => {
  const app = createApp();
  const adminToken = jwt.sign(
    { sub: 'admin-1', role: 'ADMIN', departmentId: 1 },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('cleanupExpiredDrafts menghapus ReportDraft kedaluwarsa dan memeriksa foto yatim', async () => {
    mockPrisma.reportDraft.findMany.mockResolvedValue([
      { id: 'draft-1', photoUrls: ['/uploads/reports/orphan.jpg'] },
      { id: 'draft-2', photoUrls: ['/uploads/reports/used.jpg'] },
      { id: 'draft-3', photoUrls: [] },
    ]);
    mockPrisma.reportPhoto.findMany.mockResolvedValue([{ url: '/uploads/reports/used.jpg' }]);
    mockPrisma.reportDraft.deleteMany.mockResolvedValue({ count: 3 });

    const count = await cleanupExpiredDrafts(new Date('2026-06-01T12:00:00Z'));

    expect(count).toBe(3);
    expect(mockPrisma.reportDraft.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.reportPhoto.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.reportDraft.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['draft-1', 'draft-2', 'draft-3'] } },
    });
  });

  it('notifyOverdueSlaReports mengirim notifikasi ke admin dinas untuk laporan terlambat', async () => {
    mockPrisma.report.findMany.mockResolvedValue([
      { id: 'rep-late', ticketCode: 'LW-2026-000010', departmentId: 1 },
    ]);
    mockPrisma.user.findMany.mockResolvedValue([{ id: 'admin-1' }]);
    mockPrisma.notification.findFirst.mockResolvedValue(null);
    mockPrisma.notification.create.mockResolvedValue({ id: 'notif-1' });

    const count = await notifyOverdueSlaReports(new Date('2026-06-01T12:00:00Z'));

    expect(count).toBe(1);
    expect(mockPrisma.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'admin-1',
        reportId: 'rep-late',
        title: 'Melewati SLA: LW-2026-000010',
      }),
    });
  });

  it('GET /api/v1/admin/reports/export mengembalikan CSV ber-header UTF-8 BOM', async () => {
    mockPrisma.report.findMany.mockResolvedValue([
      {
        ticketCode: 'LW-2026-000001',
        title: 'Jalan berlubang, parah',
        urgency: 'TINGGI',
        status: 'BARU',
        district: 'Kebomas',
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
        slaDueAt: new Date('2026-06-03T00:00:00.000Z'),
        category: { name: 'Jalan Rusak' },
        department: { name: 'Dinas PUPR' },
      },
    ]);

    const res = await request(app)
      .get('/api/v1/admin/reports/export')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('Tiket,Judul,Kategori');
    expect(res.text).toContain('LW-2026-000001,"Jalan berlubang, parah",Jalan Rusak');
  });
});
