import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { sanitizePrecisionMeasurements, sanitizeTriageOutput, TriageSchema } from '../src/modules/ai/triage.schema.js';

const mockPrisma = vi.hoisted(() => ({
  setting: {
    findUnique: vi.fn(),
  },
  category: {
    findFirst: vi.fn(),
  },
  department: {
    findFirst: vi.fn(),
  },
  reportDraft: {
    create: vi.fn(),
    findFirst: vi.fn(),
    delete: vi.fn(),
  },
  report: {
    count: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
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
  },
  $transaction: vi.fn(),
}));

const mockTriagePhotos = vi.hoisted(() => vi.fn());

vi.mock('../src/config/db.js', () => ({
  prisma: mockPrisma,
}));

vi.mock('../src/modules/ai/gemini.service.js', () => ({
  triagePhotos: mockTriagePhotos,
}));

vi.mock('../src/utils/image.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/utils/image.js')>();
  return {
    ...actual,
    processAndSaveImage: vi.fn().mockResolvedValue('/uploads/reports/ai-mock.jpg'),
  };
});

import { createApp } from '../src/app.js';

describe('AI Triage & Analyze API', () => {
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

  it('sanitizePrecisionMeasurements membersihkan ukuran presisi (cm, m2, meter, mm)', () => {
    const raw = 'Lubang sedalam 15 cm dan lebar 2 m2 di jalan.';
    const cleaned = sanitizePrecisionMeasurements(raw, 'Fallback');
    expect(cleaned).not.toMatch(/\b\d+\s?(cm|m2|m²|meter|mm)\b/i);

    const parsed = TriageSchema.parse({
      isProblem: true,
      category: 'jalan-rusak',
      urgency: 'TINGGI',
      confidence: 0.9,
      reason: 'Lubang sedalam 20 cm di jalur utama.',
      title: 'Lubang 50 cm di jalan',
      summary: 'Lubang seluas 2 m² mengganggu kendaraan.',
    });
    const sanitized = sanitizeTriageOutput(parsed);
    expect(sanitized.reason).not.toContain('20 cm');
    expect(sanitized.title).not.toContain('50 cm');
    expect(sanitized.summary).not.toContain('2 m²');
  });

  it('POST /api/v1/reports/analyze mengembalikan hasil AI, routing dinas, dan draftId', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();

    mockTriagePhotos.mockResolvedValue({
      isProblem: true,
      category: 'jalan-rusak',
      urgency: 'TINGGI',
      confidence: 0.92,
      reason: 'Lubang besar di jalur aktif kendaraan.',
      title: 'Jalan berlubang besar di jalur utama',
      summary: 'Terdapat lubang besar di permukaan aspal.',
    });
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 1,
      slug: 'jalan-rusak',
      name: 'Jalan Rusak & Berlubang',
      departmentId: 1,
      department: { id: 1, code: 'PUPR', name: 'Dinas PUPR' },
    });
    mockPrisma.setting.findUnique.mockResolvedValue({
      key: 'ai_confidence_threshold',
      value: '0.60',
    });
    mockPrisma.reportDraft.create.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
    });

    const res = await request(app)
      .post('/api/v1/reports/analyze')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('latitude', '-7.155')
      .field('longitude', '112.657')
      .attach('photos', pngBuffer, 'lubang.png');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.draftId).toBe('11111111-1111-4111-8111-111111111111');
    expect(res.body.data.ai.status).toBe('SUCCESS');
    expect(res.body.data.ai.department).toEqual({ id: 1, name: 'Dinas PUPR' });
    expect(res.body.data.ai.needsManualCategory).toBe(false);
  });

  it('POST /api/v1/reports/analyze menandai LOW_CONFIDENCE dan needsManualCategory jika < threshold', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 50, g: 50, b: 50 } },
    })
      .png()
      .toBuffer();
    mockTriagePhotos.mockResolvedValue({
      isProblem: true,
      category: 'lainnya',
      urgency: 'RENDAH',
      confidence: 0.45,
      reason: 'Gambar kurang jelas untuk memastikan kategori.',
      title: 'Masalah lingkungan kurang jelas',
      summary: 'Terlihat gangguan ringan pada area publik.',
    });
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 8,
      slug: 'lainnya',
      name: 'Lainnya',
      departmentId: 5,
      department: { id: 5, code: 'ADMIN-KOTA', name: 'Admin Pusat' },
    });
    mockPrisma.setting.findUnique.mockResolvedValue({
      key: 'ai_confidence_threshold',
      value: '0.60',
    });
    mockPrisma.reportDraft.create.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
    });

    const res = await request(app)
      .post('/api/v1/reports/analyze')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('latitude', '-7.155')
      .field('longitude', '112.657')
      .attach('photos', pngBuffer, 'buram.png');

    expect(res.status).toBe(200);
    expect(res.body.data.ai.status).toBe('LOW_CONFIDENCE');
    expect(res.body.data.ai.needsManualCategory).toBe(true);
  });

  it('POST /api/v1/reports/analyze mengembalikan 422 AI_NOT_A_PROBLEM jika isProblem false', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 200, g: 150, b: 100 } },
    })
      .png()
      .toBuffer();
    mockTriagePhotos.mockResolvedValue({
      isProblem: false,
      category: 'lainnya',
      urgency: 'RENDAH',
      confidence: 0.95,
      reason: 'Foto menampilkan makanan, bukan masalah fasilitas publik.',
      title: 'Bukan masalah publik',
      summary: 'Foto tidak relevan.',
    });

    const res = await request(app)
      .post('/api/v1/reports/analyze')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('latitude', '-7.155')
      .field('longitude', '112.657')
      .attach('photos', pngBuffer, 'selfie.png');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('AI_NOT_A_PROBLEM');
  });

  it('POST /api/v1/reports/analyze mengembalikan 502 AI_UNAVAILABLE jika Gemini gagal', async () => {
    const pngBuffer = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 100, g: 100, b: 100 } },
    })
      .png()
      .toBuffer();
    mockTriagePhotos.mockRejectedValue(new Error('AI_TIMEOUT'));

    const res = await request(app)
      .post('/api/v1/reports/analyze')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('latitude', '-7.155')
      .field('longitude', '112.657')
      .attach('photos', pngBuffer, 'foto.png');

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_UNAVAILABLE');
  });

  it('POST /api/v1/reports dengan draftId menyalin kolom ai* dan menandai aiCorrected saat diubah', async () => {
    mockPrisma.setting.findUnique.mockResolvedValue({ key: 'max_reports_per_day', value: '10' });
    mockPrisma.report.count.mockResolvedValue(0);
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 2,
      slug: 'sampah',
      departmentId: 2,
      isActive: true,
    });
    mockPrisma.reportDraft.findFirst.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      userId: 'citizen-1',
      photoUrls: ['/uploads/reports/ai-mock.jpg'],
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      aiResult: {
        status: 'SUCCESS',
        categoryId: 1,
        categorySlug: 'jalan-rusak',
        urgency: 'SEDANG',
        departmentId: 1,
        confidence: 0.85,
        reason: 'Alasan AI',
        title: 'Judul AI',
        summary: 'Ringkasan AI',
        raw: {},
      },
    });
    mockPrisma.report.findFirst.mockResolvedValue(null);
    mockPrisma.report.create.mockResolvedValue({
      id: 'rep-ai-1',
      ticketCode: 'LW-2026-000001',
      latitude: -7.155,
      longitude: 112.657,
      aiCorrected: true,
    });
    mockPrisma.reportPhoto.findMany.mockResolvedValue([]);

    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        draftId: '11111111-1111-4111-8111-111111111111',
        title: 'Tumpukan sampah di pinggir jalan',
        categoryId: 2,
        urgency: 'TINGGI',
        latitude: -7.155,
        longitude: 112.657,
      });

    expect(res.status).toBe(201);
    const createArgs = mockPrisma.report.create.mock.calls[0]?.[0] as {
      data: { aiCategoryId: number; aiCorrected: boolean };
    };
    expect(createArgs.data.aiCategoryId).toBe(1);
    expect(createArgs.data.aiCorrected).toBe(true);
    expect(mockPrisma.reportDraft.delete).toHaveBeenCalledTimes(1);
  });
});
