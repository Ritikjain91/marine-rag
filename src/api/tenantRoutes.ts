import { Router } from 'express';
import { createTenant, getTenantById } from '../services/tenantService';
import { authenticateToken, requireRole } from '../middleware/auth';
import { validateTenant } from '../middleware/tenantValidation';

const router = Router();

// POST /tenant
router.post('/', async (req, res, next) => {
  try {
    const result = await createTenant(req.body);
    res.status(201).json({
      tenant: result.tenant,
      apiKey: result.apiKey, // Returned once only
    });
  } catch (err) {
    next(err);
  }
});

// GET /tenant/:id
router.get('/:tenantId', authenticateToken, validateTenant, async (req, res, next) => {
  try {
    const tenant = await getTenantById(req.params.tenantId);
    res.json({ tenant });
  } catch (err) {
    next(err);
  }
});

export default router;