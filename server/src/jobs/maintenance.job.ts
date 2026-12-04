import fs from 'node:fs/promises';
import path from 'node:path';
import cron from 'node-cron';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

function resolveUploadFilePath(uploadUrl: string): string | null {
  if (!uploadUrl.startsWith('/uploads/')) return null;
  const uploadRoot = path.resolve(env.UPLOAD_DIR);
  const relative = uploadUrl.slice('/uploads/'.length);
  const resolved = path.resolve(uploadRoot, relative);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * Menghapus ReportDraft yang sudah melewati batas kedaluwarsa (expiresAt)
 * beserta file foto yatim di disk yang tidak dipakai oleh laporan mana pun.
 */
export async function cleanupExpiredDrafts(now: Date = new Date()): Promise<number> {
  const expiredDrafts = await prisma.reportDraft.findMany({
    where: {
      expiresAt: { lt: now },
    },
    select: {
      id: true,
      photoUrls: true,
    },
  });

  if (expiredDrafts.length === 0) {
    return 0;
  }

  const candidateUrls = new Set<string>();
  for (const draft of expiredDrafts) {
    if (Array.isArray(draft.photoUrls)) {
      for (const item of draft.photoUrls) {
        if (typeof item === 'string') {
          candidateUrls.add(item);
        }
      }
    }
  }

  let deletedFiles = 0;
  if (candidateUrls.size > 0) {
    const referenced = await prisma.reportPhoto.findMany({
      where: { url: { in: [...candidateUrls] } },
      select: { url: true },
    });
    const referencedSet = new Set(referenced.map((r) => r.url));

    for (const url of candidateUrls) {
      if (referencedSet.has(url)) continue;
      const diskPath = resolveUploadFilePath(url);
      if (!diskPath) continue;
      try {
        await fs.unlink(diskPath);
        deletedFiles++;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          logger.warn({ err, diskPath }, 'Gagal menghapus file foto draf kedaluwarsa');
        }
      }
    }
  }

  const result = await prisma.reportDraft.deleteMany({
    where: {
      id: { in: expiredDrafts.map((d) => d.id) },
    },
  });

  if (result.count > 0) {
    logger.info(
      { deletedCount: result.count, deletedFiles },
      'Membersihkan ReportDraft kedaluwarsa dan file foto yatim',
    );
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
