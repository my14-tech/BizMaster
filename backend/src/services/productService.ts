import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type {
  CreateProductInput,
  ListProductsQuery,
  StockAdjustmentInput,
  UpdateProductInput,
} from '../validators/product';

const MAX_STOCK = 2_147_483_647;

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function listProducts(businessId: string, query: ListProductsQuery) {
  const where: Prisma.ProductWhereInput = { businessId };
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { sku: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.category) {
    where.category = query.category;
  }

  const [products, summaryProducts, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ name: 'asc' }, { sku: 'asc' }],
    }),
    prisma.product.findMany({
      where: { businessId },
      select: { quantity: true, lowStockThreshold: true },
    }),
    prisma.product.findMany({
      where: { businessId },
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    }),
  ]);

  return {
    products,
    categories: categories.map(({ category }) => category),
    summary: {
      totalProducts: summaryProducts.length,
      totalStock: summaryProducts.reduce((total, product) => total + product.quantity, 0),
      lowStockProducts: summaryProducts.filter(
        (product) => product.quantity <= product.lowStockThreshold,
      ).length,
    },
  };
}

export async function getProduct(businessId: string, productId: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, businessId } });
  if (!product) {
    throw httpError('Product not found', 404);
  }
  return product;
}

export async function createProduct(businessId: string, input: CreateProductInput) {
  try {
    return await prisma.product.create({
      data: { ...input, businessId },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw httpError('A product with this SKU already exists for this business', 409);
    }
    throw error;
  }
}

export async function updateProduct(
  businessId: string,
  productId: string,
  input: UpdateProductInput,
) {
  try {
    const result = await prisma.product.updateMany({
      where: { id: productId, businessId },
      data: input,
    });
    if (result.count === 0) {
      throw httpError('Product not found', 404);
    }
    return getProduct(businessId, productId);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw httpError('A product with this SKU already exists for this business', 409);
    }
    throw error;
  }
}

export async function deleteProduct(businessId: string, productId: string) {
  const result = await prisma.product.deleteMany({ where: { id: productId, businessId } });
  if (result.count === 0) {
    throw httpError('Product not found', 404);
  }
}

export async function adjustStock(
  businessId: string,
  productId: string,
  adjustment: StockAdjustmentInput,
) {
  return prisma.$transaction(async (transaction) => {
    const product = await transaction.product.findFirst({
      where: { id: productId, businessId },
      select: { id: true },
    });
    if (!product) {
      throw httpError('Product not found', 404);
    }

    const settings = await transaction.businessSettings.findUnique({
      where: { businessId },
      select: { allowNegativeStock: true },
    });
    const isStockIn = adjustment.type === 'STOCK_IN';
    const result = await transaction.product.updateMany({
      where: {
        id: productId,
        businessId,
        ...(isStockIn
          ? { quantity: { lte: MAX_STOCK - adjustment.quantity } }
          : settings?.allowNegativeStock
            ? {}
            : { quantity: { gte: adjustment.quantity } }),
      },
      data: {
        quantity: isStockIn
          ? { increment: adjustment.quantity }
          : { decrement: adjustment.quantity },
      },
    });

    if (result.count === 0) {
      throw httpError(
        isStockIn ? 'Stock quantity exceeds the supported limit' : 'Insufficient stock',
        409,
      );
    }

    return transaction.product.findFirstOrThrow({
      where: { id: productId, businessId },
    });
  });
}
