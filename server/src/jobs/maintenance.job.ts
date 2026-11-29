import cron from 'node-cron';
import { prisma } from '../config/db.js';
import { logger } from '../config/logger.js';

/**
 * Menghapus ReportDraft yang sudah melewati batas kedaluwarsa (expiresAt).
 */
export async function cleanupExpiredDrafts(now: Date = new Date()): Promise<number> {
  const result = await prisma.reportDraft.deleteMany({
    where: {
      expiresAt: { lt: now },
    },
  });
  if (result.count > 0) {
    logger.info({ deletedCount: result.count }, 'Membersihkan ReportDraft kedaluwarsa');
  }
  return result.count;
}

/**
 * Memeriksa laporan terbuka yang melewati SLA dan mengirim notifikasi ke admin dinas terkait.
 */
export async function notifyOverdueSlaReports(now: Date = new Date()): Promise<number> {
  const overdueReports = await prisma.report.findMany({
    where: {
      status: { in: ['BARU', 'DIVERIFIKASI', 'DIPROSES'] },
      slaDueAt: { lt: now },
      departmentId: { not: null },
    },
    select: {
      id: true,
      ticketCode: true,
      departmentId: true,
    },
    take: 50,
  });

  let notificationsCreated = 0;
  const recentWindow = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  for (const report of overdueReports) {
    if (!report.departmentId) continue;

    const admins = await prisma.user.findMany({
      where: {
        role: 'ADMIN',
        departmentId: report.departmentId,
        isActive: true,
      },
      select: { id: true },
    });

    for (const admin of admins) {
      const alreadyNotified = await prisma.notification.findFirst({
        where: {
          userId: admin.id,
          reportId: report.id,
          title: { contains: 'Melewati SLA' },
          createdAt: { gte: recentWindow },
        },
        select: { id: true },
      });

      if (!alreadyNotified) {
        await prisma.notification.create({
          data: {
            userId: admin.id,
            reportId: report.id,
            title: `Melewati SLA: ${report.ticketCode}`,
            body: `Laporan ${report.ticketCode} telah melewati batas waktu penanganan (SLA).`,
          },
        });
        notificationsCreated++;
      }
    }
  }

  if (notificationsCreated > 0) {
    logger.info({ notificationsCreated }, 'Notifikasi laporan melewati SLA terkirim');
  }
  return notificationsCreated;
}

/**
 * Menjalankan job terjadwal setiap jam.
 */
export function startScheduledJobs(): void {
  cron.schedule('0 * * * *', async () => {
    try {
      await cleanupExpiredDrafts();
      await notifyOverdueSlaReports();
    } catch (err) {
      logger.error({ err }, 'Gagal menjalankan job pemeliharaan terjadwal');
    }
  });
  logger.info('Job terjadwal (pembersihan draf & pantauan SLA) aktif');
}
