import { Router } from 'express';
import { JsonCaloriQStore } from '../persistence/jsonStore';

export function createWaterRouter(store: JsonCaloriQStore): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const dateParam = typeof req.query.date === 'string' ? req.query.date : undefined;
      const summary = await store.getWaterSummary(dateParam);
      res.json(summary);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { quantidadeMl, data, modo } = req.body ?? {};
      const summary = await store.recordWater({
        quantidadeMl,
        data,
        modo,
      });
      res.status(201).json(summary);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
