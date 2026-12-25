export type MoneyValue = number | string | { toNumber: () => number }
export type ObligationStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE'
export type ReminderStatus = 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING'

export function toCents(value: MoneyValue) {
  const amount = typeof value === 'number'
    ? value
    : typeof value === 'string'
      ? Number(value)
      : value.toNumber()
  return Math.round(amount * 100)
}

export function fromCents(value: number) {
  return value / 100
}

export function getOutstandingCents(totalCents: number, paidCents: number) {
  return Math.max(0, totalCents - paidCents)
}

export function getStoredPaymentStatus(paidCents: number, totalCents: number) {
  if (paidCents >= totalCents) return 'PAID' as const
  if (paidCents > 0) return 'PARTIALLY_PAID' as const
  return 'UNPAID' as const
}

function dateKey(value: Date | string) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value
}

export function getObligationStatus(
  totalCents: number,
  paidCents: number,
  dueDate: Date | string | null,
  today: string,
): ObligationStatus {
  if (getOutstandingCents(totalCents, paidCents) === 0) return 'PAID'
  if (dueDate && dateKey(dueDate) < today) return 'OVERDUE'
  return paidCents > 0 ? 'PARTIALLY_PAID' : 'PENDING'
}

export function getReminderStatus(
  balanceCents: number,
  dueDate: Date | string | null,
  today: string,
  daysAhead = 7,
): ReminderStatus | null {
  if (balanceCents <= 0 || !dueDate) return null
  const due = new Date(`${dateKey(dueDate)}T00:00:00.000Z`)
  const start = new Date(`${today}T00:00:00.000Z`)
  const daysUntilDue = Math.floor((due.getTime() - start.getTime()) / 86_400_000)
  if (daysUntilDue < 0) return 'OVERDUE'
  if (daysUntilDue === 0) return 'DUE_TODAY'
  return daysUntilDue <= daysAhead ? 'UPCOMING' : null
}
