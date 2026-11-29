import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/response.js';

const MAX_BYTES = env.MAX_UPLOAD_MB * 1024 * 1024;

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_BYTES,
    files: 3,
  },
});

/**
 * Middleware unggah foto laporan (field: photos, maksimal 3 file, @maks MAX_UPLOAD_MB).
 */
export function uploadReportPhotos(req: Request, res: Response, next: NextFunction): void {
  const handler = uploader.array('photos', 3);
  handler(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            413,
            'FILE_TOO_LARGE',
            `Ukuran foto melebihi batas maksimal ${env.MAX_UPLOAD_MB} MB`,
          ),
        );
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(new AppError(400, 'VALIDATION_ERROR', 'Maksimal 3 foto per laporan'));
        return;
      }
      next(new AppError(400, 'VALIDATION_ERROR', err.message));
      return;
    }

    next(err);
  });
}
