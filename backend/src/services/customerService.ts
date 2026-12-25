import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { CreateCustomerInput, ListCustomersQuery, UpdateCustomerInput } from '../validators/customer';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listCustomers(businessId: string, query: ListCustomersQuery) {
  const where: Prisma.CustomerWhereInput = { businessId };
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { phone: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [customers, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    customers,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getCustomer(businessId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({ where: { id: customerId, businessId } });
  if (!customer) {
    throw httpError('Customer not found', 404);
  }
  return customer;
}

export async function createCustomer(businessId: string, input: CreateCustomerInput) {
  return prisma.customer.create({ data: { ...input, businessId } });
}

export async function updateCustomer(
  businessId: string,
  customerId: string,
  input: UpdateCustomerInput,
) {
  const result = await prisma.customer.updateMany({
    where: { id: customerId, businessId },
    data: input,
  });
  if (result.count === 0) {
    throw httpError('Customer not found', 404);
  }
  return getCustomer(businessId, customerId);
}

export async function deleteCustomer(businessId: string, customerId: string) {
  await prisma.$transaction(async (transaction) => {
    const result = await transaction.customer.findFirst({
      where: { id: customerId, businessId },
      select: { id: true },
    });
    if (!result) {
      throw httpError('Customer not found', 404);
    }

    await transaction.transaction.updateMany({
      where: { businessId, customerId },
      data: { customerId: null },
    });
    await transaction.invoice.updateMany({
      where: { businessId, customerId },
      data: { customerId: null },
    });
    await transaction.customer.delete({ where: { id: customerId } });
  });
}
