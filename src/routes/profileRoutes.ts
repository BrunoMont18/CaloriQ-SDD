import { Router } from 'express';
import { JsonCaloriQStore } from '../persistence/jsonStore';

export function createProfileRouter(store: JsonCaloriQStore): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const profile = await store.getProfile();
      res.json(profile);
    } catch (err) {
      next(err);
    }
  });

  router.put('/', async (req, res, next) => {
    try {
      const { nome, pesoKg, avatar } = req.body ?? {};
      const updated = await store.updateProfile({ nome, pesoKg, avatar });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
