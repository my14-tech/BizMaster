import { Router } from 'express';
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '../controllers/customerController';
import { authenticate, requirePermission } from '../middleware/auth';

export const customerRoutes = Router({ mergeParams: true });

customerRoutes.use(authenticate);
customerRoutes.get('/', requirePermission('customers:read'), listCustomers);
customerRoutes.post('/', requirePermission('customers:write'), createCustomer);
customerRoutes.get('/:customerId', requirePermission('customers:read'), getCustomer);
customerRoutes.patch('/:customerId', requirePermission('customers:write'), updateCustomer);
customerRoutes.delete('/:customerId', requirePermission('customers:write'), deleteCustomer);
