import { Router } from 'express';
import multer from 'multer';
import { uploadDocument, listDocuments, deleteDocument, getDocument } from '../services/documentService';
import { authenticateToken, requireRole } from '../middleware/auth';
import { validateTenant } from '../middleware/tenantValidation';

const upload = multer({ storage: multer.memoryStorage() });
const router = Router({ mergeParams: true });

// POST /tenant/:tenantId/documents
router.post(
  '/',
  authenticateToken,
  validateTenant,
  requireRole('admin'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded' });
        return;
      }

      if (req.file.mimetype !== 'application/pdf') {
        res.status(400).json({ error: 'Only PDF files are supported' });
        return;
      }

      const result = await uploadDocument(
        req.params.tenantId,
        req.file.buffer,
        req.file.originalname
      );

      res.status(201).json({
        document: result.document,
        chunksCreated: result.chunks,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /tenant/:tenantId/documents
router.get('/', authenticateToken, validateTenant, async (req, res, next) => {
  try {
    const documents = await listDocuments(req.params.tenantId);
    res.json({ documents, count: documents.length });
  } catch (err) {
    next(err);
  }
});

// GET /tenant/:tenantId/documents/:documentId
router.get('/:documentId', authenticateToken, validateTenant, async (req, res, next) => {
  try {
    const doc = await getDocument(req.params.tenantId, req.params.documentId);
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

// DELETE /tenant/:tenantId/documents/:documentId
router.delete(
  '/:documentId',
  authenticateToken,
  validateTenant,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const deleted = await deleteDocument(req.params.tenantId, req.params.documentId);
      if (!deleted) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;