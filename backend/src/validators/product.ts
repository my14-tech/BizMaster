import { z } from 'zod';

const productFields = {
  name: z.string().trim().min(2).max(150),
  sku: z.string().trim().min(1).max(64).transform((sku) => sku.toUpperCase()),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).nullable().optional().transform((value) => value || null),
  purchasePrice: z.number().finite().min(0).max(9_999_999_999.99),
  sellingPrice: z.number().finite().min(0).max(9_999_999_999.99),
  quantity: z.number().int().min(0).max(2_147_483_647),
  unit: z.string().trim().min(1).max(32),
  lowStockThreshold: z.number().int().min(0).max(2_147_483_647),
};

export const createProductSchema = z.object(productFields);

export const updateProductSchema = createProductSchema
  .omit({ quantity: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one product field is required');

export const listProductsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
});

export const stockAdjustmentSchema = z.object({
  type: z.enum(['STOCK_IN', 'STOCK_OUT']),
  quantity: z.number().int().positive().max(2_147_483_647),
});

export const productIdSchema = z.string().min(1).max(64);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
