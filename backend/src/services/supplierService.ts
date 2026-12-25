import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  CreateSupplierInput,
  ListSuppliersQuery,
  UpdateSupplierInput,
} from '../validators/supplier';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listSuppliers(businessId: string, query: ListSuppliersQuery) {
  const where: Prisma.SupplierWhereInput = { businessId };
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { phone: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  const [suppliers, total] = await prisma.$transaction([
    prisma.supplier.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.supplier.count({ where }),
  ]);
  return {
    suppliers,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getSupplier(businessId: string, supplierId: string) {
  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, businessId } });
  if (!supplier) throw httpError('Supplier not found', 404);
  return supplier;
}

export async function createSupplier(businessId: string, input: CreateSupplierInput) {
  return prisma.supplier.create({ data: { ...input, businessId } });
}

export async function updateSupplier(
  businessId: string,
  supplierId: string,
  input: UpdateSupplierInput,
) {
  const result = await prisma.supplier.updateMany({
    where: { id: supplierId, businessId },
    data: input,
  });
  if (!result.count) throw httpError('Supplier not found', 404);
  return getSupplier(businessId, supplierId);
}

export async function deleteSupplier(businessId: string, supplierId: string) {
  await prisma.$transaction(async (transaction) => {
    const supplier = await transaction.supplier.findFirst({
      where: { id: supplierId, businessId },
      select: { id: true },
    });
    if (!supplier) throw httpError('Supplier not found', 404);
    const purchaseCount = await transaction.purchase.count({ where: { businessId, supplierId } });
    if (purchaseCount > 0) {
      throw httpError('Supplier cannot be deleted while purchase history is linked to it', 409);
    }
    await transaction.transaction.updateMany({
      where: { businessId, supplierId },
      data: { supplierId: null },
    });
    await transaction.supplier.delete({ where: { id: supplierId } });
  });
}
