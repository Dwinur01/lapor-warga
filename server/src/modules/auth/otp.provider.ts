import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/response.js';

export interface OtpProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

/**
 * Implementasi OTP untuk pengembangan lokal: mencetak kode OTP ke log server.
 */
export class ConsoleOtpProvider implements OtpProvider {
  async sendOtp(phone: string, code: string): Promise<void> {
    logger.info({ phone, code }, 'Kode OTP LaporWarga (mode console)');
  }
}

/**
 * Stub penyedia OTP via WhatsApp API untuk lingkungan produksi.
 */
export class WhatsAppOtpProvider implements OtpProvider {
  async sendOtp(phone: string, _code: string): Promise<void> {
    if (!env.OTP_API_KEY) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Konfigurasi OTP_API_KEY belum tersedia');
    }
    // Integrasi HTTP ke gateway WhatsApp dapat ditambahkan di sini saat produksi
    logger.info({ phone }, 'Mengirim OTP via WhatsApp gateway');
  }
}

export function createOtpProvider(): OtpProvider {
  if (env.OTP_PROVIDER === 'whatsapp') {
    return new WhatsAppOtpProvider();
  }
  return new ConsoleOtpProvider();
}
