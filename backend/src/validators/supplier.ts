import { z } from 'zod';

const supplierFields = {
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(32).nullable().optional().transform((value) => value || null),
  email: z.string().trim().email().max(254).toLowerCase().nullable().optional()
    .transform((value) => value || null),
  address: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
  notes: z.string().trim().max(2000).nullable().optional().transform((value) => value || null),
};

export const createSupplierSchema = z.object(supplierFields);
export const updateSupplierSchema = createSupplierSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one supplier field is required');
export const listSuppliersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const supplierIdSchema = z.string().min(1).max(64);

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
export type ListSuppliersQuery = z.infer<typeof listSuppliersQuerySchema>;
