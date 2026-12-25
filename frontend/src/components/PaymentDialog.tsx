import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import type { PaymentMethod } from '../types/finance'

const paymentSchema = z.object({
  amount: z.number().finite().positive('Enter an amount greater than zero').max(9_999_999_999.99),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER']),
  paymentDate: z.iso.date(),
  note: z.string().trim().max(500),
})

export type PaymentFormValues = z.infer<typeof paymentSchema>

const localToday = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function PaymentDialog({
  title,
  balance,
  error,
  onClose,
  onSave,
}: {
  title: string
  balance: number
  error: string
  onClose: () => void
  onSave: (values: PaymentFormValues) => Promise<void>
}) {
  const { formatCurrency } = useBusinessCurrency()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: balance, method: 'CASH', paymentDate: localToday(), note: '' },
  })

  const save = handleSubmit(async (values) => {
    if (values.amount > balance) {
      setError('amount', { message: 'Payment cannot exceed the outstanding balance' })
      return
    }
    await onSave(values)
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title" className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="border-b border-slate-100 px-5 py-4">
          <h2 id="payment-dialog-title" className="font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">Outstanding balance: {formatCurrency(balance)}</p>
        </header>
        <form onSubmit={save} className="space-y-4 p-5">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <label className="block text-sm font-medium text-slate-700">Payment amount
            <input type="number" step="0.01" min="0.01" max={balance} {...register('amount', { valueAsNumber: true })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5" />
            {errors.amount && <span className="mt-1 block text-xs text-red-600">{errors.amount.message}</span>}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Payment method
              <select {...register('method')} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5">
                {(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER'] as PaymentMethod[]).map((method) => <option key={method} value={method}>{method.replace('_', ' ')}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Payment date
              <input type="date" {...register('paymentDate')} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5" />
              {errors.paymentDate && <span className="mt-1 block text-xs text-red-600">{errors.paymentDate.message}</span>}
            </label>
          </div>
          <label className="block text-sm font-medium text-slate-700">Note
            <input {...register('note')} maxLength={500} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5" />
          </label>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{isSubmitting ? 'Saving…' : 'Record payment'}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}
