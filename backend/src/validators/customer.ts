import { z } from 'zod';

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((value) => value || null);

const customerFields = {
  name: z.string().trim().min(2).max(150),
  phone: optionalText(32),
  email: z.string().trim().email().max(254).toLowerCase().nullable().optional()
    .transform((value) => value || null),
  address: optionalText(500),
  notes: optionalText(2000),
};

export const createCustomerSchema = z.object(customerFields);

export const updateCustomerSchema = createCustomerSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one customer field is required');

export const listCustomersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const customerIdSchema = z.string().min(1).max(64);

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
