import { describe, expect, it } from 'vitest';
import { STATUS_LABELS, URGENCY_LABELS } from '../src/lib/format';

describe('Format Helpers', () => {
  it('menyediakan label status dan urgensi Bahasa Indonesia', () => {
    expect(STATUS_LABELS.BARU).toBe('Diterima');
    expect(STATUS_LABELS.SELESAI).toBe('Selesai');
    expect(URGENCY_LABELS.KRITIS).toBe('Kritis');
    expect(URGENCY_LABELS.RENDAH).toBe('Rendah');
  });
});
