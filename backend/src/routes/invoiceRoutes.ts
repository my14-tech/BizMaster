import { Router } from 'express';
import {
  createInvoice,
  getInvoice,
  listInvoices,
  recordInvoicePayment,
} from '../controllers/invoiceController';
import { authenticate, requirePermission } from '../middleware/auth';

export const invoiceRoutes = Router({ mergeParams: true });

invoiceRoutes.use(authenticate);
invoiceRoutes.get('/', requirePermission('invoices:read'), listInvoices);
invoiceRoutes.post('/', requirePermission('invoices:write'), createInvoice);
invoiceRoutes.get('/:invoiceId', requirePermission('invoices:read'), getInvoice);
invoiceRoutes.post('/:invoiceId/payments', requirePermission('payments:write'), recordInvoicePayment);
