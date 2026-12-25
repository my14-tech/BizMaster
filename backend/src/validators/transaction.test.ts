import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTransactionSchema, listTransactionsQuerySchema } from './transaction';

test('transaction input requires a positive amount and normalizes optional links', () => {
  const transaction = createTransactionSchema.parse({
    type: 'EXPENSE',
    amount: 125.5,
    category: 'Office supplies',
    transactionDate: '2026-12-15',
  });

  assert.equal(transaction.customerId, null);
  assert.equal(transaction.description, null);
  assert.equal(createTransactionSchema.safeParse({
    ...transaction,
    amount: 0,
  }).success, false);
});

test('transaction date filters are inclusive and cannot be reversed', () => {
  assert.equal(
    listTransactionsQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-31' }).success,
    true,
  );
  assert.equal(
    listTransactionsQuerySchema.safeParse({ from: '2026-12-31', to: '2026-12-01' }).success,
    false,
  );
});
