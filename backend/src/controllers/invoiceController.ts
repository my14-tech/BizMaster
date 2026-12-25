import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createInvoice as createInvoiceService,
  getInvoice as getInvoiceService,
  listInvoices as listInvoicesService,
  recordInvoicePayment as recordInvoicePaymentService,
} from '../services/invoiceService';
import {
  createInvoiceSchema,
  invoiceIdSchema,
  listInvoicesQuerySchema,
  recordInvoicePaymentSchema,
} from '../validators/invoice';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
  return businessId;
}

function getInvoiceId(req: AuthRequest) {
  const param = req.params.invoiceId;
  return invoiceIdSchema.parse(Array.isArray(param) ? param[0] : param);
}

export async function listInvoices(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await listInvoicesService(
      getBusinessId(req),
      listInvoicesQuerySchema.parse(req.query),
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await getInvoiceService(getBusinessId(req), getInvoiceId(req)),
    });
  } catch (error) {
    next(error);
  }
}

export async function createInvoice(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await createInvoiceService(
      getBusinessId(req),
      createInvoiceSchema.parse(req.body),
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function recordInvoicePayment(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = await recordInvoicePaymentService(
      getBusinessId(req),
      getInvoiceId(req),
      recordInvoicePaymentSchema.parse(req.body),
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
