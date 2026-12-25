import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { ArrowUpRight, LoaderCircle, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PaymentDialog, type PaymentFormValues } from '../components/PaymentDialog'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { ObligationStatus, Purchase, PurchaseListData } from '../types/finance'
import { getDueDateIndicator } from '../utils/dueDate'

const formatDate = (value: string) => new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(value))

const statusClass: Record<ObligationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  PARTIALLY_PAID: 'bg-blue-50 text-blue-800',
  PAID: 'bg-emerald-50 text-emerald-800',
  OVERDUE: 'bg-red-50 text-red-800',
}

export function PayablesPage() {
  const { activeBusiness } = useAuth()
  const { formatCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ObligationStatus | ''>('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selected, setSelected] = useState<Purchase | null>(null)
  const [paymentError, setPaymentError] = useState('')
  const path = businessId ? `/businesses/${encodeURIComponent(businessId)}/purchases` : null

  const load = useCallback(async (signal?: AbortSignal, targetPage = page) => {
    if (!path) {
      setPurchases([])
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<PurchaseListData>>(path, {
        params: { search: search.trim() || undefined, status: status || undefined, page: targetPage, pageSize: 20 },
        signal,
      })
      setPurchases(data.data.purchases)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load payables'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [page, path, search, status])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const recordPayment = async (values: PaymentFormValues) => {
    if (!path || !selected) return
    setPaymentError('')
    try {
      await api.post<ApiEnvelope<Purchase>>(`${path}/${encodeURIComponent(selected.id)}/payments`, values)
      setSuccess(`Payment recorded for ${selected.purchaseNumber}.`)
      setSelected(null)
      await load()
    } catch (requestError: unknown) {
      setPaymentError(getApiErrorMessage(requestError, 'Unable to record payable payment'))
    }
  }

  const overdueCount = purchases.filter((item) => item.displayStatus === 'OVERDUE').length

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="dashboard-eyebrow">SUPPLIER PAYMENTS</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Payables</h1><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Purchase balances and payments</p></div>
        <Link to="/purchases" className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Record purchase</Link>
      </header>
      {success && <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}
      {error && <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <div className="dashboard-overview mt-7">
        <div className="dashboard-overview__item"><div className="dashboard-overview__label"><ArrowUpRight size={16} /><span>Outstanding in current page</span></div><p className="dashboard-overview__value">{formatCurrency(purchases.reduce((sum, item) => sum + item.balance, 0))}</p><span className="dashboard-overview__note">Open balance · {total} purchases</span></div>
        <div className="dashboard-overview__item"><div className="dashboard-overview__label"><ArrowUpRight size={16} /><span>Overdue</span></div><p className="dashboard-overview__value">{overdueCount.toLocaleString('en-IN')}</p><span className="dashboard-overview__note">Purchases on this page past due</span></div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="relative block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search supplier or purchase reference" aria-label="Search payables" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" /></label>
        <select value={status} onChange={(event) => { setStatus(event.target.value as ObligationStatus | ''); setPage(1) }} aria-label="Filter payable status" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">All statuses</option><option value="PENDING">Pending</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option><option value="OVERDUE">Overdue</option></select>
      </div>
      <div className="dashboard-panel mt-4 overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Purchase reference</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Balance</th><th className="px-4 py-3">Due date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? <tr><td colSpan={8} className="px-4 py-14 text-center text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading payables…</span></td></tr>
              : purchases.length === 0 ? <tr><td colSpan={8} className="px-4 py-14 text-center text-slate-500">No purchase balances match these filters. Record a purchase to create a payable.</td></tr>
                : purchases.map((item) => <tr key={item.id} className="text-slate-700 hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-medium text-slate-900">{item.supplier?.name ?? item.supplierName}</td><td className="px-4 py-3.5">{item.purchaseNumber}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(item.totalAmount)}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(item.amountPaid)}</td><td className="px-4 py-3.5 text-right font-semibold tabular-nums">{formatCurrency(item.balance)}</td><td className={`px-4 py-3.5 ${item.displayStatus === 'OVERDUE' ? 'font-medium text-red-700' : ''}`}>{item.dueDate ? <>{formatDate(item.dueDate)}{getDueDateIndicator(item.dueDate, item.balance) && <span className={`mt-0.5 block text-xs ${getDueDateIndicator(item.dueDate, item.balance)?.tone}`}>{getDueDateIndicator(item.dueDate, item.balance)?.label}</span>}</> : 'No due date'}</td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass[item.displayStatus]}`}>{item.displayStatus.replace('_', ' ')}</span></td><td className="px-4 py-3.5 text-right">{item.balance > 0 ? <button type="button" onClick={() => { setSelected(item); setPaymentError('') }} className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800">Pay</button> : <span className="text-xs text-slate-400">Settled</span>}</td>
                </tr>)}
          </tbody>
        </table></div>
        {totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} purchases</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
      </div>
      {selected && <PaymentDialog title={`Pay supplier · ${selected.purchaseNumber}`} balance={selected.balance} error={paymentError} onClose={() => setSelected(null)} onSave={recordPayment} />}
    </section>
  )
}
