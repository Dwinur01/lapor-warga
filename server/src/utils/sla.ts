import type { Prisma, PrismaClient, Urgency } from '@prisma/client';

export const DEFAULT_SLA_HOURS: Record<Urgency, number> = {
  KRITIS: 24,
  TINGGI: 48,
  SEDANG: 120,
  RENDAH: 336,
};

export const SLA_SETTING_KEYS: Record<Urgency, string> = {
  KRITIS: 'sla_kritis_hours',
  TINGGI: 'sla_tinggi_hours',
  SEDANG: 'sla_sedang_hours',
  RENDAH: 'sla_rendah_hours',
};

/**
 * Mengambil durasi SLA (dalam jam) dari peta Setting atau fallback ke nilai default.
 */
export function resolveSlaHours(
  urgency: Urgency,
  settingsMap?: Record<string, string>,
): number {
  const key = SLA_SETTING_KEYS[urgency];
  const rawValue = settingsMap?.[key];
  if (rawValue !== undefined) {
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return DEFAULT_SLA_HOURS[urgency];
}

/**
 * Menghitung tanggal batas SLA (slaDueAt = createdAt + jam SLA).
 */
export function calculateSlaDueAt(
  createdAt: Date,
  urgency: Urgency,
  settingsMap?: Record<string, string>,
): Date {
  const hours = resolveSlaHours(urgency, settingsMap);
  return new Date(createdAt.getTime() + hours * 60 * 60 * 1000);
}

/**
 * Membaca pengaturan SLA dari database dan menghitung slaDueAt.
 */
export async function getSlaDueAtFromDb(
  db: Prisma.TransactionClient | PrismaClient,
  createdAt: Date,
  urgency: Urgency,
): Promise<Date> {
  const key = SLA_SETTING_KEYS[urgency];
  const setting = await db.setting.findUnique({
    where: { key },
    select: { value: true },
  });

  const settingsMap = setting ? { [key]: setting.value } : undefined;
  return calculateSlaDueAt(createdAt, urgency, settingsMap);
}
