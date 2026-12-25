import { z } from 'zod';

const employeeFields = {
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(32).nullable().optional().transform((value) => value || null),
  email: z.string().trim().email().max(254).toLowerCase().nullable().optional()
    .transform((value) => value || null),
  address: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
  position: z.string().trim().min(2).max(100),
  salary: z.number().finite().min(0).max(9_999_999_999.99),
  joiningDate: z.iso.date(),
};

export const createEmployeeSchema = z.object(employeeFields);
export const updateEmployeeSchema = createEmployeeSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, 'At least one employee field is required');

export const listEmployeesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const attendanceSchema = z.object({
  date: z.iso.date(),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'REMOTE']),
  checkIn: z.iso.datetime().nullable().optional(),
  checkOut: z.iso.datetime().nullable().optional(),
  overtimeHours: z.number().finite().min(0).max(24).default(0),
  overtimePay: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  notes: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
}).refine((value) => !value.checkIn || !value.checkOut || value.checkOut >= value.checkIn, {
  message: 'Check-out must be after check-in',
  path: ['checkOut'],
});

export const leaveSchema = z.object({
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  reason: z.string().trim().min(2).max(500),
}).refine((value) => value.endDate >= value.startDate, {
  message: 'Leave end date cannot be before its start date',
  path: ['endDate'],
});

export const updateLeaveSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
}).strict();

export const salaryPaymentSchema = z.object({
  periodMonth: z.number().int().min(1).max(12),
  periodYear: z.number().int().min(2000).max(2200),
  amount: z.number().finite().min(0).max(9_999_999_999.99),
  overtimePay: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  paidAt: z.iso.date(),
  note: z.string().trim().max(500).nullable().optional().transform((value) => value || null),
});

export const employeeIdSchema = z.string().min(1).max(64);
export const recordIdSchema = z.string().min(1).max(64);
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type AttendanceInput = z.infer<typeof attendanceSchema>;
export type LeaveInput = z.infer<typeof leaveSchema>;
export type SalaryPaymentInput = z.infer<typeof salaryPaymentSchema>;
