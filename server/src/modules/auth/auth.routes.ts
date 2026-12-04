import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import {
  adminLoginLimiters,
  otpRequestLimiters,
  otpVerifyLimiter,
} from '../../middlewares/rateLimit.js';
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
  ...otpRequestLimiters,
  validate({ body: otpRequestSchema }),
  requestOtpHandler,
);

authRouter.post(
  '/otp/verify',
  otpVerifyLimiter,
  validate({ body: otpVerifySchema }),
  verifyOtpHandler,
);

authRouter.post(
  '/admin/login',
  ...adminLoginLimiters,
  validate({ body: adminLoginSchema }),
  adminLoginHandler,
);

authRouter.post('/refresh', refreshHandler);
authRouter.post('/logout', authenticate, logoutHandler);
