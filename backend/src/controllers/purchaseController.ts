import type { NextFunction, Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import {
  createPurchase as createPurchaseService,
  getPurchase as getPurchaseService,
  listPurchases as listPurchasesService,
  recordPurchasePayment as recordPurchasePaymentService,
} from '../services/purchaseService'
import {
  createPurchaseSchema,
  listPurchasesQuerySchema,
  purchaseIdSchema,
  recordPurchasePaymentSchema,
} from '../validators/purchase'

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 })
  return businessId
}

function getPurchaseId(req: AuthRequest) {
  return purchaseIdSchema.parse(Array.isArray(req.params.purchaseId)
    ? req.params.purchaseId[0]
    : req.params.purchaseId)
}

export async function listPurchases(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await listPurchasesService(
      getBusinessId(req),
      listPurchasesQuerySchema.parse(req.query),
    )
    res.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export async function listSupplierPurchases(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const supplierId = purchaseIdSchema.parse(Array.isArray(req.params.supplierId)
      ? req.params.supplierId[0]
      : req.params.supplierId)
    const data = await listPurchasesService(
      getBusinessId(req),
      listPurchasesQuerySchema.parse(req.query),
      supplierId,
    )
    res.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export async function getPurchase(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await getPurchaseService(getBusinessId(req), getPurchaseId(req)) })
  } catch (error) {
    next(error)
  }
}

export async function createPurchase(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await createPurchaseService(getBusinessId(req), createPurchaseSchema.parse(req.body))
    res.status(201).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export async function recordPurchasePayment(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await recordPurchasePaymentService(
      getBusinessId(req),
      getPurchaseId(req),
      recordPurchasePaymentSchema.parse(req.body),
    )
    res.status(201).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}
