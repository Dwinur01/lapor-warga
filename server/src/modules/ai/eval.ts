import fs from 'node:fs/promises';
import path from 'node:path';
import { compressImageForAi } from '../../utils/image.js';
import { triagePhotos } from './gemini.service.js';

interface GroundTruthRow {
  imagePath: string;
  expectedCategory: string;
  expectedUrgency: 'RENDAH' | 'SEDANG' | 'TINGGI' | 'KRITIS';
  description?: string;
}

const URGENCY_LEVEL: Record<string, number> = {
  RENDAH: 0,
  SEDANG: 1,
  TINGGI: 2,
  KRITIS: 3,
};

function parseCsv(content: string): GroundTruthRow[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length <= 1) {
    return [];
  }

  return lines.slice(1).map((line) => {
    const [imagePath = '', expectedCategory = '', expectedUrgency = 'SEDANG', description] =
      line.split(',').map((s) => s.trim());
    return {
      imagePath,
      expectedCategory,
      expectedUrgency: expectedUrgency as GroundTruthRow['expectedUrgency'],
      description,
    };
  });
}

async function main() {
  const csvPath = path.resolve(process.cwd(), 'eval/ground-truth.csv');
  let rawCsv: string;
  try {
    rawCsv = await fs.readFile(csvPath, 'utf-8');
  } catch {
    console.error(`File ${csvPath} tidak ditemukan. Buat eval/ground-truth.csv terlebih dahulu.`);
    process.exit(1);
  }

  const rows = parseCsv(rawCsv);
  if (rows.length === 0) {
    console.log('eval/ground-truth.csv kosong. Tambahkan data uji untuk mengevaluasi akurasi AI.');
    return;
  }

  let categoryMatches = 0;
  let urgencyWithinOne = 0;
  let confidenceSum = 0;
  let overconfidentErrors = 0;
  let totalDurationMs = 0;
  let evaluated = 0;

  for (const row of rows) {
    const fullImgPath = path.resolve(process.cwd(), 'eval', row.imagePath);
    const buffer = await fs.readFile(fullImgPath);
    const compressed = await compressImageForAi(buffer);

    const started = Date.now();
    const result = await triagePhotos({
      images: [compressed],
      description: row.description,
      lat: -7.155,
      lng: 112.657,
    });
    totalDurationMs += Date.now() - started;
    evaluated++;

    const catCorrect = result.category === row.expectedCategory;
    if (catCorrect) categoryMatches++;

    const diff = Math.abs(
      (URGENCY_LEVEL[result.urgency] ?? 0) - (URGENCY_LEVEL[row.expectedUrgency] ?? 0),
    );
    if (diff <= 1) urgencyWithinOne++;

    confidenceSum += result.confidence;
    if (result.confidence > 0.8 && !catCorrect) {
      overconfidentErrors++;
    }
  }

  console.log('=== Hasil Evaluasi AI LaporWarga ===');
  console.log(`Total dievaluasi     : ${evaluated}`);
  console.log(`Akurasi kategori     : ${((categoryMatches / evaluated) * 100).toFixed(1)}%`);
  console.log(`Akurasi urgensi (±1) : ${((urgencyWithinOne / evaluated) * 100).toFixed(1)}%`);
  console.log(`Rata-rata confidence : ${(confidenceSum / evaluated).toFixed(2)}`);
  console.log(`Salah percaya diri   : ${overconfidentErrors}`);
  console.log(`Rata-rata waktu      : ${Math.round(totalDurationMs / evaluated)} ms`);
}

main().catch((err) => {
  console.error('Evaluasi AI gagal:', err);
  process.exit(1);
});
