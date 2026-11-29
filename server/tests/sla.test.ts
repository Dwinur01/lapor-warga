import { describe, expect, it } from 'vitest';
import { calculateSlaDueAt, DEFAULT_SLA_HOURS, resolveSlaHours } from '../src/utils/sla.js';

describe('SLA Utility', () => {
  const baseDate = new Date('2026-06-01T00:00:00.000Z');

  it('menggunakan jam SLA default saat Setting tidak tersedia', () => {
    expect(resolveSlaHours('KRITIS')).toBe(DEFAULT_SLA_HOURS.KRITIS);
    expect(resolveSlaHours('TINGGI')).toBe(48);
    expect(resolveSlaHours('SEDANG')).toBe(120);
    expect(resolveSlaHours('RENDAH')).toBe(336);
  });

  it('menggunakan jam SLA kustom dari Setting jika valid', () => {
    const settings = {
      sla_kritis_hours: '12',
      sla_tinggi_hours: '36',
      sla_sedang_hours: 'invalid',
    };

    expect(resolveSlaHours('KRITIS', settings)).toBe(12);
    expect(resolveSlaHours('TINGGI', settings)).toBe(36);
    expect(resolveSlaHours('SEDANG', settings)).toBe(120);
  });

  it('menghitung slaDueAt dengan tepat berdasarkan createdAt dan urgensi', () => {
    const kritisDue = calculateSlaDueAt(baseDate, 'KRITIS');
    expect(kritisDue.toISOString()).toBe('2026-06-02T00:00:00.000Z');

    const rendahDue = calculateSlaDueAt(baseDate, 'RENDAH');
    expect(rendahDue.toISOString()).toBe('2026-06-15T00:00:00.000Z');
  });
});
