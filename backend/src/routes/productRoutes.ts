import { Router } from 'express';
import { adjustStock, createProduct, deleteProduct, getProduct, listProducts, updateProduct } from '../controllers/productController';
import { authenticate, requirePermission } from '../middleware/auth';

export const productRoutes = Router({ mergeParams: true });

productRoutes.use(authenticate);

productRoutes.get('/', requirePermission('products:read'), listProducts);
productRoutes.post('/', requirePermission('products:write'), createProduct);
productRoutes.get('/:productId', requirePermission('products:read'), getProduct);
productRoutes.patch('/:productId', requirePermission('products:write'), updateProduct);
productRoutes.delete('/:productId', requirePermission('products:write'), deleteProduct);
productRoutes.post(
  '/:productId/stock-adjustments',
  requirePermission('inventory:write'),
  adjustStock,
);
