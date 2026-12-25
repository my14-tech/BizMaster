import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { ReportQuery } from '../validators/report';

type TrendTotal = { period: string; total: Prisma.Decimal | null };
type InventoryTotals = {
  totalProducts: number;
  totalUnits: number;
  lowStockProducts: number;
  inventoryValue: Prisma.Decimal | null;
};

function dateRange(query: ReportQuery) {
  return {
    gte: new Date(`${query.from}T00:00:00.000Z`),
    lt: new Date(new Date(`${query.to}T00:00:00.000Z`).getTime() + 86_400_000),
  };
}

export async function getBusinessReport(businessId: string, query: ReportQuery) {
  const range = dateRange(query);
  const dateTrunc = query.period === 'DAILY' ? 'day' : query.period === 'WEEKLY' ? 'week' : 'month';
  const invoiceWhere: Prisma.InvoiceWhereInput = { businessId, issueDate: range };
  const expenseWhere: Prisma.TransactionWhereInput = {
    businessId,
    type: 'EXPENSE',
    transactionDate: range,
  };

  const [sales, expenses, openInvoices, monthlySales, monthlyExpenses, customerGroups, inventory, lowStock] =
    await Promise.all([
      prisma.invoice.aggregate({
        where: invoiceWhere,
        _sum: { totalAmount: true, amountPaid: true },
        _count: { _all: true },
      }),
      prisma.transaction.aggregate({
        where: expenseWhere,
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: { businessId, status: { not: 'PAID' } },
        _sum: { totalAmount: true, amountPaid: true },
      }),
      prisma.$queryRaw<TrendTotal[]>(Prisma.sql`
        SELECT to_char(date_trunc(${dateTrunc}, "issueDate"), 'YYYY-MM-DD') AS period,
               SUM("totalAmount") AS total
        FROM "Invoice"
        WHERE "businessId" = ${businessId}
          AND "issueDate" >= ${range.gte}
          AND "issueDate" < ${range.lt}
        GROUP BY 1
        ORDER BY 1
      `),
      prisma.$queryRaw<TrendTotal[]>(Prisma.sql`
        SELECT to_char(date_trunc(${dateTrunc}, "transactionDate"), 'YYYY-MM-DD') AS period,
               SUM("amount") AS total
        FROM "Transaction"
        WHERE "businessId" = ${businessId}
          AND "type" = 'EXPENSE'::"TransactionType"
          AND "transactionDate" >= ${range.gte}
          AND "transactionDate" < ${range.lt}
        GROUP BY 1
        ORDER BY 1
      `),
      prisma.invoice.groupBy({
        by: ['customerId'],
        where: { ...invoiceWhere, customerId: { not: null } },
        _sum: { totalAmount: true },
        _count: { _all: true },
        orderBy: { _sum: { totalAmount: 'desc' } },
        take: 10,
      }),
      prisma.$queryRaw<InventoryTotals[]>(Prisma.sql`
        SELECT COUNT(*)::int AS "totalProducts",
               COALESCE(SUM("quantity"), 0)::int AS "totalUnits",
               COUNT(*) FILTER (WHERE "quantity" <= "lowStockThreshold")::int AS "lowStockProducts",
               COALESCE(SUM("purchasePrice" * "quantity"), 0) AS "inventoryValue"
        FROM "Product"
        WHERE "businessId" = ${businessId}
      `),
      prisma.$queryRaw<Array<{
        id: string;
        name: string;
        sku: string;
        quantity: number;
        lowStockThreshold: number;
      }>>(Prisma.sql`
        SELECT "id", "name", "sku", "quantity", "lowStockThreshold"
        FROM "Product"
        WHERE "businessId" = ${businessId}
          AND "quantity" <= "lowStockThreshold"
        ORDER BY "quantity" ASC, "name" ASC
        LIMIT 100
      `),
    ]);

  const salesTotal = Number(sales._sum.totalAmount ?? 0);
  const expenseTotal = Number(expenses._sum.amount ?? 0);
  const receivables =
    Number(openInvoices._sum.totalAmount ?? 0) - Number(openInvoices._sum.amountPaid ?? 0);
  const salesByPeriod = new Map(monthlySales.map((row) => [row.period, Number(row.total ?? 0)]));
  const expensesByPeriod = new Map(monthlyExpenses.map((row) => [row.period, Number(row.total ?? 0)]));
  const trend: Array<{ period: string; sales: number; expenses: number }> = [];
  const cursor = new Date(`${query.from}T00:00:00.000Z`);
  const endDate = new Date(`${query.to}T00:00:00.000Z`);
  if (query.period === 'MONTHLY') {
    cursor.setUTCDate(1);
  } else if (query.period === 'WEEKLY') {
    cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  }
  while (cursor <= endDate) {
    const key = query.period === 'MONTHLY'
      ? cursor.toISOString().slice(0, 10)
      : cursor.toISOString().slice(0, 10);
    trend.push({
      period: key,
      sales: salesByPeriod.get(key) ?? 0,
      expenses: expensesByPeriod.get(key) ?? 0,
    });
    if (query.period === 'MONTHLY') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (query.period === 'WEEKLY' ? 7 : 1));
  }

  const customerIds = customerGroups
    .map(({ customerId }) => customerId)
    .filter((id): id is string => id !== null);
  const customerRecords = customerIds.length
    ? await prisma.customer.findMany({
        where: { businessId, id: { in: customerIds } },
        select: { id: true, name: true },
      })
    : [];
  const customerNames = new Map(customerRecords.map(({ id, name }) => [id, name]));
  const inventoryTotals = inventory[0] ?? {
    totalProducts: 0,
    totalUnits: 0,
    lowStockProducts: 0,
    inventoryValue: null,
  };

  return {
    range: query,
    summary: {
      sales: salesTotal,
      expenses: expenseTotal,
      profit: salesTotal - expenseTotal,
      receivables: Math.max(0, receivables),
      invoiceCount: sales._count._all,
      expenseCount: expenses._count._all,
    },
    trend,
    topCustomers: customerGroups
      .filter(({ customerId }) => customerId !== null)
      .map((group) => ({
        customerId: group.customerId!,
        name: customerNames.get(group.customerId!) ?? 'Former customer',
        purchases: Number(group._sum.totalAmount ?? 0),
        invoiceCount: group._count._all,
      })),
    inventory: {
      totalProducts: inventoryTotals.totalProducts,
      totalUnits: inventoryTotals.totalUnits,
      lowStockProducts: inventoryTotals.lowStockProducts,
      valuationAtCost: Number(inventoryTotals.inventoryValue ?? 0),
      lowStock,
    },
  };
}
