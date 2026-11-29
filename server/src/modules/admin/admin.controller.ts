import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import type {
  AdminCommentInput,
  AdminReportsQuery,
  AiCorrectionInput,
  AssignReportInput,
  BulkReportsInput,
  UpdateReportStatusInput,
} from './admin.schema.js';
import { adminService } from './admin.service.js';

export async function dashboardHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const range = (req.query.range as '7d' | '30d' | '90d' | undefined) ?? '30d';
    const data = await adminService.getDashboard(req.user!, range);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function listAdminReportsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = req.query as unknown as AdminReportsQuery;
    const result = await adminService.listReports(req.user!, query);
    sendSuccess(res, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function exportAdminReportsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = req.query as unknown as Partial<AdminReportsQuery>;
    const csv = await adminService.exportReportsCsv(req.user!, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-laporwarga.csv"');
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}

export async function getAdminReportDetailHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.getReportDetail(req.user!, req.params.id as string);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function correctAiHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.correctAi(
      req.user!,
      req.params.id as string,
      req.body as AiCorrectionInput,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function assignReportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.assignReport(
      req.user!,
      req.params.id as string,
      req.body as AssignReportInput,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function updateStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.updateStatus(
      req.user!,
      req.params.id as string,
      req.body as UpdateReportStatusInput,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function uploadProofHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const data = await adminService.uploadProof(req.user!, req.params.id as string, files);
    sendSuccess(res, data, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function addAdminCommentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.addComment(
      req.user!,
      req.params.id as string,
      req.body as AdminCommentInput,
    );
    sendSuccess(res, data, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function bulkReportsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.bulkAction(req.user!, req.body as BulkReportsInput);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function adminMapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.getMapPoints(
      req.user!,
      req.query as unknown as Partial<AdminReportsQuery>,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function adminAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.getAnalytics(req.user!);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function listOfficersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.listOfficers(req.user!);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function createOfficerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.createOfficer(req.user!, req.body);
    sendSuccess(res, data, undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateOfficerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.updateOfficer(req.user!, req.params.id as string, req.body);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function listDepartmentsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.listDepartments());
  } catch (err) {
    next(err);
  }
}

export async function createDepartmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.createDepartment(req.body), undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateDepartmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.updateDepartment(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
}

export async function listCategoriesHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.listCategories());
  } catch (err) {
    next(err);
  }
}

export async function createCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.createCategory(req.body), undefined, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.updateCategory(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
}

export async function listUsersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    sendSuccess(res, await adminService.listUsers(q));
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { isActive } = req.body as { isActive: boolean };
    sendSuccess(res, await adminService.updateUserStatus(req.params.id as string, isActive));
  } catch (err) {
    next(err);
  }
}

export async function getSettingsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.getSettings());
  } catch (err) {
    next(err);
  }
}

export async function updateSettingsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, await adminService.updateSettings(req.body as Record<string, string>));
  } catch (err) {
    next(err);
  }
}
