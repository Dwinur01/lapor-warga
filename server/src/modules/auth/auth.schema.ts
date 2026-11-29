import { z } from 'zod';

/**
 * Normalisasi nomor HP Indonesia ke format +628...
 */
export function normalizeIndonesianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (cleaned.startsWith('08')) {
    return `+62${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith('628')) {
    return `+${cleaned}`;
  }
  return cleaned;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizeIndonesianPhone)
  .refine((val) => /^\+628[1-9][0-9]{7,11}$/.test(val), {
    message: 'Nomor HP harus format Indonesia yang valid (+628...)',
  });

export const otpRequestSchema = z.object({
  phone: phoneSchema,
});

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Kode OTP harus terdiri dari 6 digit angka'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(120, 'Nama maksimal 120 karakter')
    .optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
});

export const updateMeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(120, 'Nama maksimal 120 karakter')
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .url('URL avatar tidak valid')
    .max(300, 'URL avatar maksimal 300 karakter')
    .nullable()
    .optional(),
});

export type OtpRequestInput = z.infer<typeof otpRequestSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
