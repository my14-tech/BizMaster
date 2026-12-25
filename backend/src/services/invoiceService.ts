import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  CreateInvoiceInput,
  ListInvoicesQuery,
  RecordInvoicePaymentInput,
} from '../validators/invoice';
import {
  fromCents,
  getStoredPaymentStatus,
  toCents,
} from './financial';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listInvoices(businessId: string, query: ListInvoicesQuery) {
  const dateFilter: Prisma.DateTimeFilter | undefined =
    query.from || query.to
      ? {
          ...(query.from ? { gte: new Date(`${query.from}T00:00:00.000Z`) } : {}),
          ...(query.to
            ? { lt: new Date(new Date(`${query.to}T00:00:00.000Z`).getTime() + 86_400_000) }
            : {}),
        }
      : undefined;
  const where: Prisma.InvoiceWhereInput = {
    businessId,
    ...(query.status ? { status: query.status } : {}),
    ...(dateFilter ? { issueDate: dateFilter } : {}),
    ...(query.search
      ? {
          OR: [
            { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
            { customerName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [invoices, total] = await prisma.$transaction([
    prisma.invoice.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true } },
        _count: { select: { items: true } },
      },
      orderBy: [{ issueDate: 'desc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.invoice.count({ where }),
  ]);
  return {
    invoices,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getInvoice(businessId: string, invoiceId: string) {
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, businessId },
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true, address: true } },
      items: { orderBy: { id: 'asc' } },
      payments: { orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }] },
    },
  });
  if (!invoice) throw httpError('Invoice not found', 404);
  return invoice;
}

export async function createInvoice(businessId: string, input: CreateInvoiceInput) {
  return prisma.$transaction(async (transaction) => {
    const customer = await transaction.customer.findFirst({
      where: { id: input.customerId, businessId },
      select: { id: true, name: true, phone: true },
    });
    if (!customer) throw httpError('Customer not found in this business', 400);

    const productIds = [...new Set(input.items.map(({ productId }) => productId))];
    const products = await transaction.product.findMany({
      where: { businessId, id: { in: productIds } },
    });
    if (products.length !== productIds.length) {
      throw httpError('One or more selected products were not found in this business', 400);
    }
    const productById = new Map(products.map((product) => [product.id, product]));
    const quantities = new Map<string, number>();
    let subtotalCents = 0;
    const itemData = input.items.map(({ productId, quantity }) => {
      const product = productById.get(productId);
      if (!product) throw httpError('Selected product was not found', 400);
      const unitPriceCents = toCents(product.sellingPrice);
      const lineTotalCents = unitPriceCents * quantity;
      if (!Number.isSafeInteger(lineTotalCents)) {
        throw httpError('Invoice amount exceeds the supported limit', 400);
      }
      subtotalCents += lineTotalCents;
      quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
      return {
        productId,
        productName: product.name,
        sku: product.sku,
        quantity,
        unitPrice: fromCents(unitPriceCents),
        lineTotal: fromCents(lineTotalCents),
      };
    });

    const discountCents = toCents(input.discount);
    const totalCents = subtotalCents - discountCents;
    const paidCents = toCents(input.initialPayment);
    if (subtotalCents > 999_999_999_999 || discountCents > subtotalCents) {
      throw httpError('Discount cannot exceed subtotal and invoice totals must be within the supported limit', 400);
    }
    if (paidCents > totalCents) {
      throw httpError('Initial payment cannot exceed the invoice total', 400);
    }

    const settings = await transaction.businessSettings.findUnique({
      where: { businessId },
      select: { allowNegativeStock: true },
    });
    for (const [productId, quantity] of quantities) {
      const stock = await transaction.product.updateMany({
        where: {
          id: productId,
          businessId,
          ...(settings?.allowNegativeStock ? {} : { quantity: { gte: quantity } }),
        },
        data: { quantity: { decrement: quantity } },
      });
      if (stock.count !== 1) {
        const product = productById.get(productId);
        throw httpError(`Insufficient stock for ${product?.name ?? 'a selected product'}`, 409);
      }
    }

    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const invoice = await transaction.invoice.create({
      data: {
        businessId,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        invoiceNumber,
        status: getStoredPaymentStatus(paidCents, totalCents),
        subtotal: fromCents(subtotalCents),
        discount: fromCents(discountCents),
        totalAmount: fromCents(totalCents),
        amountPaid: fromCents(paidCents),
        issueDate: new Date(`${input.issueDate}T00:00:00.000Z`),
        dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
        notes: input.notes,
        items: { create: itemData },
        ...(paidCents > 0
          ? {
              payments: {
                create: {
                  amount: fromCents(paidCents),
                  method: input.paymentMethod,
                  paymentDate: new Date(`${input.issueDate}T00:00:00.000Z`),
                },
              },
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        items: true,
        payments: true,
      },
    });
    return invoice;
  });
}

export async function recordInvoicePayment(
  businessId: string,
  invoiceId: string,
  input: RecordInvoicePaymentInput,
) {
  return prisma.$transaction(async (transaction) => {
    const invoice = await transaction.invoice.findFirst({
      where: { id: invoiceId, businessId },
      select: { id: true, amountPaid: true, totalAmount: true },
    });
    if (!invoice) throw httpError('Invoice not found', 404);
    const paidCents = toCents(invoice.amountPaid);
    const totalCents = toCents(invoice.totalAmount);
    const paymentCents = toCents(input.amount);
    if (paymentCents > Math.max(0, totalCents - paidCents)) {
      throw httpError('Payment cannot exceed the outstanding invoice balance', 409);
    }

    const updated = await transaction.invoice.updateMany({
      where: {
        id: invoiceId,
        businessId,
        amountPaid: invoice.amountPaid,
      },
      data: {
        amountPaid: { increment: fromCents(paymentCents) },
        status: getStoredPaymentStatus(paidCents + paymentCents, totalCents),
      },
    });
    if (!updated.count) throw httpError('Invoice balance changed; refresh and try again', 409);

    await transaction.invoicePayment.create({
      data: {
        businessId,
        invoiceId,
        amount: fromCents(paymentCents),
        method: input.method,
        paymentDate: new Date(`${input.paymentDate}T00:00:00.000Z`),
        note: input.note,
      },
    });
    return transaction.invoice.findFirstOrThrow({
      where: { id: invoiceId, businessId },
      include: { items: true, payments: { orderBy: { paymentDate: 'desc' } } },
    });
  });
}
