import type { Prisma } from '@prisma/client';

/**
 * Memformat kode tiket laporan dengan pola LW-YYYY-NNNNNN.
 */
export function formatTicketCode(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 2000) {
    throw new Error('Tahun tiket tidak valid');
  }
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999999) {
    throw new Error('Nomor urut tiket harus antara 1 dan 999999');
  }
  return `LW-${year}-${String(sequence).padStart(6, '0')}`;
}

/**
 * Mengekstrak nomor urut dari kode tiket LW-YYYY-NNNNNN.
 */
export function parseTicketSequence(ticketCode: string): number {
  const parts = ticketCode.split('-');
  const seqPart = parts[2];
  if (parts.length !== 3 || !seqPart) {
    return 0;
  }
  const parsed = Number.parseInt(seqPart, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Membuat kode tiket unik berikutnya di dalam transaksi database.
 * Memanfaatkan indeks unik pada kolom ticketCode untuk mencegah tabrakan.
 */
export async function generateTicketCode(
  tx: Prisma.TransactionClient,
  now: Date = new Date(),
): Promise<string> {
  const year = now.getFullYear();
  const prefix = `LW-${year}-`;

  const latest = await tx.report.findFirst({
    where: {
      ticketCode: {
        startsWith: prefix,
      },
    },
    orderBy: {
      ticketCode: 'desc',
    },
    select: {
      ticketCode: true,
    },
  });

  const nextSequence = latest ? parseTicketSequence(latest.ticketCode) + 1 : 1;
  return formatTicketCode(year, nextSequence);
}
