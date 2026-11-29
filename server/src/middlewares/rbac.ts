import type { Role } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/response.js';
import type { AuthUser } from './auth.js';

/**
 * Middleware otorisasi berbasis peran (RBAC).
 */
export function requireRoles(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki hak akses untuk tindakan ini'));
      return;
    }

    next();
  };
}

/**
 * Memastikan ADMIN/OFFICER hanya mengakses data dinasnya sendiri (FR-ADM-12).
 * SUPER_ADMIN dapat mengakses semua dinas.
 */
export function resolveDepartmentScope(
  user: AuthUser,
  requestedDepartmentId?: number | null,
): number | undefined {
  if (user.role === 'SUPER_ADMIN') {
    return requestedDepartmentId ?? undefined;
  }

  if (user.role === 'ADMIN' || user.role === 'OFFICER') {
    if (!user.departmentId) {
      throw new AppError(403, 'FORBIDDEN', 'Akun petugas/admin belum terhubung ke dinas');
    }
    if (
      requestedDepartmentId !== undefined &&
      requestedDepartmentId !== null &&
      requestedDepartmentId !== user.departmentId
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Akses dibatasi hanya untuk dinas Anda sendiri');
    }
    return user.departmentId;
  }

  throw new AppError(403, 'FORBIDDEN', 'Peran tidak diizinkan mengakses ruang lingkup dinas');
}
