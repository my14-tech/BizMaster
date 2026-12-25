import { Router } from 'express'
import {
  listReceivables,
  recordReceivablePayment,
} from '../controllers/receivableController'
import { authenticate, requirePermission } from '../middleware/auth'

export const receivableRoutes = Router({ mergeParams: true })

receivableRoutes.use(authenticate)
receivableRoutes.get('/', requirePermission('invoices:read'), listReceivables)
receivableRoutes.post('/:invoiceId/payments', requirePermission('payments:write'), recordReceivablePayment)
