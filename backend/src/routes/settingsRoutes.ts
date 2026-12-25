import { Router } from 'express';
import { readSettings, saveSettings } from '../controllers/settingsController';
import { authenticate, requirePermission } from '../middleware/auth';

export const settingsRoutes = Router({ mergeParams: true });

settingsRoutes.use(authenticate);
settingsRoutes.get('/', requirePermission('settings:read'), readSettings);
settingsRoutes.patch('/', requirePermission('settings:write'), saveSettings);
