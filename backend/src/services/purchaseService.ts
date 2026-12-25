import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../config/prisma'
import type {
  CreatePurchaseInput,
  ListPurchasesQuery,
  RecordPurchasePaymentInput,
} from '../validators/purchase'
import {
  fromCents,
  getObligationStatus,
  getOutstandingCents,
  getReminderStatus,
  getStoredPaymentStatus,
  toCents,
} from './financial'

const MAX_AMOUNT_CENTS = 999_999_999_999

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status })
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

function dateFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) return undefined
  const before = to ? new Date(`${to}T00:00:00.000Z`) : undefined
  before?.setUTCDate(before.getUTCDate() + 1)
  return {
    ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
    ...(before ? { lt: before } : {}),
  }
}

function statusFilter(status: ListPurchasesQuery['status'], today: string): Prisma.PurchaseWhereInput {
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

function withCalculatedBalance<T extends { totalAmount: Prisma.Decimal; amountPaid: Prisma.Decimal; dueDate: Date | null }>(
  purchase: T,
  today: string,
) {
  const totalCents = toCents(purchase.totalAmount)
  const paidCents = toCents(purchase.amountPaid)
  return {
    ...purchase,
    balance: fromCents(getOutstandingCents(totalCents, paidCents)),
    displayStatus: getObligationStatus(totalCents, paidCents, purchase.dueDate, today),
  }
}

export async function listPurchases(
  businessId: string,
  query: ListPurchasesQuery,
  supplierId?: string,
) {
  const today = todayUtc()
  const purchaseDateRange = dateFilter(query.from, query.to)
  const filters: Prisma.PurchaseWhereInput[] = []
  const selectedSupplierId = supplierId ?? query.supplierId
  if (selectedSupplierId) filters.push({ supplierId: selectedSupplierId })
  if (query.search) {
    filters.push({
          OR: [
            { purchaseNumber: { contains: query.search, mode: 'insensitive' } },
            { supplierName: { contains: query.search, mode: 'insensitive' } },
          ],
    })
  }
  if (purchaseDateRange) filters.push({ purchaseDate: purchaseDateRange })
  if (query.status) filters.push(statusFilter(query.status, today))
  const purchasesWhere: Prisma.PurchaseWhereInput = { businessId, AND: filters }
  const [purchases, total] = await prisma.$transaction([
    prisma.purchase.findMany({
      where: purchasesWhere,
      include: {
        supplier: { select: { id: true, name: true } },
        _count: { select: { items: true } },
        ...(supplierId ? { items: { orderBy: { id: 'asc' as const } } } : {}),
      },
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.purchase.count({ where: purchasesWhere }),
  ])
  return {
    purchases: purchases.map((purchase) => withCalculatedBalance(purchase, today)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  }
}

export async function getPurchase(businessId: string, purchaseId: string) {
  const purchase = await prisma.purchase.findFirst({
    where: { id: purchaseId, businessId },
    include: {
      supplier: { select: { id: true, name: true, phone: true, email: true } },
      items: { orderBy: { id: 'asc' } },
      payments: { orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }] },
    },
  })
  if (!purchase) throw httpError('Purchase not found', 404)
  return withCalculatedBalance(purchase, todayUtc())
}

export async function createPurchase(businessId: string, input: CreatePurchaseInput) {
  const items = input.items
  return prisma.$transaction(async (transaction) => {
    const supplier = await transaction.supplier.findFirst({
      where: { id: input.supplierId, businessId },
      select: { id: true, name: true },
    })
    if (!supplier) throw httpError('Supplier not found in this business', 400)

    const productIds = items.map((item) => item.productId)
    const products = await transaction.product.findMany({
      where: { businessId, id: { in: productIds } },
    })
    if (products.length !== productIds.length) {
      throw httpError('One or more selected products were not found in this business', 400)
    }
    const productById = new Map(products.map((product) => [product.id, product]))
    let subtotalCents = 0
    const itemData = items.map((item) => {
      const product = productById.get(item.productId)
      if (!product) throw httpError('Selected product was not found', 400)
      const unitCostCents = toCents(item.unitCost)
      const lineTotalCents = unitCostCents * item.quantity
      if (!Number.isSafeInteger(lineTotalCents)) {
        throw httpError('Purchase amount exceeds the supported limit', 400)
      }
      subtotalCents += lineTotalCents
      return {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantity: item.quantity,
        unitCost: fromCents(unitCostCents),
        lineTotal: fromCents(lineTotalCents),
      }
    })

    const paidCents = toCents(input.initialPayment)
    if (subtotalCents > MAX_AMOUNT_CENTS) {
      throw httpError('Purchase total exceeds the supported limit', 400)
    }
    if (paidCents > subtotalCents) {
      throw httpError('Initial payment cannot exceed the purchase total', 400)
    }
    for (const item of items) {
      const product = productById.get(item.productId)
      if (!product) throw httpError('Selected product was not found', 400)
      const stock = await transaction.product.updateMany({
        where: { id: item.productId, businessId },
        data: {
          quantity: { increment: item.quantity },
          purchasePrice: item.unitCost,
        },
      })
      if (stock.count !== 1) throw httpError('Product stock could not be updated', 409)
    }

    const purchaseNumber = `PUR-${input.purchaseDate.replace(/-/g, '')}-${randomUUID().slice(0, 8).toUpperCase()}`
    const purchase = await transaction.purchase.create({
      data: {
        businessId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        purchaseNumber,
        purchaseDate: new Date(`${input.purchaseDate}T00:00:00.000Z`),
        dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
        notes: input.notes,
        subtotal: fromCents(subtotalCents),
        totalAmount: fromCents(subtotalCents),
        amountPaid: fromCents(paidCents),
        status: getStoredPaymentStatus(paidCents, subtotalCents),
        items: { create: itemData },
        ...(paidCents > 0
          ? {
              payments: {
                create: {
                  amount: fromCents(paidCents),
                  method: input.paymentMethod,
                  paymentDate: new Date(`${input.purchaseDate}T00:00:00.000Z`),
                },
              },
            }
          : {}),
      },
    })
    if (paidCents > 0) {
      await transaction.transaction.create({
        data: {
          businessId,
          supplierId: supplier.id,
          type: 'EXPENSE',
          amount: fromCents(paidCents),
          category: 'Purchases',
          description: `Purchase payment for ${purchaseNumber}`,
          transactionDate: new Date(`${input.purchaseDate}T00:00:00.000Z`),
        },
      })
    }
    return getPurchaseInTransaction(transaction, businessId, purchase.id)
  })
}

async function getPurchaseInTransaction(
  transaction: Prisma.TransactionClient,
  businessId: string,
  purchaseId: string,
) {
  const purchase = await transaction.purchase.findFirstOrThrow({
    where: { id: purchaseId, businessId },
    include: {
      supplier: { select: { id: true, name: true, phone: true, email: true } },
      items: { orderBy: { id: 'asc' } },
      payments: { orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }] },
    },
  })
  return withCalculatedBalance(purchase, todayUtc())
}

export async function recordPurchasePayment(
  businessId: string,
  purchaseId: string,
  input: RecordPurchasePaymentInput,
) {
  return prisma.$transaction(async (transaction) => {
    const purchase = await transaction.purchase.findFirst({
      where: { id: purchaseId, businessId },
      select: { id: true, supplierId: true, purchaseNumber: true, totalAmount: true, amountPaid: true },
    })
    if (!purchase) throw httpError('Purchase not found', 404)
    const paidCents = toCents(purchase.amountPaid)
    const totalCents = toCents(purchase.totalAmount)
    const paymentCents = toCents(input.amount)
    if (paymentCents > getOutstandingCents(totalCents, paidCents)) {
      throw httpError('Payment cannot exceed the outstanding payable balance', 409)
    }
    const nextPaidCents = paidCents + paymentCents
    const updated = await transaction.purchase.updateMany({
      where: { id: purchaseId, businessId, amountPaid: purchase.amountPaid },
      data: {
        amountPaid: fromCents(nextPaidCents),
        status: getStoredPaymentStatus(nextPaidCents, totalCents),
      },
    })
    if (!updated.count) throw httpError('Payable balance changed; refresh and try again', 409)

    const paymentDate = new Date(`${input.paymentDate}T00:00:00.000Z`)
    await transaction.purchasePayment.create({
      data: {
        businessId,
        purchaseId,
        amount: fromCents(paymentCents),
        method: input.method,
        paymentDate,
        note: input.note,
      },
    })
    await transaction.transaction.create({
      data: {
        businessId,
        supplierId: purchase.supplierId,
        type: 'EXPENSE',
        amount: fromCents(paymentCents),
        category: 'Purchases',
        description: `Purchase payment for ${purchase.purchaseNumber}`,
        transactionDate: paymentDate,
      },
    })
    return getPurchaseInTransaction(transaction, businessId, purchaseId)
  })
}

export async function getPurchaseReminders(businessId: string, daysAhead = 7) {
  const today = todayUtc()
  const end = new Date(`${today}T00:00:00.000Z`)
  end.setUTCDate(end.getUTCDate() + daysAhead)
  const purchases = await prisma.purchase.findMany({
    where: {
      businessId,
      status: { not: 'PAID' },
      dueDate: { lte: end },
    },
    select: {
      id: true,
      purchaseNumber: true,
      supplierName: true,
      totalAmount: true,
      amountPaid: true,
      dueDate: true,
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
  })
  const reminders = new Map<string, {
    id: string
    type: 'PAYABLE'
    reference: string
    partyName: string
    totalAmount: number
    paidAmount: number
    balance: number
    dueDate: Date
    status: 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING'
  }>()
  for (const purchase of purchases) {
    if (!purchase.dueDate) continue
    const balanceCents = getOutstandingCents(toCents(purchase.totalAmount), toCents(purchase.amountPaid))
    const status = getReminderStatus(balanceCents, purchase.dueDate, today, daysAhead)
    if (!status) continue
    reminders.set(`PAYABLE:${purchase.id}`, {
      id: purchase.id,
      type: 'PAYABLE',
      reference: purchase.purchaseNumber,
      partyName: purchase.supplierName,
      totalAmount: Number(purchase.totalAmount),
      paidAmount: Number(purchase.amountPaid),
      balance: fromCents(balanceCents),
      dueDate: purchase.dueDate,
      status,
    })
  }
  return [...reminders.values()]
}
