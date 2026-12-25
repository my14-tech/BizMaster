import { z } from 'zod'

const paymentMethodSchema = z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER'])

const purchaseItemsSchema = z.array(z.object({
  productId: z.string().min(1).max(64),
  quantity: z.number().int().positive().max(100_000),
  unitCost: z.number().finite().min(0).max(9_999_999_999.99),
})).min(1).max(100).superRefine((items, context) => {
  const productIds = new Set<string>()
  items.forEach((item, index) => {
    if (productIds.has(item.productId)) {
      context.addIssue({
        code: 'custom',
        message: 'A product can only appear once per purchase',
        path: [index, 'productId'],
      })
    }
    productIds.add(item.productId)
  })
})

export const createPurchaseSchema = z.object({
  supplierId: z.string().min(1).max(64),
  purchaseDate: z.iso.date(),
  dueDate: z.iso.date().nullable().optional(),
  initialPayment: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  paymentMethod: paymentMethodSchema.default('CASH'),
  notes: z.string().trim().max(1000).nullable().optional().transform((value) => value || null),
  items: purchaseItemsSchema,
}).refine((value) => !value.dueDate || value.dueDate >= value.purchaseDate, {
  message: 'Due date cannot be before the purchase date',
  path: ['dueDate'],
})

export const recordPurchasePaymentSchema = z.object({
  amount: z.number().finite().positive().max(9_999_999_999.99),
  method: paymentMethodSchema,
  paymentDate: z.iso.date(),
  note: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
})

export const listPurchasesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE']).optional(),
  supplierId: z.string().min(1).max(64).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine((query) => !query.from || !query.to || query.from <= query.to, {
  message: '"from" must be on or before "to"',
  path: ['from'],
})

export const purchaseIdSchema = z.string().min(1).max(64)
export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>
export type RecordPurchasePaymentInput = z.infer<typeof recordPurchasePaymentSchema>
export type ListPurchasesQuery = z.infer<typeof listPurchasesQuerySchema>
