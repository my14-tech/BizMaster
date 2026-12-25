import { Prisma } from '@prisma/client'
import { prisma } from '../config/prisma'
import type { ListReceivablesQuery } from '../validators/receivable'
import {
  fromCents,
  getObligationStatus,
  getOutstandingCents,
  getReminderStatus,
  toCents,
} from './financial'

function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

function dueDateFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) return undefined
  const before = to ? new Date(`${to}T00:00:00.000Z`) : undefined
  before?.setUTCDate(before.getUTCDate() + 1)
  return {
    ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
    ...(before ? { lt: before } : {}),
  }
}

function statusFilter(status: ListReceivablesQuery['status'], today: string): Prisma.InvoiceWhereInput {
  if (status === 'PAID') return { status: 'PAID' }
  if (status === 'OVERDUE') {
    return { status: { not: 'PAID' }, dueDate: { lt: new Date(`${today}T00:00:00.000Z`) } }
  }
  if (status === 'PENDING') {
    return {
      status: 'UNPAID',
      OR: [{ dueDate: null }, { dueDate: { gte: new Date(`${today}T00:00:00.000Z`) } }],
    }
  }
  if (status === 'PARTIALLY_PAID') {
    return {
      status: 'PARTIALLY_PAID',
      OR: [{ dueDate: null }, { dueDate: { gte: new Date(`${today}T00:00:00.000Z`) } }],
    }
  }
  return {}
}

export async function listReceivables(businessId: string, query: ListReceivablesQuery) {
  const today = todayUtc()
  const dueRange = dueDateFilter(query.dueFrom, query.dueTo)
  const filters: Prisma.InvoiceWhereInput[] = []
  if (query.search) {
    filters.push({
          OR: [
            { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
            { customerName: { contains: query.search, mode: 'insensitive' } },
          ],
    })
  }
  if (dueRange) filters.push({ dueDate: dueRange })
  if (query.status) filters.push(statusFilter(query.status, today))
  const where: Prisma.InvoiceWhereInput = { businessId, AND: filters }
  const [invoices, total] = await prisma.$transaction([
    prisma.invoice.findMany({
      where,
      include: { customer: { select: { id: true, name: true } } },
      orderBy: [{ dueDate: 'asc' }, { issueDate: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.invoice.count({ where }),
  ])
  return {
    receivables: invoices.map((invoice) => {
      const totalCents = toCents(invoice.totalAmount)
      const paidCents = toCents(invoice.amountPaid)
      return {
        ...invoice,
        balance: fromCents(getOutstandingCents(totalCents, paidCents)),
        displayStatus: getObligationStatus(totalCents, paidCents, invoice.dueDate, today),
      }
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  }
}

export async function getReceivableReminders(businessId: string, daysAhead = 7) {
  const today = todayUtc()
  const end = new Date(`${today}T00:00:00.000Z`)
  end.setUTCDate(end.getUTCDate() + daysAhead)
  const invoices = await prisma.invoice.findMany({
    where: {
      businessId,
      status: { not: 'PAID' },
      dueDate: { lte: end },
    },
    select: {
      id: true,
      invoiceNumber: true,
      customerName: true,
      totalAmount: true,
      amountPaid: true,
      dueDate: true,
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
  })
  const reminders = new Map<string, {
    id: string
    type: 'RECEIVABLE'
    reference: string
    partyName: string
    totalAmount: number
    paidAmount: number
    balance: number
    dueDate: Date
    status: 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING'
  }>()
  for (const invoice of invoices) {
    if (!invoice.dueDate) continue
    const balanceCents = getOutstandingCents(toCents(invoice.totalAmount), toCents(invoice.amountPaid))
    const status = getReminderStatus(balanceCents, invoice.dueDate, today, daysAhead)
    if (!status) continue
    reminders.set(`RECEIVABLE:${invoice.id}`, {
      id: invoice.id,
      type: 'RECEIVABLE',
      reference: invoice.invoiceNumber,
      partyName: invoice.customerName,
      totalAmount: Number(invoice.totalAmount),
      paidAmount: Number(invoice.amountPaid),
      balance: fromCents(balanceCents),
      dueDate: invoice.dueDate,
      status,
    })
  }
  return [...reminders.values()]
}
