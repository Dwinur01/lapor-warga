import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { deleteMeHandler, getMeHandler, updateMeHandler } from './auth.controller.js';
import { updateMeSchema } from './auth.schema.js';

export const meRouter = Router();

meRouter.use(authenticate);

meRouter.get('/', getMeHandler);
meRouter.patch('/', validate({ body: updateMeSchema }), updateMeHandler);
meRouter.delete('/', deleteMeHandler);
