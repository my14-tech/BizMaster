import type { NextFunction, Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { recordInvoicePayment as recordInvoicePaymentService } from '../services/invoiceService'
import { listReceivables as listReceivablesService } from '../services/receivableService'
import { listReceivablesQuerySchema } from '../validators/receivable'
import { invoiceIdSchema, recordInvoicePaymentSchema } from '../validators/invoice'

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 })
  return businessId
}

function getInvoiceId(req: AuthRequest) {
  return invoiceIdSchema.parse(Array.isArray(req.params.invoiceId)
    ? req.params.invoiceId[0]
    : req.params.invoiceId)
}

export async function listReceivables(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await listReceivablesService(
      getBusinessId(req),
      listReceivablesQuerySchema.parse(req.query),
    )
    res.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export async function recordReceivablePayment(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await recordInvoicePaymentService(
      getBusinessId(req),
      getInvoiceId(req),
      recordInvoicePaymentSchema.parse(req.body),
    )
    res.status(201).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}
