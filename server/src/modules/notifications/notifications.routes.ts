import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  unreadCountHandler,
} from './notifications.controller.js';
import { notificationsQuerySchema } from './notifications.schema.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', validate({ query: notificationsQuerySchema }), listNotificationsHandler);
notificationsRouter.get('/unread-count', unreadCountHandler);
notificationsRouter.patch('/:id/read', markNotificationReadHandler);
notificationsRouter.post('/read-all', markAllNotificationsReadHandler);
