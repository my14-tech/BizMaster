import { z } from 'zod';

export const reportQuerySchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).default('MONTHLY'),
}).refine((value) => value.from <= value.to, {
  message: '"from" must be on or before "to"',
  path: ['from'],
}).refine((value) => {
  const start = new Date(`${value.from}T00:00:00.000Z`).getTime();
  const end = new Date(`${value.to}T00:00:00.000Z`).getTime();
  return end - start <= 5 * 366 * 86_400_000;
}, {
  message: 'Report range cannot exceed five years',
  path: ['to'],
}).refine((value) => {
  if (value.period !== 'DAILY') return true;
  const start = new Date(`${value.from}T00:00:00.000Z`).getTime();
  const end = new Date(`${value.to}T00:00:00.000Z`).getTime();
  return end - start <= 366 * 86_400_000;
}, {
  message: 'Daily reports are limited to one year',
  path: ['to'],
});

export type ReportQuery = z.infer<typeof reportQuerySchema>;
