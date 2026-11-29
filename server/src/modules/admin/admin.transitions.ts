import type { ReportStatus } from '@prisma/client';
import { AppError } from '../../utils/response.js';

const ALLOWED_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  BARU: ['DIVERIFIKASI', 'DITOLAK'],
  DIVERIFIKASI: ['DIPROSES', 'DITOLAK'],
  DIPROSES: ['SELESAI', 'DIVERIFIKASI'],
  SELESAI: ['DIPROSES'],
  DITOLAK: [],
};

export function assertValidStatusTransition(
  fromStatus: ReportStatus,
  toStatus: ReportStatus,
): void {
  if (fromStatus === toStatus) {
    return;
  }
  const allowed = ALLOWED_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new AppError(
      409,
      'CONFLICT',
      `Transisi status dari ${fromStatus} ke ${toStatus} tidak diizinkan`,
    );
  }
}
