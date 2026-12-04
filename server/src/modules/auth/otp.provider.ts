import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/response.js';

export interface OtpProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

/**
 * Menyamarkan nomor HP untuk keperluan logging agar tidak membocorkan data pribadi.
 */
export function maskPhone(phone: string): string {
  const digits = phone.trim();
  if (digits.length <= 6) return '***';
  return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}

/**
 * Implementasi OTP untuk pengembangan lokal: hanya mencetak kode OTP di mode non-production.
 */
export class ConsoleOtpProvider implements OtpProvider {
  async sendOtp(phone: string, code: string): Promise<void> {
    if (env.NODE_ENV === 'production') {
      throw new AppError(500, 'INTERNAL_ERROR', 'ConsoleOtpProvider tidak diizinkan di production');
    }
    logger.info({ phone: maskPhone(phone), code }, 'Kode OTP LaporWarga (mode console)');
  }
}

/**
 * Adapter HTTP WhatsApp Gateway (Fonnte / kompatibel OTP_API_URL + OTP_API_KEY).
 * Tidak pernah mencatat kode OTP maupun nomor HP lengkap ke log.
 */
export class WhatsAppOtpProvider implements OtpProvider {
  constructor(
    private readonly apiUrl: string = env.OTP_API_URL,
    private readonly apiKey: string = env.OTP_API_KEY ?? '',
  ) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    if (!this.apiKey.trim() || !this.apiUrl.trim()) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Konfigurasi OTP_API_URL / OTP_API_KEY belum tersedia');
    }

    const message = `Kode OTP LaporWarga kamu adalah *${code}*. Berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`;

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: phone,
        message,
        countryCode: '62',
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      logger.error(
        { status: response.status, phone: maskPhone(phone) },
        'Gagal mengirim OTP via WhatsApp gateway',
      );
      throw new AppError(502, 'INTERNAL_ERROR', 'Gagal mengirim kode OTP ke WhatsApp');
    }

    logger.info({ phone: maskPhone(phone) }, 'OTP berhasil dikirim via WhatsApp gateway');
  }
}

export function createOtpProvider(): OtpProvider {
  if (env.OTP_PROVIDER === 'whatsapp') {
    return new WhatsAppOtpProvider();
  }
  if (env.NODE_ENV === 'production') {
    throw new AppError(500, 'INTERNAL_ERROR', "OTP_PROVIDER='console' dilarang pada mode production");
  }
  return new ConsoleOtpProvider();
}
