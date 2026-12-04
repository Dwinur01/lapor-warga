import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { LOG_REDACT_PATHS, logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { apiRateLimiter } from './middlewares/rateLimit.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { meRouter } from './modules/auth/me.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { referenceRouter } from './modules/reference/reference.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { sendSuccess } from './utils/response.js';

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      redact: {
        paths: LOG_REDACT_PATHS,
        censor: '[REDACTED]',
      },
    }),
  );
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));
  app.use('/api/v1', apiRateLimiter);

  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, {
      status: 'ok',
      service: 'laporwarga-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/me', meRouter);
  app.use('/api/v1', referenceRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
