import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createSupplier as createSupplierService,
  deleteSupplier as deleteSupplierService,
  getSupplier as getSupplierService,
  listSuppliers as listSuppliersService,
  updateSupplier as updateSupplierService,
} from '../services/supplierService';
import {
  createSupplierSchema,
  listSuppliersQuerySchema,
  supplierIdSchema,
  updateSupplierSchema,
} from '../validators/supplier';

function getParams(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  const param = req.params.supplierId;
  const supplierId = Array.isArray(param) ? param[0] : param;
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
  return { businessId, supplierId: supplierIdSchema.parse(supplierId) };
}

export async function listSuppliers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const businessId = req.businessMember?.businessId;
    if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
    const data = await listSuppliersService(businessId, listSuppliersQuerySchema.parse(req.query));
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function getSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { businessId, supplierId } = getParams(req);
    res.json({ success: true, data: await getSupplierService(businessId, supplierId) });
  } catch (error) { next(error); }
}

export async function createSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const businessId = req.businessMember?.businessId;
    if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
    const data = await createSupplierService(businessId, createSupplierSchema.parse(req.body));
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function updateSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { businessId, supplierId } = getParams(req);
    const data = await updateSupplierService(
      businessId,
      supplierId,
      updateSupplierSchema.parse(req.body),
    );
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function deleteSupplier(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { businessId, supplierId } = getParams(req);
    await deleteSupplierService(businessId, supplierId);
    res.json({ success: true, data: { id: supplierId } });
  } catch (error) { next(error); }
}
