import { logger } from '../config/logger.js';

/**
 * Mencatat jejak audit aksi admin/petugas (NFR-SEC-07) ke log terstruktur.
 */
export function logAdminAudit(
  actorId: string,
  action: string,
  targetId: string,
  details?: Record<string, unknown>,
): void {
  logger.info(
    {
      audit: true,
      actorId,
      action,
      targetId,
      details,
      timestamp: new Date().toISOString(),
    },
    `Admin audit: ${action}`,
  );
}
