import { z } from 'zod';

const invoiceItemSchema = z.object({
  productId: z.string().min(1).max(64),
  quantity: z.number().int().positive().max(100_000),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1).max(64),
  issueDate: z.iso.date(),
  dueDate: z.iso.date().nullable().optional(),
  discount: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  initialPayment: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER']).default('CASH'),
  notes: z.string().trim().max(1000).nullable().optional().transform((value) => value || null),
  items: z.array(invoiceItemSchema).min(1).max(100),
}).refine((value) => !value.dueDate || value.dueDate >= value.issueDate, {
  message: 'Due date cannot be before the invoice date',
  path: ['dueDate'],
});

export const recordInvoicePaymentSchema = z.object({
  amount: z.number().finite().positive().max(9_999_999_999.99),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER']),
  paymentDate: z.iso.date(),
  note: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
});

export const listInvoicesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID']).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine((query) => !query.from || !query.to || query.from <= query.to, {
  message: '"from" must be on or before "to"',
  path: ['from'],
});

export const invoiceIdSchema = z.string().min(1).max(64);
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type RecordInvoicePaymentInput = z.infer<typeof recordInvoicePaymentSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
