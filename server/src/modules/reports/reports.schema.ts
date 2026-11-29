import { ReportStatus, Urgency } from '@prisma/client';
import { z } from 'zod';

const booleanFromForm = z.preprocess((val) => {
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true' || val === '1') return true;
    if (val.toLowerCase() === 'false' || val === '0' || val === '') return false;
  }
  return val;
}, z.boolean());

export const analyzeReportSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  description: z
    .string()
    .trim()
    .max(300, 'Deskripsi maksimal 300 karakter')
    .optional(),
});

export const createReportSchema = z.object({
  draftId: z.string().uuid().optional(),
  manualMode: booleanFromForm.optional().default(false),
  title: z
    .string()
    .trim()
    .min(5, 'Judul laporan minimal 5 karakter')
    .max(200, 'Judul laporan maksimal 200 karakter'),
  description: z
    .string()
    .trim()
    .max(300, 'Deskripsi maksimal 300 karakter')
    .optional(),
  categoryId: z.coerce.number().int().positive('Kategori wajib dipilih'),
  urgency: z.nativeEnum(Urgency),
  departmentId: z.coerce.number().int().positive().optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(300).optional(),
  district: z.string().trim().max(100).optional(),
  village: z.string().trim().max(100).optional(),
  isAnonymous: booleanFromForm.optional().default(false),
});

export const myReportsQuerySchema = z.object({
  status: z.nativeEnum(ReportStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const publicReportsQuerySchema = z.object({
  bbox: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
    .optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(ReportStatus).optional(),
  urgency: z.nativeEnum(Urgency).optional(),
  near: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
    .optional(),
  radius: z.coerce.number().positive().max(50_000).default(2000),
  sort: z.enum(['createdAt:desc', 'createdAt:asc', 'supportCount:desc']).default('createdAt:desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Komentar tidak boleh kosong')
    .max(1000, 'Komentar maksimal 1000 karakter'),
});

export type AnalyzeReportInput = z.infer<typeof analyzeReportSchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type MyReportsQuery = z.infer<typeof myReportsQuerySchema>;
export type PublicReportsQuery = z.infer<typeof publicReportsQuerySchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
