import { Router } from 'express';
import { handleAuditThesis } from '../controllers/auditController';

const router = Router();

router.post('/audit-thesis', handleAuditThesis);

export default router;
