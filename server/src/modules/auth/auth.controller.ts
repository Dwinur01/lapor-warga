import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { sendSuccess } from '../../utils/response.js';
import type { AdminLoginInput, OtpRequestInput, OtpVerifyInput, UpdateMeInput } from './auth.schema.js';
import { authService } from './auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}

export async function requestOtpHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as OtpRequestInput;
    const result = await authService.requestOtp(body.phone);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function verifyOtpHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as OtpVerifyInput;
    const session = await authService.verifyOtp(body);
    setRefreshCookie(res, session.refreshToken);
    sendSuccess(res, {
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminLoginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as AdminLoginInput;
    const session = await authService.adminLogin(body);
    setRefreshCookie(res, session.refreshToken);
    sendSuccess(res, {
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    const session = await authService.refreshSession(rawToken);
    setRefreshCookie(res, session.refreshToken);
    sendSuccess(res, {
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = (req.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    await authService.logout(rawToken);
    clearRefreshCookie(res);
    sendSuccess(res, { message: 'Berhasil keluar' });
  } catch (err) {
    next(err);
  }
}

export async function getMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await authService.getMe(req.user!.id);
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
}

export async function updateMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as UpdateMeInput;
    const user = await authService.updateMe(req.user!.id, body);
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
}

export async function deleteMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.deleteMe(req.user!.id);
    clearRefreshCookie(res);
    sendSuccess(res, { message: 'Akun berhasil dianonimkan' });
  } catch (err) {
    next(err);
  }
}
