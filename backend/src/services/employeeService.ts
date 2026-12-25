import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  AttendanceInput,
  CreateEmployeeInput,
  LeaveInput,
  ListEmployeesQuery,
  SalaryPaymentInput,
  UpdateEmployeeInput,
} from '../validators/employee';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

async function ensureEmployee(businessId: string, employeeId: string) {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, businessId },
    select: { id: true, name: true, salary: true },
  });
  if (!employee) throw httpError('Employee not found', 404);
  return employee;
}

export async function listEmployees(businessId: string, query: ListEmployeesQuery) {
  const where: Prisma.EmployeeWhereInput = {
    businessId,
    ...(query.active ? { isActive: query.active === 'true' } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { position: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [employees, total] = await prisma.$transaction([
    prisma.employee.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.employee.count({ where }),
  ]);
  return {
    employees,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getEmployee(businessId: string, employeeId: string) {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, businessId },
    include: {
      attendance: { orderBy: { date: 'desc' }, take: 30 },
      leaves: { orderBy: { startDate: 'desc' }, take: 30 },
      salaries: { orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }], take: 24 },
    },
  });
  if (!employee) throw httpError('Employee not found', 404);
  return employee;
}

export async function createEmployee(businessId: string, input: CreateEmployeeInput) {
  return prisma.employee.create({
    data: {
      ...input,
      businessId,
      joiningDate: new Date(`${input.joiningDate}T00:00:00.000Z`),
    },
  });
}

export async function updateEmployee(
  businessId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
) {
  const { joiningDate, ...details } = input;
  const result = await prisma.employee.updateMany({
    where: { id: employeeId, businessId },
    data: {
      ...details,
      ...(joiningDate ? { joiningDate: new Date(`${joiningDate}T00:00:00.000Z`) } : {}),
    },
  });
  if (!result.count) throw httpError('Employee not found', 404);
  return prisma.employee.findFirstOrThrow({ where: { id: employeeId, businessId } });
}

export async function listAttendance(businessId: string, employeeId: string) {
  await ensureEmployee(businessId, employeeId);
  return prisma.attendance.findMany({
    where: { businessId, employeeId },
    orderBy: { date: 'desc' },
    take: 100,
  });
}

export async function recordAttendance(
  businessId: string,
  employeeId: string,
  input: AttendanceInput,
) {
  await ensureEmployee(businessId, employeeId);
  const date = new Date(`${input.date}T00:00:00.000Z`);
  const { date: _date, checkIn, checkOut, ...details } = input;
  return prisma.attendance.upsert({
    where: { businessId_employeeId_date: { businessId, employeeId, date } },
    create: {
      ...details,
      businessId,
      employeeId,
      date,
      checkIn: checkIn ? new Date(checkIn) : null,
      checkOut: checkOut ? new Date(checkOut) : null,
    },
    update: {
      ...details,
      checkIn: checkIn ? new Date(checkIn) : null,
      checkOut: checkOut ? new Date(checkOut) : null,
    },
  });
}

export async function listLeaves(businessId: string, employeeId: string) {
  await ensureEmployee(businessId, employeeId);
  return prisma.leave.findMany({
    where: { businessId, employeeId },
    orderBy: { startDate: 'desc' },
    take: 100,
  });
}

export async function requestLeave(businessId: string, employeeId: string, input: LeaveInput) {
  await ensureEmployee(businessId, employeeId);
  return prisma.leave.create({
    data: {
      businessId,
      employeeId,
      startDate: new Date(`${input.startDate}T00:00:00.000Z`),
      endDate: new Date(`${input.endDate}T00:00:00.000Z`),
      reason: input.reason,
    },
  });
}

export async function updateLeaveStatus(
  businessId: string,
  employeeId: string,
  leaveId: string,
  status: 'PENDING' | 'APPROVED' | 'REJECTED',
) {
  const result = await prisma.leave.updateMany({
    where: { id: leaveId, employeeId, businessId },
    data: { status },
  });
  if (!result.count) throw httpError('Leave request not found', 404);
  return prisma.leave.findFirstOrThrow({ where: { id: leaveId, employeeId, businessId } });
}

export async function listSalaryPayments(businessId: string, employeeId: string) {
  await ensureEmployee(businessId, employeeId);
  return prisma.salaryPayment.findMany({
    where: { businessId, employeeId },
    orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
    take: 100,
  });
}

export async function recordSalaryPayment(
  businessId: string,
  employeeId: string,
  input: SalaryPaymentInput,
) {
  const employee = await ensureEmployee(businessId, employeeId);
  try {
    return await prisma.$transaction(async (transaction) => {
      const payment = await transaction.salaryPayment.create({
        data: {
          ...input,
          businessId,
          employeeId,
          paidAt: new Date(`${input.paidAt}T00:00:00.000Z`),
        },
      });
      const total = new Prisma.Decimal(input.amount).add(input.overtimePay);
      if (total.greaterThan(0)) {
        await transaction.transaction.create({
          data: {
            businessId,
            type: 'EXPENSE',
            category: 'Payroll',
            amount: total,
            transactionDate: new Date(`${input.paidAt}T00:00:00.000Z`),
            description: `Salary payment for ${employee.name} (${input.periodMonth}/${input.periodYear})`,
          },
        });
      }
      return payment;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw httpError('A salary payment for this employee and period already exists', 409);
    }
    throw error;
  }
}
