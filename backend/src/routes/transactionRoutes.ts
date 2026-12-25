import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController';
import { authenticate, requirePermission } from '../middleware/auth';

export const transactionRoutes = Router({ mergeParams: true });

transactionRoutes.use(authenticate);
transactionRoutes.get('/', requirePermission('transactions:read'), listTransactions);
transactionRoutes.post('/', requirePermission('transactions:write'), createTransaction);
transactionRoutes.get('/:transactionId', requirePermission('transactions:read'), getTransaction);
transactionRoutes.patch('/:transactionId', requirePermission('transactions:write'), updateTransaction);
transactionRoutes.delete('/:transactionId', requirePermission('transactions:write'), deleteTransaction);
