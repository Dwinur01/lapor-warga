import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { detectImageMimeType } from '../src/utils/image.js';

describe('Image Utility', () => {
  it('mendeteksi magic bytes JPEG, PNG, dan WEBP dengan benar', async () => {
    const pngBuffer = await sharp({
      create: { width: 10, height: 10, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .png()
      .toBuffer();

    const jpegBuffer = await sharp(pngBuffer).jpeg().toBuffer();
    const webpBuffer = await sharp(pngBuffer).webp().toBuffer();

    expect(detectImageMimeType(pngBuffer)).toBe('image/png');
    expect(detectImageMimeType(jpegBuffer)).toBe('image/jpeg');
    expect(detectImageMimeType(webpBuffer)).toBe('image/webp');
  });

  it('menolak file non-gambar berdasarkan magic bytes', () => {
    const fakePng = Buffer.from('MZ\x90\x00This is an exe disguised as png');
    expect(detectImageMimeType(fakePng)).toBeNull();
    expect(detectImageMimeType(Buffer.from('short'))).toBeNull();
  });
});
