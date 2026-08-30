import { Router } from 'express';
import { handleContributionSubmit } from '../controllers/contributionController';

const router = Router();

router.post('/submit', handleContributionSubmit);

export default router;
