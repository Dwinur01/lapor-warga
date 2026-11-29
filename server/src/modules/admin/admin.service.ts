import type { Prisma, ReportStatus, Urgency } from '@prisma/client';
import bcrypt from 'bcrypt';
import { prisma } from '../../config/db.js';
import type { AuthUser } from '../../middlewares/auth.js';
import { resolveDepartmentScope } from '../../middlewares/rbac.js';
import { processAndSaveImage } from '../../utils/image.js';
import { logAdminAudit } from '../../utils/audit.js';
import { AppError } from '../../utils/response.js';
import { getSlaDueAtFromDb } from '../../utils/sla.js';
import type {
  AdminCommentInput,
  AdminReportsQuery,
  AiCorrectionInput,
  AssignReportInput,
  BulkReportsInput,
  UpdateReportStatusInput,
} from './admin.schema.js';
import { assertValidStatusTransition } from './admin.transitions.js';

function rangeToStartDate(range: '7d' | '30d' | '90d'): Date {
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export class AdminService {
  private buildReportWhere(
    viewer: AuthUser,
    query: Partial<AdminReportsQuery>,
  ): Prisma.ReportWhereInput {
    const scopedDeptId = resolveDepartmentScope(viewer, query.departmentId);

    const where: Prisma.ReportWhereInput = {
      ...(scopedDeptId !== undefined ? { departmentId: scopedDeptId } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.urgency ? { urgency: query.urgency } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.district ? { district: query.district } : {}),
    };

    if (query.q) {
      where.OR = [
        { title: { contains: query.q } },
        { ticketCode: { contains: query.q } },
        { address: { contains: query.q } },
      ];
    }

    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    return where;
  }

  async getDashboard(viewer: AuthUser, range: '7d' | '30d' | '90d') {
    const deptScope = resolveDepartmentScope(viewer);
    const startDate = rangeToStartDate(range);
    const baseWhere: Prisma.ReportWhereInput = {
      ...(deptScope !== undefined ? { departmentId: deptScope } : {}),
      createdAt: { gte: startDate },
    };

    const [
      total,
      baru,
      diproses,
      selesai,
      urgentReports,
      recentReports,
      allInRange,
      departments,
      categories,
    ] = await Promise.all([
      prisma.report.count({ where: baseWhere }),
      prisma.report.count({ where: { ...baseWhere, status: 'BARU' } }),
      prisma.report.count({ where: { ...baseWhere, status: 'DIPROSES' } }),
      prisma.report.count({ where: { ...baseWhere, status: 'SELESAI' } }),
      prisma.report.findMany({
        where: {
          ...(deptScope !== undefined ? { departmentId: deptScope } : {}),
          urgency: { in: ['KRITIS', 'TINGGI'] },
          status: { in: ['BARU', 'DIVERIFIKASI', 'DIPROSES'] },
        },
        orderBy: [{ urgency: 'desc' }, { createdAt: 'asc' }],
        take: 5,
        include: {
          category: { select: { id: true, name: true } },
          department: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.report.findMany({
        where: deptScope !== undefined ? { departmentId: deptScope } : {},
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          category: { select: { id: true, name: true } },
          department: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.report.findMany({
        where: baseWhere,
        select: {
          id: true,
          title: true,
          latitude: true,
          longitude: true,
          urgency: true,
          categoryId: true,
          departmentId: true,
          status: true,
          createdAt: true,
          resolvedAt: true,
        },
      }),
      prisma.department.findMany({ where: { isActive: true } }),
      prisma.category.findMany({ where: { isActive: true } }),
    ]);

    // Daily trend
    const trendMap = new Map<string, number>();
    for (const r of allInRange) {
      const day = r.createdAt.toISOString().slice(0, 10);
      trendMap.set(day, (trendMap.get(day) ?? 0) + 1);
    }
    const trend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    // By category
    const catCount = new Map<number, number>();
    for (const r of allInRange) {
      catCount.set(r.categoryId, (catCount.get(r.categoryId) ?? 0) + 1);
    }
    const byCategory = categories.map((c) => ({
      name: c.name,
      count: catCount.get(c.id) ?? 0,
    }));

    // Average resolution hours by department
    const deptStats = new Map<number, { sumHours: number; count: number }>();
    for (const r of allInRange) {
      if (r.departmentId && r.resolvedAt) {
        const hours = (r.resolvedAt.getTime() - r.createdAt.getTime()) / 3_600_000;
        const curr = deptStats.get(r.departmentId) ?? { sumHours: 0, count: 0 };
        curr.sumHours += Math.max(0, hours);
        curr.count += 1;
        deptStats.set(r.departmentId, curr);
      }
    }
    const avgTimeByDepartment = departments.map((d) => {
      const s = deptStats.get(d.id);
      return {
        code: d.code,
        name: d.name,
        avgHours: s && s.count > 0 ? Number((s.sumHours / s.count).toFixed(1)) : 0,
      };
    });

    return {
      cards: { total, baru, diproses, selesai },
      trend,
      byCategory,
      urgentReports: urgentReports.map((r) => ({
        ...r,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
      })),
      recentReports: recentReports.map((r) => ({
        ...r,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
      })),
      avgTimeByDepartment,
      mapPoints: allInRange.map((r) => ({
        id: r.id,
        title: r.title,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
        urgency: r.urgency,
        status: r.status,
      })),
    };
  }

  async listReports(viewer: AuthUser, query: AdminReportsQuery) {
    const where = this.buildReportWhere(viewer, query);
    const [sortField, sortDir] = query.sort.split(':') as [
      'createdAt' | 'slaDueAt' | 'urgency',
      'asc' | 'desc',
    ];

    const [items, total] = await Promise.all([
      prisma.report.findMany({
        where,
        orderBy: { [sortField]: sortDir },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          category: { select: { id: true, slug: true, name: true, icon: true } },
          department: { select: { id: true, code: true, name: true } },
          assignee: { select: { id: true, name: true } },
          photos: { where: { kind: 'REPORT' }, take: 1 },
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

  async getReportDetail(viewer: AuthUser, reportId: string) {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: {
        category: true,
        aiCategory: true,
        department: true,
        assignee: { select: { id: true, name: true, email: true } },
        reporter: { select: { id: true, name: true, phone: true } },
        photos: { orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] },
        statusLogs: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: { id: true, name: true, role: true } } },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: { user: { select: { id: true, name: true, role: true } } },
        },
      },
    });

    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }

    resolveDepartmentScope(viewer, report.departmentId);

    return {
      ...report,
      latitude: Number(report.latitude),
      longitude: Number(report.longitude),
    };
  }

  async correctAi(viewer: AuthUser, reportId: string, input: AiCorrectionInput) {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }
    resolveDepartmentScope(viewer, report.departmentId);

    const nextUrgency: Urgency = input.urgency ?? report.urgency;
    const nextSlaDueAt =
      input.urgency && input.urgency !== report.urgency
        ? await getSlaDueAtFromDb(prisma, report.createdAt, nextUrgency)
        : report.slaDueAt;

    return prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.urgency !== undefined ? { urgency: input.urgency, slaDueAt: nextSlaDueAt } : {}),
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          aiCorrected: true,
        },
      });

      await tx.statusLog.create({
        data: {
          reportId,
          fromStatus: report.status,
          toStatus: report.status,
          note: 'Admin mengoreksi hasil triase AI.',
          actorId: viewer.id,
        },
      });

      return {
        ...updated,
        latitude: Number(updated.latitude),
        longitude: Number(updated.longitude),
      };
    });
  }

  async assignReport(viewer: AuthUser, reportId: string, input: AssignReportInput) {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }
    resolveDepartmentScope(viewer, report.departmentId);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          departmentId: input.departmentId,
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
        },
      });

      await tx.statusLog.create({
        data: {
          reportId,
          fromStatus: report.status,
          toStatus: report.status,
          note: 'Laporan ditugaskan ke dinas/petugas.',
          actorId: viewer.id,
        },
      });

      return {
        ...updated,
        latitude: Number(updated.latitude),
        longitude: Number(updated.longitude),
      };
    });
  }

  async updateStatus(viewer: AuthUser, reportId: string, input: UpdateReportStatusInput) {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: { photos: { where: { kind: 'PROOF' } } },
    });

    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }

    resolveDepartmentScope(viewer, report.departmentId);
    assertValidStatusTransition(report.status, input.status);

    if (input.status === 'SELESAI' && report.photos.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Minimal 1 foto bukti penyelesaian wajib diunggah sebelum menyelesaikan laporan',
      );
    }

    if (input.status === 'DITOLAK' && !input.rejectReason?.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan penolakan wajib diisi');
    }

    const now = new Date();
    return prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          status: input.status,
          ...(input.status === 'SELESAI' ? { resolvedAt: now } : {}),
          ...(input.status === 'DITOLAK' ? { rejectReason: input.rejectReason!.trim() } : {}),
        },
      });

      await tx.statusLog.create({
        data: {
          reportId,
          fromStatus: report.status,
          toStatus: input.status,
          note: input.note ?? input.rejectReason ?? `Status diubah menjadi ${input.status}`,
          actorId: viewer.id,
        },
      });

      await tx.notification.create({
        data: {
          userId: report.reporterId,
          reportId,
          title: `Status Laporan ${report.ticketCode}`,
          body: `Laporan Anda kini berstatus ${input.status}.`,
        },
      });

      return {
        ...updated,
        latitude: Number(updated.latitude),
        longitude: Number(updated.longitude),
      };
    });
  }

  async uploadProof(viewer: AuthUser, reportId: string, files: Express.Multer.File[]) {
    if (files.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Minimal 1 foto bukti wajib diunggah');
    }

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }
    resolveDepartmentScope(viewer, report.departmentId);

    const urls = await Promise.all(
      files.map((f) => processAndSaveImage(f.buffer, { subDir: 'proofs' })),
    );

    await prisma.reportPhoto.createMany({
      data: urls.map((url, idx) => ({
        reportId,
        url,
        kind: 'PROOF',
        sortOrder: idx,
      })),
    });

    return prisma.reportPhoto.findMany({
      where: { reportId, kind: 'PROOF' },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async addComment(viewer: AuthUser, reportId: string, input: AdminCommentInput) {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Laporan tidak ditemukan');
    }
    resolveDepartmentScope(viewer, report.departmentId);

    return prisma.comment.create({
      data: {
        reportId,
        userId: viewer.id,
        body: input.body,
        isInternal: input.isInternal,
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });
  }

  async bulkAction(viewer: AuthUser, input: BulkReportsInput) {
    const scopedDept = resolveDepartmentScope(viewer);
    const where: Prisma.ReportWhereInput = {
      id: { in: input.ids },
      ...(scopedDept !== undefined ? { departmentId: scopedDept } : {}),
    };

    if (input.action === 'department') {
      const result = await prisma.report.updateMany({
        where,
        data: { departmentId: Number(input.value) },
      });
      return { updatedCount: result.count };
    }

    if (input.action === 'assign') {
      const result = await prisma.report.updateMany({
        where,
        data: { assigneeId: String(input.value) },
      });
      return { updatedCount: result.count };
    }

    const status = String(input.value) as ReportStatus;
    const result = await prisma.report.updateMany({
      where,
      data: { status },
    });
    return { updatedCount: result.count };
  }

  async getMapPoints(viewer: AuthUser, query: Partial<AdminReportsQuery>) {
    const where = this.buildReportWhere(viewer, query);
    const rows = await prisma.report.findMany({
      where,
      take: 300,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        latitude: true,
        longitude: true,
        urgency: true,
        status: true,
        category: { select: { name: true } },
      },
    });

    return rows.map((r) => ({
      ...r,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
    }));
  }

  async getAnalytics(viewer: AuthUser) {
    const scopedDept = resolveDepartmentScope(viewer);
    const where: Prisma.ReportWhereInput =
      scopedDept !== undefined ? { departmentId: scopedDept } : {};

    const [reports, departments] = await Promise.all([
      prisma.report.findMany({
        where,
        select: {
          status: true,
          urgency: true,
          district: true,
          departmentId: true,
          aiStatus: true,
          aiCorrected: true,
          createdAt: true,
          resolvedAt: true,
          slaDueAt: true,
        },
      }),
      prisma.department.findMany({ where: { isActive: true } }),
    ]);

    const total = reports.length;
    const completed = reports.filter((r) => r.status === 'SELESAI');
    const completionRate = total > 0 ? Number(((completed.length / total) * 100).toFixed(1)) : 0;

    const avgResolutionHours =
      completed.length > 0
        ? Number(
            (
              completed.reduce(
                (acc, r) =>
                  acc +
                  Math.max(
                    0,
                    ((r.resolvedAt ?? r.createdAt).getTime() - r.createdAt.getTime()) / 3_600_000,
                  ),
                0,
              ) / completed.length
            ).toFixed(1),
          )
        : 0;

    const aiEvaluated = reports.filter(
      (r) => r.aiStatus === 'SUCCESS' || r.aiStatus === 'LOW_CONFIDENCE',
    );
    const aiAccurate = aiEvaluated.filter((r) => !r.aiCorrected);
    const aiAccuracy =
      aiEvaluated.length > 0
        ? Number(((aiAccurate.length / aiEvaluated.length) * 100).toFixed(1))
        : 0;

    const districtMap = new Map<string, number>();
    for (const r of reports) {
      const d = r.district ?? 'Lainnya';
      districtMap.set(d, (districtMap.get(d) ?? 0) + 1);
    }
    const byDistrict = Array.from(districtMap.entries()).map(([district, count]) => ({
      district,
      count,
    }));

    const departmentPerformance = departments.map((dept) => {
      const deptReports = reports.filter((r) => r.departmentId === dept.id);
      const deptDone = deptReports.filter((r) => r.status === 'SELESAI');
      const onTime = deptDone.filter(
        (r) => r.slaDueAt && r.resolvedAt && r.resolvedAt.getTime() <= r.slaDueAt.getTime(),
      );
      return {
        id: dept.id,
        code: dept.code,
        name: dept.name,
        total: deptReports.length,
        completed: deptDone.length,
        slaRate:
          deptDone.length > 0 ? Number(((onTime.length / deptDone.length) * 100).toFixed(1)) : 0,
      };
    });

    return {
      kpi: { total, completedCount: completed.length, completionRate, avgResolutionHours, aiAccuracy },
      byDistrict,
      departmentPerformance,
    };
  }

  async exportReportsCsv(viewer: AuthUser, query: Partial<AdminReportsQuery>): Promise<string> {
    const where = this.buildReportWhere(viewer, query);
    const rows = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 5000,
      include: {
        category: { select: { name: true } },
        department: { select: { name: true } },
      },
    });

    logAdminAudit(viewer.id, 'EXPORT_REPORTS_CSV', 'reports', { count: rows.length });

    const escapeCsv = (val: string | number | null | undefined): string => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = [
      'Tiket',
      'Judul',
      'Kategori',
      'Urgensi',
      'Status',
      'Dinas',
      'Kecamatan',
      'Tanggal Dibuat',
      'Batas SLA',
    ].join(',');

    const lines = rows.map((r) =>
      [
        escapeCsv(r.ticketCode),
        escapeCsv(r.title),
        escapeCsv(r.category.name),
        escapeCsv(r.urgency),
        escapeCsv(r.status),
        escapeCsv(r.department?.name ?? '-'),
        escapeCsv(r.district ?? '-'),
        escapeCsv(r.createdAt.toISOString()),
        escapeCsv(r.slaDueAt?.toISOString() ?? '-'),
      ].join(','),
    );

    return `\uFEFF${[header, ...lines].join('\r\n')}`;
  }

  // --- CRUD Master & Users ---
  async listOfficers(viewer: AuthUser) {
    const scopedDept = resolveDepartmentScope(viewer);
    return prisma.user.findMany({
      where: {
        role: { in: ['OFFICER', 'ADMIN'] },
        ...(scopedDept !== undefined ? { departmentId: scopedDept } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        isActive: true,
        department: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async createOfficer(
    viewer: AuthUser,
    input: { name: string; email: string; password: string; role: 'OFFICER' | 'ADMIN'; departmentId: number },
  ) {
    resolveDepartmentScope(viewer, input.departmentId);
    const passwordHash = await bcrypt.hash(input.password, 12);
    return prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        departmentId: input.departmentId,
        consentAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        isActive: true,
      },
    });
  }

  async updateOfficer(
    viewer: AuthUser,
    id: string,
    input: { name?: string; role?: 'OFFICER' | 'ADMIN'; departmentId?: number; isActive?: boolean },
  ) {
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Petugas tidak ditemukan');
    resolveDepartmentScope(viewer, target.departmentId);

    return prisma.user.update({
      where: { id },
      data: input,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        isActive: true,
      },
    });
  }

  async listDepartments() {
    return prisma.department.findMany({ orderBy: { id: 'asc' } });
  }

  async createDepartment(input: { code: string; name: string; description?: string }) {
    return prisma.department.create({ data: input });
  }

  async updateDepartment(id: number, input: { name?: string; description?: string; isActive?: boolean }) {
    return prisma.department.update({ where: { id }, data: input });
  }

  async listCategories() {
    return prisma.category.findMany({
      orderBy: { id: 'asc' },
      include: { department: { select: { id: true, code: true, name: true } } },
    });
  }

  async createCategory(input: { slug: string; name: string; icon?: string; departmentId?: number | null }) {
    return prisma.category.create({ data: input });
  }

  async updateCategory(
    id: number,
    input: { name?: string; icon?: string; departmentId?: number | null; isActive?: boolean },
  ) {
    return prisma.category.update({ where: { id }, data: input });
  }

  async listUsers(q?: string) {
    return prisma.user.findMany({
      where: q
        ? {
            OR: [{ name: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async updateUserStatus(id: string, isActive: boolean) {
    return prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, name: true, isActive: true },
    });
  }

  async getSettings() {
    const rows = await prisma.setting.findMany();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async updateSettings(values: Record<string, string>) {
    await prisma.$transaction(
      Object.entries(values).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        }),
      ),
    );
    return this.getSettings();
  }
}

export const adminService = new AdminService();
