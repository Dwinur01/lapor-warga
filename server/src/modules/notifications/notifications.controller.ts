import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import type { NotificationsQuery } from './notifications.schema.js';
import { notificationsService } from './notifications.service.js';

export async function listNotificationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as NotificationsQuery;
    const result = await notificationsService.list(req.user!.id, query);
    sendSuccess(res, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function unreadCountHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await notificationsService.getUnreadCount(req.user!.id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params.id as string;
    const data = await notificationsService.markAsRead(req.user!.id, id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await notificationsService.markAllAsRead(req.user!.id);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}
