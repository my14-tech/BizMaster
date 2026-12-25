import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { prisma } from '../config/prisma'
import { getDashboard } from './dashboardService'
import { createInvoice, recordInvoicePayment } from './invoiceService'
import { getPurchaseReminders, createPurchase, listPurchases, recordPurchasePayment } from './purchaseService'
import { getReceivableReminders, listReceivables } from './receivableService'
import { getBusinessSettings, updateBusinessSettings } from './settingsService'

const enabled = process.env.BIZMANAGER_DB_INTEGRATION_TESTS === '1'

function dateOffset(days: number) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

test('database flows persist payments, balances, reminders, supplier history and currency', {
  skip: !enabled,
}, async () => {
  const suffix = randomUUID()
  let businessId: string | undefined
  let userId: string | undefined

  try {
    const role = await prisma.role.upsert({
      where: { name: 'OWNER' },
      update: {},
      create: { name: 'OWNER', description: 'Full access to the business' },
    })
    const user = await prisma.user.create({
      data: {
        name: 'Database integration test',
        email: `integration-${suffix}@example.test`,
        passwordHash: 'integration-test-only',
      },
    })
    userId = user.id
    const business = await prisma.business.create({
      data: {
        name: `Integration test ${suffix}`,
        category: 'Testing',
        ownerName: 'Integration test',
        phone: '0000000000',
        email: `business-${suffix}@example.test`,
        address: 'Test fixture',
        settings: { create: { currency: 'INR' } },
      },
    })
    businessId = business.id
    await prisma.businessMember.create({
      data: { businessId, userId, roleId: role.id },
    })
    const [customer, supplier, product] = await prisma.$transaction([
      prisma.customer.create({ data: { businessId, name: 'Fixture customer' } }),
      prisma.supplier.create({ data: { businessId, name: 'Fixture supplier' } }),
      prisma.product.create({
        data: {
          businessId,
          name: 'Fixture product',
          sku: `fixture-${suffix}`,
          category: 'Testing',
          purchasePrice: 20,
          sellingPrice: 100,
          quantity: 100,
        },
      }),
    ])

    const paidInvoice = await createInvoice(businessId, {
      customerId: customer.id,
      issueDate: dateOffset(0),
      dueDate: dateOffset(7),
      discount: 0,
      initialPayment: 0,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 1 }],
    })
    const partialInvoice = await recordInvoicePayment(businessId, paidInvoice.id, {
      amount: 40,
      method: 'CASH',
      paymentDate: dateOffset(0),
      note: null,
    })
    assert.equal(Number(partialInvoice.amountPaid), 40)
    assert.equal(partialInvoice.status, 'PARTIALLY_PAID')
    const fullInvoice = await recordInvoicePayment(businessId, paidInvoice.id, {
      amount: 60,
      method: 'BANK_TRANSFER',
      paymentDate: dateOffset(0),
      note: null,
    })
    assert.equal(Number(fullInvoice.amountPaid), 100)
    assert.equal(fullInvoice.status, 'PAID')

    const overdueInvoice = await createInvoice(businessId, {
      customerId: customer.id,
      issueDate: dateOffset(-30),
      dueDate: dateOffset(-2),
      discount: 0,
      initialPayment: 0,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 1 }],
    })
    const upcomingInvoice = await createInvoice(businessId, {
      customerId: customer.id,
      issueDate: dateOffset(0),
      dueDate: dateOffset(3),
      discount: 0,
      initialPayment: 0,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 1 }],
    })
    const receivables = await listReceivables(businessId, { page: 1, pageSize: 20 })
    assert.equal(receivables.receivables.find(({ id }) => id === paidInvoice.id)?.balance, 0)
    assert.equal(receivables.receivables.find(({ id }) => id === overdueInvoice.id)?.displayStatus, 'OVERDUE')
    assert.equal(receivables.receivables.find(({ id }) => id === upcomingInvoice.id)?.balance, 100)

    const partialPurchase = await createPurchase(businessId, {
      supplierId: supplier.id,
      purchaseDate: dateOffset(-30),
      dueDate: dateOffset(-2),
      initialPayment: 30,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 2, unitCost: 30 }],
    })
    const purchaseAfterPartial = await recordPurchasePayment(businessId, partialPurchase.id, {
      amount: 20,
      method: 'CASH',
      paymentDate: dateOffset(0),
      note: null,
    })
    assert.equal(Number(purchaseAfterPartial.amountPaid), 50)
    assert.equal(purchaseAfterPartial.balance, 10)
    assert.equal(purchaseAfterPartial.displayStatus, 'OVERDUE')
    const purchaseAfterFull = await recordPurchasePayment(businessId, partialPurchase.id, {
      amount: 10,
      method: 'BANK_TRANSFER',
      paymentDate: dateOffset(0),
      note: null,
    })
    assert.equal(purchaseAfterFull.balance, 0)
    assert.equal(purchaseAfterFull.displayStatus, 'PAID')

    const overduePurchase = await createPurchase(businessId, {
      supplierId: supplier.id,
      purchaseDate: dateOffset(-20),
      dueDate: dateOffset(-1),
      initialPayment: 0,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 1, unitCost: 40 }],
    })
    const upcomingPurchase = await createPurchase(businessId, {
      supplierId: supplier.id,
      purchaseDate: dateOffset(0),
      dueDate: dateOffset(4),
      initialPayment: 0,
      paymentMethod: 'CASH',
      notes: null,
      items: [{ productId: product.id, quantity: 3, unitCost: 10 }],
    })
    const supplierHistory = await listPurchases(businessId, { page: 1, pageSize: 20 }, supplier.id)
    const historyRecord = supplierHistory.purchases.find(({ id }) => id === upcomingPurchase.id)
    assert.equal(historyRecord?.items?.[0]?.productName, 'Fixture product')
    assert.equal(historyRecord?.items?.[0]?.quantity, 3)
    assert.equal(Number(historyRecord?.totalAmount), 30)

    const receivableReminders = await getReceivableReminders(businessId)
    assert.equal(receivableReminders.some(({ id, status }) => id === overdueInvoice.id && status === 'OVERDUE'), true)
    assert.equal(receivableReminders.some(({ id, status }) => id === upcomingInvoice.id && status === 'UPCOMING'), true)
    const payableReminders = await getPurchaseReminders(businessId)
    assert.equal(payableReminders.some(({ id, status }) => id === overduePurchase.id && status === 'OVERDUE'), true)
    assert.equal(payableReminders.some(({ id, status }) => id === upcomingPurchase.id && status === 'UPCOMING'), true)
    const dashboard = await getDashboard(businessId)
    const reminderKeys = dashboard.reminders.map(({ type, id }) => `${type}:${id}`)
    assert.equal(new Set(reminderKeys).size, reminderKeys.length)

    const invoiceTotalBeforeCurrencyChange = Number((await prisma.invoice.findUniqueOrThrow({
      where: { id: paidInvoice.id },
      select: { totalAmount: true },
    })).totalAmount)
    await updateBusinessSettings(businessId, { currency: 'USD' })
    assert.equal((await getBusinessSettings(businessId)).currency, 'USD')
    assert.equal(Number((await prisma.invoice.findUniqueOrThrow({
      where: { id: paidInvoice.id },
      select: { totalAmount: true },
    })).totalAmount), invoiceTotalBeforeCurrencyChange)
  } finally {
    if (businessId) {
      await prisma.$transaction(async (transaction) => {
        await transaction.purchasePayment.deleteMany({ where: { businessId } })
        await transaction.purchaseItem.deleteMany({ where: { businessId } })
        await transaction.purchase.deleteMany({ where: { businessId } })
        await transaction.invoicePayment.deleteMany({ where: { businessId } })
        await transaction.invoiceItem.deleteMany({ where: { businessId } })
        await transaction.invoice.deleteMany({ where: { businessId } })
        await transaction.transaction.deleteMany({ where: { businessId } })
        await transaction.product.deleteMany({ where: { businessId } })
        await transaction.supplier.deleteMany({ where: { businessId } })
        await transaction.customer.deleteMany({ where: { businessId } })
        await transaction.auditLog.deleteMany({ where: { businessId } })
        await transaction.businessSettings.deleteMany({ where: { businessId } })
        await transaction.businessMember.deleteMany({ where: { businessId } })
        await transaction.business.delete({ where: { id: businessId } })
        if (userId) await transaction.user.delete({ where: { id: userId } })
      })
    } else if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } })
    }
    await prisma.$disconnect()
  }
})
