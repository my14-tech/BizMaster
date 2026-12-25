import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getObligationStatus,
  getOutstandingCents,
  getReminderStatus,
  getStoredPaymentStatus,
  toCents,
} from './financial'

test('money balances use rounded cents and never become negative', () => {
  assert.equal(toCents('125.37'), 12537)
  assert.equal(getOutstandingCents(10000, 3750), 6250)
  assert.equal(getOutstandingCents(10000, 12000), 0)
})

test('stored and due-aware statuses distinguish pending, partial, paid and overdue', () => {
  assert.equal(getStoredPaymentStatus(0, 10000), 'UNPAID')
  assert.equal(getStoredPaymentStatus(2500, 10000), 'PARTIALLY_PAID')
  assert.equal(getStoredPaymentStatus(10000, 10000), 'PAID')
  assert.equal(getObligationStatus(10000, 0, '2026-12-14', '2026-12-15'), 'OVERDUE')
  assert.equal(getObligationStatus(10000, 2500, '2026-12-15', '2026-12-15'), 'PARTIALLY_PAID')
  assert.equal(getObligationStatus(10000, 10000, '2026-12-14', '2026-12-15'), 'PAID')
})

test('reminders include overdue, due-today and upcoming balances exactly once per due record', () => {
  assert.equal(getReminderStatus(100, '2026-12-14', '2026-12-15'), 'OVERDUE')
  assert.equal(getReminderStatus(100, '2026-12-15', '2026-12-15'), 'DUE_TODAY')
  assert.equal(getReminderStatus(100, '2026-12-22', '2026-12-15'), 'UPCOMING')
  assert.equal(getReminderStatus(100, '2026-12-23', '2026-12-15'), null)
  assert.equal(getReminderStatus(0, '2026-12-15', '2026-12-15'), null)
  assert.equal(getReminderStatus(100, null, '2026-12-15'), null)
})
