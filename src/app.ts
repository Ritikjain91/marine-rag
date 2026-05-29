import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import tenantRoutes from './api/tenantRoutes';
import documentRoutes from './api/documentRoutes';
import healthRoutes from './api/healthRoutes';
import createQueryRouter from './api/queryRoutes';
import { guardrailMiddleware } from './middleware/guardrailMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { createCache } from './utils/cache';
import { CacheProvider } from './models/types';

export async function createApp(): Promise<{ app: express.Application; cache: CacheProvider }> {
  const app = express();
  const cache = await createCache();

  // Security middleware
  app.use(helmet());
  app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') || '*' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(guardrailMiddleware);

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (req as any).user?.userId || req.ip || 'unknown',
  });
  app.use(limiter);

  // Stricter rate limit for queries (costly)
  const queryLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 10,
    keyGenerator: (req) => (req as any).user?.userId || req.ip || 'unknown',
  });

  // Routes
  app.use('/tenant', tenantRoutes);
  app.use('/tenant/:tenantId/documents', documentRoutes);
  app.use('/tenant/:tenantId/query', queryLimiter, createQueryRouter(cache));
  app.use('/health', healthRoutes);

  // Error handling
  app.use(errorHandler);

  return { app, cache };
}