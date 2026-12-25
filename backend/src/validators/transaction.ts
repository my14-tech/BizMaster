import { z } from 'zod';

const transactionFields = {
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.number().finite().positive().max(9_999_999_999.99),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).nullable().optional()
    .transform((value) => value || null),
  transactionDate: z.iso.date(),
  customerId: z.string().min(1).max(64).nullable().optional()
    .transform((value) => value || null),
};

export const createTransactionSchema = z.object(transactionFields);

export const updateTransactionSchema = createTransactionSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one transaction field is required');

export const listTransactionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
  category: z.string().trim().max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['transactionDate', 'amount', 'category']).default('transactionDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).refine((query) => !query.from || !query.to || query.from <= query.to, {
  message: '"from" must be on or before "to"',
  path: ['from'],
});

export const transactionIdSchema = z.string().min(1).max(64);

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
