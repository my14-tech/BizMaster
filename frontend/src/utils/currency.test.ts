import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCompactCurrency, formatCurrency } from './currency'

test('shared formatter changes currency display without changing monetary magnitude', () => {
  const usd = formatCurrency(1234.56, 'USD')
  const eur = formatCurrency(1234.56, 'EUR')

  assert.match(usd, /\$1,234\.56/)
  assert.match(eur, /€1,234\.56/)
  assert.notEqual(usd, eur)
  assert.match(formatCompactCurrency(1234.56, 'USD'), /\$/)
  assert.match(formatCompactCurrency(1234.56, 'EUR'), /€/)
})
