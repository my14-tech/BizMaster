import { Router } from 'express'
import {
  createPurchase,
  getPurchase,
  listPurchases,
  recordPurchasePayment,
} from '../controllers/purchaseController'
import { authenticate, requirePermission } from '../middleware/auth'

export const purchaseRoutes = Router({ mergeParams: true })

purchaseRoutes.use(authenticate)
purchaseRoutes.get('/', requirePermission('suppliers:read'), listPurchases)
purchaseRoutes.post('/', requirePermission('suppliers:write'), createPurchase)
purchaseRoutes.get('/:purchaseId', requirePermission('suppliers:read'), getPurchase)
purchaseRoutes.post('/:purchaseId/payments', requirePermission('payments:write'), recordPurchasePayment)
