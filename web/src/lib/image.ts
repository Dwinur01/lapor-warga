export const MAX_IMAGE_RAW_BYTES = 20 * 1024 * 1024; // 20 MB sebelum kompres
export const MAX_IMAGE_OUTPUT_BYTES = 8 * 1024 * 1024; // 8 MB setelah kompres
export const MAX_IMAGE_DIMENSION = 1600;
export const JPEG_QUALITY = 0.8;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export function calculateScaledDimensions(
  width: number,
  height: number,
  maxSide = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxSide, height: maxSide };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width, height };
  }
  const ratio = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function validateImageFile(file: File): string | null {
  if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return `Format "${file.name}" tidak didukung. Gunakan foto JPG, PNG, atau WebP.`;
  }
  if (file.size === 0) {
    return `File "${file.name}" kosong atau rusak.`;
  }
  if (file.size > MAX_IMAGE_RAW_BYTES) {
    return `Ukuran "${file.name}" melebihi 20 MB. Pilih foto yang lebih kecil.`;
  }
  return null;
}

async function decodeImageWithOrientation(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback ke HTMLImageElement bila browser tidak mendukung opsi imageOrientation/HEIC
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Foto tidak dapat dibaca'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Mengompres foto di sisi klien sebelum diunggah (maks sisi terpanjang 1600 px, JPEG q=0.8)
 * sambil mempertahankan orientasi EXIF.
 */
export async function compressReportImage(file: File): Promise<File> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  let decoded: Awaited<ReturnType<typeof decodeImageWithOrientation>>;
  try {
    decoded = await decodeImageWithOrientation(file);
  } catch {
    throw new Error(`Foto "${file.name}" tidak dapat dibaca. Coba pilih foto lain.`);
  }

  try {
    const { width, height } = calculateScaledDimensions(decoded.width, decoded.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Peramban tidak mendukung pemrosesan gambar.');
    }

    ctx.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );

    if (!blob) {
      throw new Error(`Gagal mengompres foto "${file.name}".`);
    }
    if (blob.size > MAX_IMAGE_OUTPUT_BYTES) {
      throw new Error(`Foto "${file.name}" masih terlalu besar setelah dikompres (maks 8 MB).`);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'laporan';
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}
