import { z } from 'zod';

export const CATEGORY_SLUGS = [
  'jalan-rusak',
  'sampah',
  'banjir',
  'drainase',
  'pju-mati',
  'pohon',
  'fasum',
  'lainnya',
] as const;

export const TriageSchema = z.object({
  isProblem: z.boolean(),
  category: z.enum(CATEGORY_SLUGS),
  urgency: z.enum(['RENDAH', 'SEDANG', 'TINGGI', 'KRITIS']),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(5).max(400),
  title: z.string().min(3).max(80),
  summary: z.string().min(3).max(300),
});

export type Triage = z.infer<typeof TriageSchema>;

const PRECISION_MEASUREMENT_REGEX = /\b\d+(?:[.,]\d+)?\s?(?:cm|m2|m²|meter|mm)(?!\w)/gi;

/**
 * Membersihkan pola ukuran presisi (cm, meter, m2, mm) dari keluaran AI
 * sesuai docs/05-GEMINI-TRIAGE.md bagian 6 #6 dan aturan wajib #7.
 */
export function sanitizePrecisionMeasurements(text: string, fallback: string): string {
  if (!PRECISION_MEASUREMENT_REGEX.test(text)) {
    return text;
  }
  PRECISION_MEASUREMENT_REGEX.lastIndex = 0;
  const cleaned = text
    .replace(PRECISION_MEASUREMENT_REGEX, 'ukuran signifikan')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned.length >= 3 ? cleaned : fallback;
}

export function sanitizeTriageOutput(triage: Triage): Triage {
  return {
    ...triage,
    reason: sanitizePrecisionMeasurements(
      triage.reason,
      'Terlihat masalah fasilitas publik yang perlu ditindaklanjuti.',
    ),
    title: sanitizePrecisionMeasurements(triage.title, 'Laporan masalah fasilitas publik').slice(
      0,
      80,
    ),
    summary: sanitizePrecisionMeasurements(
      triage.summary,
      'Ditemukan masalah pada fasilitas atau lingkungan publik.',
    ),
  };
}
