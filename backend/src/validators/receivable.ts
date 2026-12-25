import { z } from 'zod'

export const listReceivablesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE']).optional(),
  dueFrom: z.iso.date().optional(),
  dueTo: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine((query) => !query.dueFrom || !query.dueTo || query.dueFrom <= query.dueTo, {
  message: '"dueFrom" must be on or before "dueTo"',
  path: ['dueFrom'],
})

export type ListReceivablesQuery = z.infer<typeof listReceivablesQuerySchema>
