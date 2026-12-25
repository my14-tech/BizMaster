export function getDueDateIndicator(
  dueDate: string | null,
  balance: number,
  today = new Date().toISOString().slice(0, 10),
) {
  if (!dueDate || balance <= 0) return null
  const date = dueDate.slice(0, 10)
  const daysUntil = Math.floor(
    (new Date(`${date}T00:00:00.000Z`).getTime() - new Date(`${today}T00:00:00.000Z`).getTime()) / 86_400_000,
  )
  if (daysUntil < 0) return { label: 'Overdue', tone: 'text-red-700' }
  if (daysUntil === 0) return { label: 'Due today', tone: 'text-amber-700' }
  if (daysUntil <= 7) return { label: `Due in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`, tone: 'text-blue-700' }
  return null
}
