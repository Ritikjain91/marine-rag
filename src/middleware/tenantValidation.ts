import { Request, Response, NextFunction } from 'express';
import { getTenantById, validateTenantApiKey } from '../services/tenantService';

export async function validateTenant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { tenantId } = req.params;

  if (!tenantId) {
    res.status(400).json({ error: 'tenantId is required' });
    return;
  }

  // Check if tenant exists
  const tenant = await getTenantById(tenantId);
  if (!tenant) {
    res.status(404).json({ error: 'Tenant not found' });
    return;
  }

  // Cross-tenant leakage prevention: ensure user can only access their tenant
  if (req.user && req.user.tenantId !== tenantId) {
    res.status(403).json({ error: 'Cross-tenant access denied' });
    return;
  }

  // Optional API key validation for service-to-service
  const apiKey = req.headers['x-api-key'] as string;
  if (apiKey) {
    const valid = await validateTenantApiKey(tenantId, apiKey);
    if (!valid) {
      res.status(403).json({ error: 'Invalid API key' });
      return;
    }
  }

  // Attach tenant context
  (req as any).tenant = tenant;
  next();
}