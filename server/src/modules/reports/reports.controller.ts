import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import type {
  AnalyzeReportInput,
  CreateCommentInput,
  CreateReportInput,
  MyReportsQuery,
  PublicReportsQuery,
} from './reports.schema.js';
import { reportsService } from './reports.service.js';

export async function analyzeReportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as AnalyzeReportInput;
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const result = await reportsService.analyzeReport(req.user!.id, body, files);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function createReportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as CreateReportInput;
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const report = await reportsService.createReport(req.user!.id, body, files);
    sendSuccess(res, report, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function getMyReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as MyReportsQuery;
    const result = await reportsService.getMyReports(req.user!.id, query);
    sendSuccess(res, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getPublicReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as PublicReportsQuery;
    const result = await reportsService.getPublicReports(query);
    sendSuccess(res, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getReportByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const report = await reportsService.getReportById(id, req.user);
    sendSuccess(res, report);
  } catch (err) {
    next(err);
  }
}

export async function supportReportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const data = await reportsService.supportReport(id, req.user!.id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function unsupportReportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const data = await reportsService.unsupportReport(id, req.user!.id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getReportCommentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const comments = await reportsService.getComments(id);
    sendSuccess(res, comments);
  } catch (err) {
    next(err);
  }
}

export async function addReportCommentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const body = req.body as CreateCommentInput;
    const comment = await reportsService.addComment(id, req.user!.id, body.body);
    sendSuccess(res, comment, undefined, 201);
  } catch (err) {
    next(err);
  }
}
