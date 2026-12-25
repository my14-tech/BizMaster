import { Router } from 'express'
import { getDashboard } from '../controllers/dashboardController'
import { authenticate, requirePermission } from '../middleware/auth'

export const dashboardRoutes = Router({ mergeParams: true })

dashboardRoutes.use(authenticate)
dashboardRoutes.get('/', requirePermission('reports:read'), getDashboard)
