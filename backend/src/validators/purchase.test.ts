import assert from 'node:assert/strict'
import test from 'node:test'
import { createPurchaseSchema } from './purchase'

const validPurchase = {
  supplierId: 'supplier-a',
  purchaseDate: '2026-12-15',
  dueDate: '2026-12-20',
  initialPayment: 25,
  items: [
    { productId: 'product-a', quantity: 2, unitCost: 10 },
    { productId: 'product-b', quantity: 1, unitCost: 5 },
  ],
}

test('purchase validation accepts separate products and normalizes defaults', () => {
  const parsed = createPurchaseSchema.parse(validPurchase)
  assert.equal(parsed.paymentMethod, 'CASH')
  assert.equal(parsed.initialPayment, 25)
})

test('purchase validation rejects duplicate products and an earlier due date', () => {
  const duplicate = createPurchaseSchema.safeParse({
    ...validPurchase,
    items: [validPurchase.items[0], validPurchase.items[0]],
  })
  assert.equal(duplicate.success, false)

  const invalidDate = createPurchaseSchema.safeParse({
    ...validPurchase,
    dueDate: '2026-12-14',
  })
  assert.equal(invalidDate.success, false)
})
