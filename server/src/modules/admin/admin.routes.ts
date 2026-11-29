import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { requireRoles } from '../../middlewares/rbac.js';
import { uploadReportPhotos } from '../../middlewares/upload.js';
import { validate } from '../../middlewares/validate.js';
import {
  addAdminCommentHandler,
  adminAnalyticsHandler,
  adminMapHandler,
  assignReportHandler,
  bulkReportsHandler,
  correctAiHandler,
  createCategoryHandler,
  createDepartmentHandler,
  createOfficerHandler,
  dashboardHandler,
  exportAdminReportsHandler,
  getAdminReportDetailHandler,
  getSettingsHandler,
  listAdminReportsHandler,
  listCategoriesHandler,
  listDepartmentsHandler,
  listOfficersHandler,
  listUsersHandler,
  updateCategoryHandler,
  updateDepartmentHandler,
  updateOfficerHandler,
  updateSettingsHandler,
  updateStatusHandler,
  updateUserStatusHandler,
  uploadProofHandler,
} from './admin.controller.js';
import {
  adminCommentSchema,
  adminReportsQuerySchema,
  aiCorrectionSchema,
  assignReportSchema,
  bulkReportsSchema,
  createCategorySchema,
  createDepartmentSchema,
  createOfficerSchema,
  dashboardQuerySchema,
  updateCategorySchema,
  updateDepartmentSchema,
  updateOfficerSchema,
  updateReportStatusSchema,
  updateSettingsSchema,
  updateUserStatusSchema,
} from './admin.schema.js';

export const adminRouter = Router();

adminRouter.use(authenticate);

adminRouter.get(
  '/dashboard',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ query: dashboardQuerySchema }),
  dashboardHandler,
);

adminRouter.get(
  '/reports',
  requireRoles('OFFICER', 'ADMIN', 'SUPER_ADMIN'),
  validate({ query: adminReportsQuerySchema }),
  listAdminReportsHandler,
);

adminRouter.get(
  '/reports/export',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ query: adminReportsQuerySchema.partial() }),
  exportAdminReportsHandler,
);

adminRouter.get(
  '/reports/:id',
  requireRoles('OFFICER', 'ADMIN', 'SUPER_ADMIN'),
  getAdminReportDetailHandler,
);

adminRouter.patch(
  '/reports/:id/ai-correction',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ body: aiCorrectionSchema }),
  correctAiHandler,
);

adminRouter.patch(
  '/reports/:id/assign',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ body: assignReportSchema }),
  assignReportHandler,
);

adminRouter.patch(
  '/reports/:id/status',
  requireRoles('OFFICER', 'ADMIN', 'SUPER_ADMIN'),
  validate({ body: updateReportStatusSchema }),
  updateStatusHandler,
);

adminRouter.post(
  '/reports/:id/proof',
  requireRoles('OFFICER', 'ADMIN', 'SUPER_ADMIN'),
  uploadReportPhotos,
  uploadProofHandler,
);

adminRouter.post(
  '/reports/:id/comments',
  requireRoles('OFFICER', 'ADMIN', 'SUPER_ADMIN'),
  validate({ body: adminCommentSchema }),
  addAdminCommentHandler,
);

adminRouter.post(
  '/reports/bulk',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ body: bulkReportsSchema }),
  bulkReportsHandler,
);

adminRouter.get('/map', requireRoles('ADMIN', 'SUPER_ADMIN'), adminMapHandler);
adminRouter.get('/analytics', requireRoles('ADMIN', 'SUPER_ADMIN'), adminAnalyticsHandler);

adminRouter.get('/officers', requireRoles('ADMIN', 'SUPER_ADMIN'), listOfficersHandler);
adminRouter.post(
  '/officers',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ body: createOfficerSchema }),
  createOfficerHandler,
);
adminRouter.patch(
  '/officers/:id',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  validate({ body: updateOfficerSchema }),
  updateOfficerHandler,
);

adminRouter.get('/departments', requireRoles('SUPER_ADMIN'), listDepartmentsHandler);
adminRouter.post(
  '/departments',
  requireRoles('SUPER_ADMIN'),
  validate({ body: createDepartmentSchema }),
  createDepartmentHandler,
);
adminRouter.patch(
  '/departments/:id',
  requireRoles('SUPER_ADMIN'),
  validate({ body: updateDepartmentSchema }),
  updateDepartmentHandler,
);

adminRouter.get('/categories', requireRoles('SUPER_ADMIN'), listCategoriesHandler);
adminRouter.post(
  '/categories',
  requireRoles('SUPER_ADMIN'),
  validate({ body: createCategorySchema }),
  createCategoryHandler,
);
adminRouter.patch(
  '/categories/:id',
  requireRoles('SUPER_ADMIN'),
  validate({ body: updateCategorySchema }),
  updateCategoryHandler,
);

adminRouter.get('/users', requireRoles('SUPER_ADMIN'), listUsersHandler);
adminRouter.patch(
  '/users/:id',
  requireRoles('SUPER_ADMIN'),
  validate({ body: updateUserStatusSchema }),
  updateUserStatusHandler,
);

adminRouter.get('/settings', requireRoles('SUPER_ADMIN'), getSettingsHandler);
adminRouter.patch(
  '/settings',
  requireRoles('SUPER_ADMIN'),
  validate({ body: updateSettingsSchema }),
  updateSettingsHandler,
);
