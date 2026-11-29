import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { AppError } from './response.js';

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Memeriksa magic bytes buffer untuk memastikan file benar-benar gambar JPG, PNG, atau WEBP.
 */
export function detectImageMimeType(buffer: Buffer): SupportedImageMime | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF".... "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

export interface ProcessImageOptions {
  maxDimension?: number;
  quality?: number;
  subDir?: string;
}

/**
 * Memvalidasi magic bytes, mengubah ukuran (maks 1600px), re-encode JPEG q80,
 * menghapus metadata EXIF, dan menyimpan dengan nama acak ke server/uploads.
 */
export async function processAndSaveImage(
  buffer: Buffer,
  options: ProcessImageOptions = {},
): Promise<string> {
  const mime = detectImageMimeType(buffer);
  if (!mime) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA',
      'Format file tidak didukung. Gunakan foto JPG, PNG, atau WEBP.',
    );
  }

  const maxDimension = options.maxDimension ?? 1600;
  const quality = options.quality ?? 80;
  const subDir = options.subDir ?? 'reports';

  const uploadRoot = path.resolve(env.UPLOAD_DIR);
  const targetDir = path.join(uploadRoot, subDir);
  await fs.mkdir(targetDir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.jpg`;
  const targetPath = path.join(targetDir, fileName);

  // Sharp secara otomatis menghapus EXIF/IPTC/XMP saat tidak memanggil .withMetadata()
  await sharp(buffer)
    .rotate()
    .resize({
      width: maxDimension,
      height: maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality, mozjpeg: true })
    .toFile(targetPath);

  return `/uploads/${subDir}/${fileName}`;
}

/**
 * Mengompres foto di memori (sisi terpanjang maks 1280px, JPEG q80, tanpa EXIF)
 * untuk dikirim ke Gemini API.
 */
export async function compressImageForAi(
  buffer: Buffer,
): Promise<{ mimeType: 'image/jpeg'; base64: string }> {
  const mime = detectImageMimeType(buffer);
  if (!mime) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA',
      'Format file tidak didukung. Gunakan foto JPG, PNG, atau WEBP.',
    );
  }

  const compressed = await sharp(buffer)
    .rotate()
    .resize({
      width: 1280,
      height: 1280,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();

  return {
    mimeType: 'image/jpeg',
    base64: compressed.toString('base64'),
  };
}
