import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import * as syncService from '../services/sync.js';

export const syncRouter = Router();

syncRouter.use(requireAuth);

syncRouter.get('/snapshot', async (req: AuthedRequest, res, next) => {
  try {
    const snapshot = await syncService.getSnapshot(req.user!.id);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/push', async (req: AuthedRequest, res, next) => {
  try {
    const result = await syncService.pushSync(req.user!.id, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.delete('/', async (req: AuthedRequest, res, next) => {
  try {
    await syncService.deleteAccount(req.user!.id);
    res.json({ message: 'Account deleted.' });
  } catch (err) {
    next(err);
  }
});
