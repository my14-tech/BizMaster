import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createTransaction as createTransactionService,
  deleteTransaction as deleteTransactionService,
  getTransaction as getTransactionService,
  listTransactions as listTransactionsService,
  updateTransaction as updateTransactionService,
} from '../services/transactionService';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionIdSchema,
  updateTransactionSchema,
} from '../validators/transaction';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) {
    throw Object.assign(new Error('Business membership is required'), { status: 403 });
  }
  return businessId;
}

function getTransactionId(req: AuthRequest) {
  const transactionId = Array.isArray(req.params.transactionId)
    ? req.params.transactionId[0]
    : req.params.transactionId;
  return transactionIdSchema.parse(transactionId);
}

export async function listTransactions(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const query = listTransactionsQuerySchema.parse(req.query);
    const data = await listTransactionsService(getBusinessId(req), query);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getTransaction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const transaction = await getTransactionService(getBusinessId(req), getTransactionId(req));
    res.json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function createTransaction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = createTransactionSchema.parse(req.body);
    const transaction = await createTransactionService(getBusinessId(req), input);
    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function updateTransaction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = updateTransactionSchema.parse(req.body);
    const transaction = await updateTransactionService(
      getBusinessId(req),
      getTransactionId(req),
      input,
    );
    res.json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
}

export async function deleteTransaction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const transactionId = getTransactionId(req);
    await deleteTransactionService(getBusinessId(req), transactionId);
    res.json({ success: true, data: { id: transactionId } });
  } catch (error) {
    next(error);
  }
}
