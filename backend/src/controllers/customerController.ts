import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createCustomer as createCustomerService,
  deleteCustomer as deleteCustomerService,
  getCustomer as getCustomerService,
  listCustomers as listCustomersService,
  updateCustomer as updateCustomerService,
} from '../services/customerService';
import {
  createCustomerSchema,
  customerIdSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from '../validators/customer';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) {
    throw Object.assign(new Error('Business membership is required'), { status: 403 });
  }
  return businessId;
}

function getCustomerId(req: AuthRequest) {
  const customerId = Array.isArray(req.params.customerId)
    ? req.params.customerId[0]
    : req.params.customerId;
  return customerIdSchema.parse(customerId);
}

export async function listCustomers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const query = listCustomersQuerySchema.parse(req.query);
    const data = await listCustomersService(getBusinessId(req), query);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getCustomer(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const customer = await getCustomerService(getBusinessId(req), getCustomerId(req));
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function createCustomer(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = createCustomerSchema.parse(req.body);
    const customer = await createCustomerService(getBusinessId(req), input);
    res.status(201).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function updateCustomer(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = updateCustomerSchema.parse(req.body);
    const customer = await updateCustomerService(
      getBusinessId(req),
      getCustomerId(req),
      input,
    );
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function deleteCustomer(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const customerId = getCustomerId(req);
    await deleteCustomerService(getBusinessId(req), customerId);
    res.json({ success: true, data: { id: customerId } });
  } catch (error) {
    next(error);
  }
}
