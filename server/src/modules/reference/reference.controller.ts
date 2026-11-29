import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { referenceService } from './reference.service.js';

export async function getCategoriesHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categories = await referenceService.getCategories();
    sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
}

export async function getDepartmentsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const departments = await referenceService.getDepartments();
    sendSuccess(res, departments);
  } catch (err) {
    next(err);
  }
}

export async function getRegionStatsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const stats = await referenceService.getRegionStats();
    sendSuccess(res, stats);
  } catch (err) {
    next(err);
  }
}
