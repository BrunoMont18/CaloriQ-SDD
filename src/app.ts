import express, { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { JsonCaloriQStore } from './persistence/jsonStore';
import { createProfileRouter } from './routes/profileRoutes';
import { createGoalsRouter } from './routes/goalsRoutes';
import { createMealsRouter } from './routes/mealsRoutes';
import { createWaterRouter } from './routes/waterRoutes';
import { createAiRouter } from './routes/aiRoutes';
import { ValidationError } from './services/validation';

export interface CreateAppOptions {
  dataFilePath?: string;
}

export function createApp(options: CreateAppOptions = {}): express.Express {
  const app = express();
  const store = new JsonCaloriQStore(options.dataFilePath);

  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CaloriQ API' });
  });

  app.use('/api/profile', createProfileRouter(store));
  app.use('/api/goals', createGoalsRouter(store));
  app.use('/api/meals', createMealsRouter(store));
  app.use('/api/water', createWaterRouter(store));
  app.use('/api', createAiRouter());

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint não encontrado.' });
  });

  const publicDir = path.resolve(process.cwd(), 'public');
  app.use(express.static(publicDir));

  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'JSON inválido enviado na requisição.' });
      return;
    }

    console.error('Erro interno na API:', err);
    res.status(500).json({ error: 'Erro interno ao processar a requisição.' });
  });

  return app;
}
