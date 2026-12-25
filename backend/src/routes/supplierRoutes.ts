import { Router } from 'express';
import {
  createSupplier,
  deleteSupplier,
  getSupplier,
  listSuppliers,
  updateSupplier,
} from '../controllers/supplierController';
import { authenticate, requirePermission } from '../middleware/auth';
import { listSupplierPurchases } from '../controllers/purchaseController';

export const supplierRoutes = Router({ mergeParams: true });

supplierRoutes.use(authenticate);
supplierRoutes.get('/', requirePermission('suppliers:read'), listSuppliers);
supplierRoutes.post('/', requirePermission('suppliers:write'), createSupplier);
supplierRoutes.get('/:supplierId/purchases', requirePermission('suppliers:read'), listSupplierPurchases);
supplierRoutes.get('/:supplierId', requirePermission('suppliers:read'), getSupplier);
supplierRoutes.patch('/:supplierId', requirePermission('suppliers:write'), updateSupplier);
supplierRoutes.delete('/:supplierId', requirePermission('suppliers:write'), deleteSupplier);
