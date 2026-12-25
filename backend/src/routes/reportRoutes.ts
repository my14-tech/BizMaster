import { Router } from 'express';
import { readReport } from '../controllers/reportController';
import { authenticate, requirePermission } from '../middleware/auth';

export const reportRoutes = Router({ mergeParams: true });

reportRoutes.use(authenticate);
reportRoutes.get('/', requirePermission('reports:read'), readReport);
