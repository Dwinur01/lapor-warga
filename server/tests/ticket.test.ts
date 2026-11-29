import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { formatTicketCode, generateTicketCode, parseTicketSequence } from '../src/utils/ticket.js';

describe('Ticket Utility', () => {
  it('memformat kode tiket LW-YYYY-NNNNNN dengan padding 6 digit', () => {
    expect(formatTicketCode(2026, 1)).toBe('LW-2026-000001');
    expect(formatTicketCode(2026, 123)).toBe('LW-2026-000123');
    expect(formatTicketCode(2026, 999999)).toBe('LW-2026-999999');
  });

  it('menolak tahun atau nomor urut tidak valid', () => {
    expect(() => formatTicketCode(1999, 1)).toThrow();
    expect(() => formatTicketCode(2026, 0)).toThrow();
    expect(() => formatTicketCode(2026, 1000000)).toThrow();
  });

  it('mengekstrak nomor urut dari kode tiket', () => {
    expect(parseTicketSequence('LW-2026-000042')).toBe(42);
    expect(parseTicketSequence('invalid')).toBe(0);
  });

  it('generateTicketCode memulai dari 000001 jika belum ada laporan di tahun tersebut', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const mockTx = { report: { findFirst } } as unknown as Prisma.TransactionClient;

    const code = await generateTicketCode(mockTx, new Date('2026-05-01T10:00:00Z'));

    expect(code).toBe('LW-2026-000001');
    expect(findFirst).toHaveBeenCalledWith({
      where: { ticketCode: { startsWith: 'LW-2026-' } },
      orderBy: { ticketCode: 'desc' },
      select: { ticketCode: true },
    });
  });

  it('generateTicketCode menaikkan nomor urut dari tiket terakhir', async () => {
    const findFirst = vi.fn().mockResolvedValue({ ticketCode: 'LW-2026-000040' });
    const mockTx = { report: { findFirst } } as unknown as Prisma.TransactionClient;

    const code = await generateTicketCode(mockTx, new Date('2026-05-01T10:00:00Z'));

    expect(code).toBe('LW-2026-000041');
  });
});
