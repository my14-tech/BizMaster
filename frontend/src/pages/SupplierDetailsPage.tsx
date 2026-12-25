import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { ArrowLeft, LoaderCircle, ShoppingCart } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Purchase, PurchaseListData, ObligationStatus } from '../types/finance'
import type { Supplier } from '../types/supplier'

const dateLabel = (value: string) => new Intl.DateTimeFormat('en', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(value))
const statusClass: Record<ObligationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  PARTIALLY_PAID: 'bg-blue-50 text-blue-800',
  PAID: 'bg-emerald-50 text-emerald-800',
  OVERDUE: 'bg-red-50 text-red-800',
}

export function SupplierDetailsPage() {
  const { activeBusiness } = useAuth()
  const { formatCurrency } = useBusinessCurrency()
  const { supplierId } = useParams()
  const businessId = activeBusiness?.id
  const [supplier, setSupplier] = useState<Supplier | null>(null)
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const path = businessId && supplierId
    ? `/businesses/${encodeURIComponent(businessId)}/suppliers/${encodeURIComponent(supplierId)}`
    : null

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!path) {
      setIsLoading(false)
      setError('Select a supplier from the active business.')
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const [supplierResponse, purchaseResponse] = await Promise.all([
        api.get<ApiEnvelope<Supplier>>(path, { signal }),
        api.get<ApiEnvelope<PurchaseListData>>(`${path}/purchases`, {
          params: { page, pageSize: 20 },
          signal,
        }),
      ])
      setSupplier(supplierResponse.data.data)
      setPurchases(purchaseResponse.data.data.purchases)
      setTotal(purchaseResponse.data.data.pagination.total)
      setTotalPages(purchaseResponse.data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load supplier history'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [page, path])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><Link to="/suppliers" className="inline-flex items-center gap-2 text-sm text-blue-700 hover:text-blue-900"><ArrowLeft size={16} /> Suppliers</Link><p className="dashboard-eyebrow mt-4">SUPPLIER DETAILS</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{supplier?.name ?? 'Supplier'}</h1><p className="mt-1 text-sm text-slate-500">{supplier?.phone || 'No phone'} · {supplier?.email || 'No email'}{supplier?.address ? ` · ${supplier.address}` : ''}</p></div>
        {supplier && <Link to={`/purchases?supplierId=${encodeURIComponent(supplier.id)}`} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><ShoppingCart size={16} /> Record purchase</Link>}
      </header>
      {error && <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <article className="dashboard-panel mt-6 overflow-hidden">
        <header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Purchase history</h2><p className="mt-1 text-xs text-slate-500">Recorded receipts, product quantities and payment status</p></div><span className="dashboard-live-status"><span />{total} records</span></header>
        {isLoading ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> Loading purchase history…</div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Purchase date</th><th className="px-4 py-3">Purchase reference</th><th className="px-4 py-3">Products and quantities</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Balance</th><th className="px-4 py-3">Due date</th><th className="px-4 py-3">Payment status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{purchases.map((purchase) => <tr key={purchase.id} className="text-slate-700"><td className="px-4 py-3.5">{dateLabel(purchase.purchaseDate)}</td><td className="px-4 py-3.5 font-medium text-slate-900">{purchase.purchaseNumber}</td><td className="px-4 py-3.5"><ul className="space-y-1">{purchase.items?.map((item) => <li key={item.id}>{item.productName} <span className="text-slate-500">× {item.quantity}</span></li>)}</ul></td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(purchase.totalAmount)}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(purchase.amountPaid)}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(purchase.balance)}</td><td className={`px-4 py-3.5 ${purchase.displayStatus === 'OVERDUE' ? 'font-medium text-red-700' : ''}`}>{purchase.dueDate ? dateLabel(purchase.dueDate) : '—'}</td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass[purchase.displayStatus]}`}>{purchase.displayStatus.replace('_', ' ')}</span></td></tr>)}</tbody>
          </table>{purchases.length === 0 && <p className="px-4 py-12 text-center text-sm text-slate-500">No purchases have been recorded for this supplier.</p>}</div>
        )}
        {totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} purchases</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
      </article>
    </section>
  )
}
