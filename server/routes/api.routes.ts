import { Router } from 'express';
import auditRoutes from './audit.routes';
import contributionRoutes from './contribution.routes';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount domain routes
router.use('/gemini', auditRoutes);
router.use('/contributions', contributionRoutes);

export default router;
