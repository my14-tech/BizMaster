import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  adjustStock as adjustStockService,
  createProduct as createProductService,
  deleteProduct as deleteProductService,
  getProduct as getProductService,
  listProducts as listProductsService,
  updateProduct as updateProductService,
} from '../services/productService';
import {
  createProductSchema,
  listProductsQuerySchema,
  productIdSchema,
  stockAdjustmentSchema,
  updateProductSchema,
} from '../validators/product';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) {
    throw Object.assign(new Error('Business membership is required'), { status: 403 });
  }
  return businessId;
}

function getProductId(req: AuthRequest) {
  const productId = Array.isArray(req.params.productId)
    ? req.params.productId[0]
    : req.params.productId;
  return productIdSchema.parse(productId);
}

export async function listProducts(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const query = listProductsQuerySchema.parse(req.query);
    const data = await listProductsService(getBusinessId(req), query);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const product = await getProductService(getBusinessId(req), getProductId(req));
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function createProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = createProductSchema.parse(req.body);
    const product = await createProductService(getBusinessId(req), input);
    res.status(201).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function updateProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = updateProductSchema.parse(req.body);
    const product = await updateProductService(getBusinessId(req), getProductId(req), input);
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

export async function deleteProduct(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const productId = getProductId(req);
    await deleteProductService(getBusinessId(req), productId);
    res.json({ success: true, data: { id: productId } });
  } catch (error) {
    next(error);
  }
}

export async function adjustStock(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = stockAdjustmentSchema.parse(req.body);
    const product = await adjustStockService(getBusinessId(req), getProductId(req), input);
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}
