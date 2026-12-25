import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from '../validators/transaction';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function dateBounds(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }
  const before = to ? new Date(`${to}T00:00:00.000Z`) : undefined;
  before?.setUTCDate(before.getUTCDate() + 1);
  return {
    ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
    ...(before ? { lt: before } : {}),
  };
}

async function assertCustomerBelongsToBusiness(businessId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
    select: { id: true },
  });
  if (!customer) {
    throw httpError('Selected customer was not found in this business', 400);
  }
}

export async function listTransactions(businessId: string, query: ListTransactionsQuery) {
  const dates = dateBounds(query.from, query.to);
  const where: Prisma.TransactionWhereInput = {
    businessId,
    ...(query.type ? { type: query.type } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(dates ? { transactionDate: dates } : {}),
    ...(query.search
      ? {
          OR: [
            { category: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { customer: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
  const summaryWhere: Prisma.TransactionWhereInput = {
    businessId,
    ...(query.category ? { category: query.category } : {}),
    ...(dates ? { transactionDate: dates } : {}),
  };
  const orderBy =
    query.sortBy === 'amount'
      ? { amount: query.sortOrder }
      : query.sortBy === 'category'
        ? { category: query.sortOrder }
        : { transactionDate: query.sortOrder };

  const [transactions, total, income, expenses, categories] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: { customer: { select: { id: true, name: true } } },
      orderBy: [orderBy, { id: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.aggregate({
      where: { ...summaryWhere, type: 'INCOME' },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { ...summaryWhere, type: 'EXPENSE' },
      _sum: { amount: true },
    }),
    prisma.transaction.findMany({
      where: { businessId },
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    }),
  ]);
  const totalIncome = Number(income._sum.amount ?? 0);
  const totalExpenses = Number(expenses._sum.amount ?? 0);

  return {
    transactions,
    categories: categories.map(({ category }) => category),
    summary: { totalIncome, totalExpenses, net: totalIncome - totalExpenses },
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getTransaction(businessId: string, transactionId: string) {
  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, businessId },
    include: { customer: { select: { id: true, name: true } } },
  });
  if (!transaction) {
    throw httpError('Transaction not found', 404);
  }
  return transaction;
}

export async function createTransaction(businessId: string, input: CreateTransactionInput) {
  if (input.customerId) {
    await assertCustomerBelongsToBusiness(businessId, input.customerId);
  }

  const { transactionDate, ...details } = input;
  return prisma.transaction.create({
    data: {
      ...details,
      businessId,
      transactionDate: new Date(`${transactionDate}T00:00:00.000Z`),
    },
    include: { customer: { select: { id: true, name: true } } },
  });
}

export async function updateTransaction(
  businessId: string,
  transactionId: string,
  input: UpdateTransactionInput,
) {
  if (input.customerId) {
    await assertCustomerBelongsToBusiness(businessId, input.customerId);
  }

  const { transactionDate, ...details } = input;
  const result = await prisma.transaction.updateMany({
    where: { id: transactionId, businessId },
    data: {
      ...details,
      ...(transactionDate
        ? { transactionDate: new Date(`${transactionDate}T00:00:00.000Z`) }
        : {}),
    },
  });
  if (result.count === 0) {
    throw httpError('Transaction not found', 404);
  }
  return getTransaction(businessId, transactionId);
}

export async function deleteTransaction(businessId: string, transactionId: string) {
  const result = await prisma.transaction.deleteMany({
    where: { id: transactionId, businessId },
  });
  if (result.count === 0) {
    throw httpError('Transaction not found', 404);
  }
}
