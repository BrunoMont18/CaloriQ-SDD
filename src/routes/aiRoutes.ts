import { Router } from 'express';
import {
  analyzeMealPhoto,
  answerFoodQuestion,
  CLINICAL_DISCLAIMER,
  getAiStatus,
} from '../services/aiService';

export function createAiRouter(): Router {
  const router = Router();

  router.get('/ai/status', (_req, res) => {
    res.json({
      ...getAiStatus(),
      avisoClinico: CLINICAL_DISCLAIMER,
    });
  });

  router.post('/analyze-photo', async (req, res, next) => {
    try {
      const { imageBase64, mimeType, fileName, description, mealType } = req.body ?? {};
      const estimate = await analyzeMealPhoto({
        imageBase64,
        mimeType,
        fileName,
        description,
        mealType,
      });
      res.json(estimate);
    } catch (err) {
      next(err);
    }
  });

  router.post('/chat', async (req, res, next) => {
    try {
      const { message } = req.body ?? {};
      const reply = await answerFoodQuestion(message);
      res.json(reply);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
