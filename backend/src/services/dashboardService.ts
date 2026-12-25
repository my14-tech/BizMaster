import { Prisma } from '@prisma/client'
import { prisma } from '../config/prisma'
import { getPurchaseReminders } from './purchaseService'
import { getReceivableReminders } from './receivableService'

type TrendRow = { period: string; total: Prisma.Decimal | null }
type InventorySummary = {
  totalProducts: number
  totalUnits: number
  lowStockProducts: number
}

export async function getDashboard(businessId: string) {
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1))
  const [sales, expenses, openInvoices, openPurchases, inventory, totalCustomers, salesTrend, expenseTrend, recentTransactions, receivables, payables] =
    await Promise.all([
      prisma.invoice.aggregate({
        where: { businessId, issueDate: { gte: monthStart, lt: tomorrow } },
        _sum: { totalAmount: true },
      }),
      prisma.transaction.aggregate({
        where: { businessId, type: 'EXPENSE', transactionDate: { gte: monthStart, lt: tomorrow } },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: { businessId, status: { not: 'PAID' } },
        _sum: { totalAmount: true, amountPaid: true },
      }),
      prisma.purchase.aggregate({
        where: { businessId, status: { not: 'PAID' } },
        _sum: { totalAmount: true, amountPaid: true },
      }),
      prisma.$queryRaw<InventorySummary[]>(Prisma.sql`
        SELECT COUNT(*)::int AS "totalProducts",
               COALESCE(SUM("quantity"), 0)::int AS "totalUnits",
               COUNT(*) FILTER (WHERE "quantity" <= "lowStockThreshold")::int AS "lowStockProducts"
        FROM "Product"
        WHERE "businessId" = ${businessId}
      `),
      prisma.customer.count({ where: { businessId } }),
      prisma.$queryRaw<TrendRow[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', "issueDate"), 'YYYY-MM') AS period,
               SUM("totalAmount") AS total
        FROM "Invoice"
        WHERE "businessId" = ${businessId}
          AND "issueDate" >= ${trendStart}
          AND "issueDate" < ${tomorrow}
        GROUP BY 1
        ORDER BY 1
      `),
      prisma.$queryRaw<TrendRow[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', "transactionDate"), 'YYYY-MM') AS period,
               SUM("amount") AS total
        FROM "Transaction"
        WHERE "businessId" = ${businessId}
          AND "type" = 'EXPENSE'::"TransactionType"
          AND "transactionDate" >= ${trendStart}
          AND "transactionDate" < ${tomorrow}
        GROUP BY 1
        ORDER BY 1
      `),
      prisma.transaction.findMany({
        where: { businessId },
        select: {
          id: true,
          type: true,
          amount: true,
          category: true,
          description: true,
          transactionDate: true,
          customer: { select: { name: true } },
          supplier: { select: { name: true } },
        },
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        take: 8,
      }),
      getReceivableReminders(businessId),
      getPurchaseReminders(businessId),
    ])

  const salesByMonth = new Map(salesTrend.map((row) => [row.period, Number(row.total ?? 0)]))
  const expensesByMonth = new Map(expenseTrend.map((row) => [row.period, Number(row.total ?? 0)]))
  const trend: Array<{ period: string; sales: number; expenses: number }> = []
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
    const period = date.toISOString().slice(0, 7)
    trend.push({
      period,
      sales: salesByMonth.get(period) ?? 0,
      expenses: expensesByMonth.get(period) ?? 0,
    })
  }
  const reminders = new Map([...receivables, ...payables].map((reminder) => [
    `${reminder.type}:${reminder.id}`,
    reminder,
  ]))
  const inventoryTotals = inventory[0] ?? { totalProducts: 0, totalUnits: 0, lowStockProducts: 0 }
  const salesTotal = Number(sales._sum.totalAmount ?? 0)
  const expensesTotal = Number(expenses._sum.amount ?? 0)

  return {
    asOf: today,
    summary: {
      sales: salesTotal,
      expenses: expensesTotal,
      profit: salesTotal - expensesTotal,
      receivables: Math.max(0, Number(openInvoices._sum.totalAmount ?? 0) - Number(openInvoices._sum.amountPaid ?? 0)),
      payables: Math.max(0, Number(openPurchases._sum.totalAmount ?? 0) - Number(openPurchases._sum.amountPaid ?? 0)),
      totalProducts: inventoryTotals.totalProducts,
      totalUnits: inventoryTotals.totalUnits,
      lowStockProducts: inventoryTotals.lowStockProducts,
      totalCustomers,
    },
    trend,
    recentTransactions,
    reminders: [...reminders.values()].sort((first, second) =>
      first.dueDate.getTime() - second.dueDate.getTime()),
  }
}
