import { ReportStatus, Role, Urgency } from '@prisma/client';
import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d']).default('30d'),
});

export const adminReportsQuerySchema = z.object({
  q: z.string().trim().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  urgency: z.nativeEnum(Urgency).optional(),
  status: z.nativeEnum(ReportStatus).optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  district: z.string().trim().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z
    .enum(['createdAt:desc', 'createdAt:asc', 'slaDueAt:asc', 'urgency:desc'])
    .default('createdAt:desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const aiCorrectionSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  urgency: z.nativeEnum(Urgency).optional(),
  departmentId: z.coerce.number().int().positive().optional(),
});

export const assignReportSchema = z.object({
  departmentId: z.coerce.number().int().positive(),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const updateReportStatusSchema = z.object({
  status: z.nativeEnum(ReportStatus),
  note: z.string().trim().max(500).optional(),
  rejectReason: z.string().trim().max(300).optional(),
});

export const adminCommentSchema = z.object({
  body: z.string().trim().min(1).max(1000),
  isInternal: z.boolean().default(false),
});

export const bulkReportsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(50),
  action: z.enum(['status', 'department', 'assign']),
  value: z.union([z.string(), z.number()]),
});

export const createOfficerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(6),
  role: z.enum([Role.OFFICER, Role.ADMIN]).default(Role.OFFICER),
  departmentId: z.coerce.number().int().positive(),
});

export const updateOfficerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum([Role.OFFICER, Role.ADMIN]).optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

export const createDepartmentSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional(),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

export const createCategorySchema = z.object({
  slug: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(100),
  icon: z.string().trim().max(50).optional(),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  icon: z.string().trim().max(50).optional(),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateSettingsSchema = z.record(z.string(), z.string().max(500));

export type AdminReportsQuery = z.infer<typeof adminReportsQuerySchema>;
export type AiCorrectionInput = z.infer<typeof aiCorrectionSchema>;
export type AssignReportInput = z.infer<typeof assignReportSchema>;
export type UpdateReportStatusInput = z.infer<typeof updateReportStatusSchema>;
export type AdminCommentInput = z.infer<typeof adminCommentSchema>;
export type BulkReportsInput = z.infer<typeof bulkReportsSchema>;
