import { Router } from 'express';
import { processQuery, processQueryStream } from '../services/queryService';
import { authenticateToken } from '../middleware/auth';
import { validateTenant } from '../middleware/tenantValidation';
import { QueryRequestSchema } from '../models/types';
import { CacheProvider } from '../models/types';

export default function createQueryRouter(cache?: CacheProvider): Router {
  const router = Router({ mergeParams: true });

  // POST /tenant/:tenantId/query
  router.post('/', authenticateToken, validateTenant, async (req, res, next) => {
    try {
      const parsed = QueryRequestSchema.parse(req.body);
      const tenantId = req.params.tenantId;

      if (parsed.stream) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const response = await processQueryStream(
          tenantId,
          parsed,
          req.user!,
          (chunk) => {
            res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
          }
        );

        res.write(`data: ${JSON.stringify({ done: true, sources: response.sources })}\n\n`);
        res.end();
      } else {
        const response = await processQuery(tenantId, parsed, req.user!, cache);
        res.json(response);
      }
    } catch (err) {
      next(err);
    }
  });

  return router;
}