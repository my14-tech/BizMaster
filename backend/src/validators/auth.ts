import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  phone: z.string().trim().min(7).max(20).optional(),
  business: z.object({
    name: z.string().trim().min(2).max(150),
    category: z.string().trim().min(2).max(100),
    ownerName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(7).max(20),
    email: z.string().trim().email().toLowerCase(),
    address: z.string().trim().min(5).max(500),
    gstin: z.string().trim().max(20).optional(),
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});
