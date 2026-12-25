import { z } from 'zod';

export const updateBusinessSettingsSchema = z.object({
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD']).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  fiscalYearStart: z.number().int().min(1).max(12).optional(),
  allowNegativeStock: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one settings field is required');

export type UpdateBusinessSettingsInput = z.infer<typeof updateBusinessSettingsSchema>;
