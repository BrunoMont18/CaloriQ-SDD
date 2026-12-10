import { Router } from 'express';
import { JsonCaloriQStore } from '../persistence/jsonStore';

export function createGoalsRouter(store: JsonCaloriQStore): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const goals = await store.getGoals();
      res.json(goals);
    } catch (err) {
      next(err);
    }
  });

  router.put('/', async (req, res, next) => {
    try {
      const { calorias, proteinasG, carboidratosG, gordurasG, aguaMl } = req.body ?? {};
      const updated = await store.updateGoals({
        calorias,
        proteinasG,
        carboidratosG,
        gordurasG,
        aguaMl,
      });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
