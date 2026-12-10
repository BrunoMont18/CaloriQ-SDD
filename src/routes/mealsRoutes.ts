import { Router } from 'express';
import { JsonCaloriQStore } from '../persistence/jsonStore';

export function createMealsRouter(store: JsonCaloriQStore): Router {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const dateParam = typeof req.query.date === 'string' ? req.query.date : undefined;
      const meals = await store.listMeals(dateParam);
      res.json(meals);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const meal = await store.getMealById(req.params.id);
      if (!meal) {
        res.status(404).json({ error: 'Refeição não encontrada.' });
        return;
      }
      res.json(meal);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const meal = await store.createMeal(req.body ?? {});
      res.status(201).json(meal);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const updated = await store.updateMeal(req.params.id, req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Refeição não encontrada.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const deleted = await store.deleteMeal(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Refeição não encontrada.' });
        return;
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
