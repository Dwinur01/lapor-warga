import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middlewares/auth.js';
import { analyzeRateLimiter } from '../../middlewares/rateLimit.js';
import { requireRoles } from '../../middlewares/rbac.js';
import { uploadReportPhotos } from '../../middlewares/upload.js';
import { validate } from '../../middlewares/validate.js';
import {
  addReportCommentHandler,
  analyzeReportHandler,
  createReportHandler,
  getMyReportsHandler,
  getPublicReportsHandler,
  getReportByIdHandler,
  getReportCommentsHandler,
  supportReportHandler,
  unsupportReportHandler,
} from './reports.controller.js';
import {
  analyzeReportSchema,
  createCommentSchema,
  createReportSchema,
  myReportsQuerySchema,
  publicReportsQuerySchema,
} from './reports.schema.js';

export const reportsRouter = Router();

reportsRouter.post(
  '/analyze',
  authenticate,
  requireRoles('CITIZEN'),
  analyzeRateLimiter,
  uploadReportPhotos,
  validate({ body: analyzeReportSchema }),
  analyzeReportHandler,
);

reportsRouter.get('/public', validate({ query: publicReportsQuerySchema }), getPublicReportsHandler);

reportsRouter.get(
  '/mine',
  authenticate,
  requireRoles('CITIZEN'),
  validate({ query: myReportsQuerySchema }),
  getMyReportsHandler,
);

reportsRouter.post(
  '/',
  authenticate,
  requireRoles('CITIZEN'),
  uploadReportPhotos,
  validate({ body: createReportSchema }),
  createReportHandler,
);

reportsRouter.get('/:id', optionalAuthenticate, getReportByIdHandler);

reportsRouter.post('/:id/support', authenticate, requireRoles('CITIZEN'), supportReportHandler);
reportsRouter.delete('/:id/support', authenticate, requireRoles('CITIZEN'), unsupportReportHandler);

reportsRouter.get('/:id/comments', getReportCommentsHandler);
reportsRouter.post(
  '/:id/comments',
  authenticate,
  validate({ body: createCommentSchema }),
  addReportCommentHandler,
);
