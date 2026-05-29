import { Request, Response, NextFunction } from 'express';
import { checkPromptInjection, sanitizeInput } from '../rag/guardrails';

export function guardrailMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Check URL and body for injection attempts
  const targets = [req.originalUrl, JSON.stringify(req.body), JSON.stringify(req.query)];

  for (const target of targets) {
    const check = checkPromptInjection(target);
    if (!check.allowed) {
      res.status(400).json({
        error: 'Request blocked by guardrail',
        details: check.triggered,
      });
      return;
    }
  }

  // Sanitize body fields if string
  if (typeof req.body === 'object' && req.body !== null) {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = sanitizeInput(req.body[key]);
      }
    }
  }

  next();
}