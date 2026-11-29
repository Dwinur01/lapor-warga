import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { authRateLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import {
  adminLoginHandler,
  logoutHandler,
  refreshHandler,
  requestOtpHandler,
  verifyOtpHandler,
} from './auth.controller.js';
import { adminLoginSchema, otpRequestSchema, otpVerifySchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post(
  '/otp/request',
  authRateLimiter,
  validate({ body: otpRequestSchema }),
  requestOtpHandler,
);

authRouter.post(
  '/otp/verify',
  authRateLimiter,
  validate({ body: otpVerifySchema }),
  verifyOtpHandler,
);

authRouter.post(
  '/admin/login',
  authRateLimiter,
  validate({ body: adminLoginSchema }),
  adminLoginHandler,
);

authRouter.post('/refresh', refreshHandler);
authRouter.post('/logout', authenticate, logoutHandler);
