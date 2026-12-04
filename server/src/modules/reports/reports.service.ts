import type { AiStatus, Prisma, Urgency } from '@prisma/client';
import { prisma } from '../../config/db.js';
import type { AuthUser } from '../../middlewares/auth.js';
import { compressImageForAi, processAndSaveImage } from '../../utils/image.js';
import { AppError } from '../../utils/response.js';
import { getSlaDueAtFromDb } from '../../utils/sla.js';
import { generateTicketCode } from '../../utils/ticket.js';
import { triagePhotos } from '../ai/gemini.service.js';
import type {
  AnalyzeReportInput,
  CreateReportInput,
  MyReportsQuery,
  PublicReportsQuery,
} from './reports.schema.js';

const DEFAULT_MAX_REPORTS_PER_DAY = 10;
const DEFAULT_AI_CONFIDENCE_THRESHOLD = 0.6;
const DRAFT_TTL_MS = 2 * 60 * 60 * 1000; // 2 jam

interface StoredAiResult {
  status: AiStatus;
  categoryId: number;
  categorySlug: string;
  urgency: Urgency;
  departmentId: number | null;
  confidence: number;
  reason: string;
  title: string;
  summary: string;
  raw: Record<string, unknown>;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function sanitizeReporter(
  isAnonymous: boolean,
  reporter: { id: string; name: string; avatarUrl: string | null } | null,
  viewer?: AuthUser,
) {
  const isStaff =
    viewer &&
    (viewer.role === 'ADMIN' || viewer.role === 'OFFICER' || viewer.role === 'SUPER_ADMIN');
  if (isAnonymous && !isStaff) {
    return { name: 'Warga Anonim', avatarUrl: null };
  }
  if (!reporter) {
    return { name: 'Warga', avatarUrl: null };
  }
  return {
    id: isStaff ? reporter.id : undefined,
    name: reporter.name,
    avatarUrl: reporter.avatarUrl,
  };
}

export class ReportsService {
  async analyzeReport(
    userId: string,
    input: AnalyzeReportInput,
    files: Express.Multer.File[],
  ) {
    if (files.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Minimal 1 foto wajib diunggah untuk analisis', [
        { field: 'photos', message: 'Minimal 1 foto wajib diunggah' },
      ]);
    }

    const aiImages = await Promise.all(files.map((file) => compressImageForAi(file.buffer)));

    let triage;
    try {
      triage = await triagePhotos({
        images: aiImages,
        description: input.description,
        lat: input.latitude,
        lng: input.longitude,
      });
    } catch {
      throw new AppError(
        502,
        'AI_UNAVAILABLE',
        'Layanan analisis AI sedang tidak tersedia. Silakan lanjutkan dengan mode manual.',
      );
    }

    if (!triage.isProblem) {
      throw new AppError(
        422,
        'AI_NOT_A_PROBLEM',
        triage.reason || 'Foto tidak menampilkan masalah fasilitas atau lingkungan publik.',
      );
    }

    const [category, thresholdSetting] = await Promise.all([
      prisma.category.findFirst({
        where: { slug: triage.category, isActive: true },
        include: {
          department: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.setting.findUnique({ where: { key: 'ai_confidence_threshold' } }),
    ]);

    if (!category) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Kategori hasil triase tidak ditemukan di database');
    }

    const threshold = thresholdSetting
      ? Number.parseFloat(thresholdSetting.value) || DEFAULT_AI_CONFIDENCE_THRESHOLD
      : DEFAULT_AI_CONFIDENCE_THRESHOLD;

    const aiStatus: AiStatus = triage.confidence >= threshold ? 'SUCCESS' : 'LOW_CONFIDENCE';
    const needsManualCategory = aiStatus === 'LOW_CONFIDENCE';

    const photoUrls = await Promise.all(
      files.map((file) => processAndSaveImage(file.buffer, { subDir: 'reports' })),
    );

    const storedAi: StoredAiResult = {
      status: aiStatus,
      categoryId: category.id,
      categorySlug: category.slug,
      urgency: triage.urgency,
      departmentId: category.departmentId ?? null,
      confidence: triage.confidence,
      reason: triage.reason,
      title: triage.title,
      summary: triage.summary,
      raw: triage as unknown as Record<string, unknown>,
    };

    const draft = await prisma.reportDraft.create({
      data: {
        userId,
        photoUrls,
        latitude: input.latitude,
        longitude: input.longitude,
        description: input.description ?? null,
        aiResult: storedAi as unknown as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + DRAFT_TTL_MS),
      },
    });

    return {
      draftId: draft.id,
      ai: {
        status: aiStatus,
        isProblem: true,
        category: {
          id: category.id,
          slug: category.slug,
          name: category.name,
        },
        urgency: triage.urgency,
        confidence: triage.confidence,
        reason: triage.reason,
        title: triage.title,
        summary: triage.summary,
        department: category.department
          ? { id: category.department.id, name: category.department.name }
          : null,
        needsManualCategory,
      },
    };
  }

  async createReport(
    userId: string,
    input: CreateReportInput,
    files: Express.Multer.File[],
  ) {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const [limitSetting, todayCount, category] = await Promise.all([
      prisma.setting.findUnique({ where: { key: 'max_reports_per_day' } }),
      prisma.report.count({
        where: {
          reporterId: userId,
          createdAt: { gte: startOfDay },
        },
      }),
      prisma.category.findFirst({
        where: { id: input.categoryId, isActive: true },
      }),
    ]);

    const maxPerDay = limitSetting
      ? Number.parseInt(limitSetting.value, 10) || DEFAULT_MAX_REPORTS_PER_DAY
      : DEFAULT_MAX_REPORTS_PER_DAY;

    if (todayCount >= maxPerDay) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Batas harian ${maxPerDay} laporan per hari telah tercapai`,
      );
    }

    if (!category) {
      throw new AppError(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
    }

    const departmentId = input.departmentId ?? category.departmentId ?? null;
    if (input.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: input.departmentId, isActive: true },
      });
      if (!dept) {
        throw new AppError(404, 'NOT_FOUND', 'Dinas tujuan tidak ditemukan');
      }
    }

    let photoUrls: string[] = [];
    let aiFields: {
      aiStatus: AiStatus;
      aiCategoryId: number | null;
      aiUrgency: Urgency | null;
      aiConfidence: number | null;
      aiReason: string | null;
      aiSummary: string | null;
      aiRaw: Prisma.InputJsonValue | undefined;
      aiCorrected: boolean;
    } = {
      aiStatus: 'FAILED',
      aiCategoryId: null,
      aiUrgency: null,
      aiConfidence: null,
      aiReason: null,
      aiSummary: null,
      aiRaw: undefined,
      aiCorrected: false,
    };

    if (input.draftId) {
      const draft = await prisma.reportDraft.findFirst({
        where: { id: input.draftId, userId },
      });
      if (!draft) {
        throw new AppError(404, 'NOT_FOUND', 'Draf analisis tidak ditemukan');
      }
      if (draft.expiresAt.getTime() < now.getTime()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Draf analisis sudah kedaluwarsa, silakan analisis ulang');
      }

      photoUrls = Array.isArray(draft.photoUrls) ? (draft.photoUrls as string[]) : [];
      const storedAi = draft.aiResult as unknown as StoredAiResult | null;
      if (storedAi) {
        const aiCorrected =
          storedAi.categoryId !== category.id ||
          storedAi.urgency !== input.urgency ||
          (storedAi.departmentId ?? null) !== departmentId;

        aiFields = {
          aiStatus: storedAi.status,
          aiCategoryId: storedAi.categoryId,
          aiUrgency: storedAi.urgency,
          aiConfidence: storedAi.confidence,
          aiReason: storedAi.reason,
          aiSummary: storedAi.summary,
          aiRaw: storedAi.raw as Prisma.InputJsonValue,
          aiCorrected,
        };
      }
    } else if (input.manualMode) {
      if (files.length === 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Minimal 1 foto laporan wajib diunggah', [
          { field: 'photos', message: 'Minimal 1 foto wajib diunggah' },
        ]);
      }
      photoUrls = await Promise.all(
        files.map((file) => processAndSaveImage(file.buffer, { subDir: 'reports' })),
      );
      aiFields.aiStatus = 'FAILED';
    } else {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'draftId wajib diisi (kecuali mengirim lewat mode manual saat AI gagal)',
        [{ field: 'draftId', message: 'draftId wajib diisi' }],
      );
    }

    return prisma.$transaction(async (tx) => {
      const ticketCode = await generateTicketCode(tx, now);
      const slaDueAt = await getSlaDueAtFromDb(tx, now, input.urgency);

      const report = await tx.report.create({
        data: {
          ticketCode,
          reporterId: userId,
          isAnonymous: input.isAnonymous,
          title: input.title,
          description: input.description ?? null,
          latitude: input.latitude,
          longitude: input.longitude,
          address: input.address ?? null,
          district: input.district ?? null,
          village: input.village ?? null,
          categoryId: category.id,
          urgency: input.urgency,
          departmentId,
          status: 'BARU',
          slaDueAt,
          ...aiFields,
        },
        include: {
          category: { select: { id: true, slug: true, name: true, icon: true } },
          department: { select: { id: true, code: true, name: true } },
        },
      });

      await tx.reportPhoto.createMany({
        data: photoUrls.map((url, index) => ({
          reportId: report.id,
          url,
          kind: 'REPORT',
          sortOrder: index,
        })),
      });

      await tx.statusLog.create({
        data: {
          reportId: report.id,
          fromStatus: null,
          toStatus: 'BARU',
          note: 'Laporan dikirim oleh warga.',
          actorId: userId,
        },
      });

      await tx.notification.create({
        data: {
          userId,
          reportId: report.id,
          title: 'Laporan Diterima',
          body: `Laporan ${ticketCode} berhasil dikirim dan menunggu verifikasi.`,
        },
      });

      if (input.draftId) {
        await tx.reportDraft.delete({ where: { id: input.draftId } });
      }

      const photos = await tx.reportPhoto.findMany({
        where: { reportId: report.id },
        orderBy: { sortOrder: 'asc' },
      });

      return {
        ...report,
        latitude: Number(report.latitude),
        longitude: Number(report.longitude),
        photos,
      };
    });
  }

  async getMyReports(userId: string, query: MyReportsQuery) {
    const where: Prisma.ReportWhereInput = {
      reporterId: userId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.report.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          category: { select: { id: true, slug: true, name: true, icon: true } },
          department: { select: { id: true, code: true, name: true } },
          photos: {
            where: { kind: 'REPORT' },
            orderBy: { sortOrder: 'asc' },
            take: 1,
          },
        },
      }),
      prisma.report.count({ where }),
    ]);

    return {
      items: items.map((r) => ({
        ...r,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
      },
    };
  }

  async getPublicReports(query: PublicReportsQuery) {
    const where: Prisma.ReportWhereInput = {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.urgency ? { urgency: query.urgency } : {}),
    };

    if (query.bbox) {
      const [minLng, minLat, maxLng, maxLat] = query.bbox.split(',').map(Number);
      where.latitude = { gte: minLat, lte: maxLat };
      where.longitude = { gte: minLng, lte: maxLng };
    } else if (query.near) {
      const [lat, lng] = query.near.split(',').map(Number);
      const latDelta = query.radius / 111_320;
      const lngDelta = query.radius / (111_320 * Math.max(Math.cos(((lat ?? 0) * Math.PI) / 180), 0.1));
      where.latitude = { gte: (lat ?? 0) - latDelta, lte: (lat ?? 0) + latDelta };
      where.longitude = { gte: (lng ?? 0) - lngDelta, lte: (lng ?? 0) + lngDelta };
    }

    const [sortField, sortDir] = query.sort.split(':') as [
      'createdAt' | 'supportCount',
      'asc' | 'desc',
    ];

    const [items, total] = await Promise.all([
      prisma.report.findMany({
        where,
        orderBy: { [sortField]: sortDir },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          ticketCode: true,
          title: true,
          description: true,
          latitude: true,
          longitude: true,
          address: true,
          district: true,
          village: true,
          urgency: true,
          status: true,
          isAnonymous: true,
          supportCount: true,
          createdAt: true,
          category: { select: { id: true, slug: true, name: true, icon: true } },
          department: { select: { id: true, code: true, name: true } },
          reporter: { select: { id: true, name: true, avatarUrl: true } },
          photos: {
            where: { kind: 'REPORT' },
            orderBy: { sortOrder: 'asc' },
            take: 1,
          },
        },
      }),
      prisma.report.count({ where }),
    ]);

    let filtered = items.map((r) => ({
      id: r.id,
      ticketCode: r.ticketCode,
      title: r.title,
      description: r.description,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      address: r.address,
      district: r.district,
      village: r.village,
      urgency: r.urgency,
      status: r.status,
      isAnonymous: r.isAnonymous,
      supportCount: r.supportCount,
      createdAt: r.createdAt,
      category: r.category,
      department: r.department,
      reporter: sanitizeReporter(r.isAnonymous, r.reporter),
      photos: r.photos,
    }));

    if (query.near) {
      const [nearLat, nearLng] = query.near.split(',').map(Number);
      filtered = filtered.filter(
        (r) => haversineMeters(nearLat ?? 0, nearLng ?? 0, r.latitude, r.longitude) <= query.radius,
      );
    }

    return {
      items: filtered,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
      },
    };
  }

  async getReportById(id: string, viewer?: AuthUser) {
    const report = await prisma.report.findUnique({
      where: id.startsWith('LW-') ? { ticketCode: id } : { id },
      include: {
        category: { select: { id: true, slug: true, name: true, icon: true } },
        department: { select: { id: true, code: true, name: true } },
        assignee: { select: { id: true, name: true } },
        reporter: { select: { id: true, name: true, avatarUrl: true } },
        photos: { orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] },
        statusLogs: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: { select: { id: true, name: true, role: true } },
          },
        },
      },
    });

    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }

    let hasSupported = false;
    if (viewer) {
      const existingSupport = await prisma.support.findUnique({
        where: { reportId_userId: { reportId: id, userId: viewer.id } },
      });
      hasSupported = Boolean(existingSupport);
    }

    return {
      id: report.id,
      ticketCode: report.ticketCode,
      title: report.title,
      description: report.description,
      latitude: Number(report.latitude),
      longitude: Number(report.longitude),
      address: report.address,
      district: report.district,
      village: report.village,
      urgency: report.urgency,
      status: report.status,
      rejectReason: report.rejectReason,
      slaDueAt: report.slaDueAt,
      resolvedAt: report.resolvedAt,
      isAnonymous: report.isAnonymous,
      supportCount: report.supportCount,
      hasSupported,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      category: report.category,
      department: report.department,
      assignee: report.assignee ? { id: report.assignee.id, name: report.assignee.name } : null,
      reporter: sanitizeReporter(report.isAnonymous, report.reporter, viewer),
      photos: report.photos,
      statusLogs: report.statusLogs.map((log) => ({
        id: log.id,
        fromStatus: log.fromStatus,
        toStatus: log.toStatus,
        note: log.note,
        createdAt: log.createdAt,
        actor:
          report.isAnonymous && log.actor?.id === report.reporterId
            ? { name: 'Warga Anonim', role: 'CITIZEN' }
            : log.actor,
      })),
    };
  }

  async supportReport(reportId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id: reportId },
        select: { id: true, supportCount: true },
      });
      if (!report) {
        throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
      }

      const existing = await tx.support.findUnique({
        where: { reportId_userId: { reportId, userId } },
      });

      if (existing) {
        return { supportCount: report.supportCount, hasSupported: true };
      }

      await tx.support.create({
        data: { reportId, userId },
      });

      const updated = await tx.report.update({
        where: { id: reportId },
        data: { supportCount: { increment: 1 } },
        select: { supportCount: true },
      });

      return { supportCount: updated.supportCount, hasSupported: true };
    });
  }

  async unsupportReport(reportId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id: reportId },
        select: { id: true, supportCount: true },
      });
      if (!report) {
        throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
      }

      const existing = await tx.support.findUnique({
        where: { reportId_userId: { reportId, userId } },
      });

      if (!existing) {
        return { supportCount: report.supportCount, hasSupported: false };
      }

      await tx.support.delete({
        where: { reportId_userId: { reportId, userId } },
      });

      const updated = await tx.report.update({
        where: { id: reportId },
        data: { supportCount: Math.max(0, report.supportCount - 1) },
        select: { supportCount: true },
      });

      return { supportCount: updated.supportCount, hasSupported: false };
    });
  }

  async getComments(reportId: string) {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true, reporterId: true, isAnonymous: true },
    });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }

    const comments = await prisma.comment.findMany({
      where: { reportId, isInternal: false },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });

    return comments.map((c) => {
      const hideAuthor = report.isAnonymous && c.userId === report.reporterId;
      return {
        id: c.id,
        body: c.body,
        createdAt: c.createdAt,
        user: hideAuthor
          ? { name: 'Warga Anonim', avatarUrl: null, role: 'CITIZEN' }
          : { name: c.user.name, avatarUrl: c.user.avatarUrl, role: c.user.role },
      };
    });
  }

  async addComment(reportId: string, userId: string, body: string) {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true, reporterId: true, isAnonymous: true },
    });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }

    const comment = await prisma.comment.create({
      data: {
        reportId,
        userId,
        body,
        isInternal: false,
      },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });

    const hideAuthor = report.isAnonymous && comment.userId === report.reporterId;
    return {
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      user: hideAuthor
        ? { name: 'Warga Anonim', avatarUrl: null, role: 'CITIZEN' }
        : { name: comment.user.name, avatarUrl: comment.user.avatarUrl, role: comment.user.role },
    };
  }
}

export const reportsService = new ReportsService();
