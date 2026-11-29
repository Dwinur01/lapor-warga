import { Router } from 'express';
import {
  getCategoriesHandler,
  getDepartmentsHandler,
  getRegionStatsHandler,
} from './reference.controller.js';

export const referenceRouter = Router();

referenceRouter.get('/categories', getCategoriesHandler);
referenceRouter.get('/departments', getDepartmentsHandler);
referenceRouter.get('/stats/region', getRegionStatsHandler);
