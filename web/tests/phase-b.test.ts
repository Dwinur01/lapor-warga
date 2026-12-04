import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizePhoneInput, resolveSafeReturnTo } from '../src/features/auth/LoginOtpPage';
import { apiFetch, ApiRequestError } from '../src/lib/api';
import { calculateScaledDimensions, validateImageFile } from '../src/lib/image';

describe('Fase B: Jalur emas lapor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('B1: calculateScaledDimensions mengecilkan sisi terpanjang ke maks 1600px secara proporsional', () => {
    expect(calculateScaledDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(calculateScaledDimensions(1200, 3200, 1600)).toEqual({ width: 600, height: 1600 });
    expect(calculateScaledDimensions(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });

  it('B1: validateImageFile menolak format non-gambar dan file kosong', () => {
    const pdf = new File(['abc'], 'dokumen.pdf', { type: 'application/pdf' });
    expect(validateImageFile(pdf)).toContain('Format');

    const empty = new File([], 'kosong.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(empty)).toContain('kosong');

    const ok = new File(['abc'], 'foto.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(ok)).toBeNull();
  });

  it('B2: apiFetch menangani respons HTML 413 dan 502 dengan pesan ramah tanpa SyntaxError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>413 Request Entity Too Large</html>', { status: 413 })),
    );

    await expect(apiFetch('/reports')).rejects.toMatchObject({
      name: 'ApiRequestError',
      status: 413,
      code: 'HTTP_ERROR',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>502 Bad Gateway</html>', { status: 502 })),
    );

    try {
      await apiFetch('/reports');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiRequestError);
      expect((err as ApiRequestError).message).toContain('Server sedang sibuk');
    }
  });

  it('B7: normalizePhoneInput menghapus spasi/tanda hubung dan resolveSafeReturnTo memblokir open redirect', () => {
    expect(normalizePhoneInput(' 0812 3456-7890 ')).toBe('081234567890');
    expect(normalizePhoneInput('+62 812-3456-7890')).toBe('+6281234567890');

    expect(resolveSafeReturnTo('/lapor/foto')).toBe('/lapor/foto');
    expect(resolveSafeReturnTo('https://evil.example')).toBe('/beranda');
    expect(resolveSafeReturnTo('//evil.example')).toBe('/beranda');
    expect(resolveSafeReturnTo(null)).toBe('/beranda');
  });
});
