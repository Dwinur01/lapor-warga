import { prisma } from '../../config/db.js';

export class ReferenceService {
  async getCategories() {
    return prisma.category.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        departmentId: true,
      },
    });
  }

  async getDepartments() {
    return prisma.department.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
      },
    });
  }

  async getRegionStats() {
    const [incoming, inProgress, completed, total] = await Promise.all([
      prisma.report.count({
        where: { status: { in: ['BARU', 'DIVERIFIKASI'] } },
      }),
      prisma.report.count({
        where: { status: 'DIPROSES' },
      }),
      prisma.report.count({
        where: { status: 'SELESAI' },
      }),
      prisma.report.count(),
    ]);

    return {
      total,
      incoming,
      inProgress,
      completed,
    };
  }
}

export const referenceService = new ReferenceService();
