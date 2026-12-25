import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { Eye, LoaderCircle, Plus, Search, X } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Product, ProductListData } from '../types/product'
import type { Supplier, SupplierListData } from '../types/supplier'
import type { ObligationStatus, Purchase, PurchaseListData } from '../types/finance'

const today = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
const purchaseSchema = z.object({
  supplierId: z.string().min(1, 'Select a supplier'),
  purchaseDate: z.iso.date(),
  dueDate: z.string(),
  initialPayment: z.number().finite().min(0, 'Payment cannot be negative').max(9_999_999_999.99),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER']),
  notes: z.string().max(1000),
  items: z.array(z.object({
    productId: z.string().min(1, 'Select a product'),
    quantity: z.number().int().positive('Quantity must be greater than zero').max(100_000),
    unitCost: z.number().finite().min(0, 'Cost cannot be negative').max(9_999_999_999.99),
  })).min(1, 'Add at least one product'),
}).refine((value) => !value.dueDate || value.dueDate >= value.purchaseDate, {
  message: 'Due date cannot be before purchase date',
  path: ['dueDate'],
})
type PurchaseForm = z.infer<typeof purchaseSchema>
const defaultValues = (): PurchaseForm => ({
  supplierId: '',
  purchaseDate: today(),
  dueDate: '',
  initialPayment: 0,
  paymentMethod: 'CASH',
  notes: '',
  items: [{ productId: '', quantity: 1, unitCost: 0 }],
})
const statusClass: Record<ObligationStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  PARTIALLY_PAID: 'bg-blue-50 text-blue-800',
  PAID: 'bg-emerald-50 text-emerald-800',
  OVERDUE: 'bg-red-50 text-red-800',
}
const dateLabel = (value: string) => new Intl.DateTimeFormat('en', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(value))
const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

export function PurchasesPage() {
  const { activeBusiness } = useAuth()
  const { formatCurrency } = useBusinessCurrency()
  const [searchParams] = useSearchParams()
  const preselectedSupplier = searchParams.get('supplierId') ?? ''
  const businessId = activeBusiness?.id
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [selected, setSelected] = useState<Purchase | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const {
    register, control, handleSubmit, reset, watch, setValue,
    formState: { errors, isSubmitting },
  } = useForm<PurchaseForm>({ resolver: zodResolver(purchaseSchema), defaultValues: defaultValues() })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const watchedItems = watch('items')
  const purchasePath = businessId ? `/businesses/${encodeURIComponent(businessId)}/purchases` : null
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const totalAmount = (watchedItems ?? []).reduce((sum, item) => sum + Number(item.unitCost || 0) * (Number(item.quantity) || 0), 0)

  const loadPurchases = useCallback(async (signal?: AbortSignal, targetPage = page) => {
    if (!purchasePath) {
      setPurchases([])
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<PurchaseListData>>(purchasePath, {
        params: {
          search: search.trim() || undefined,
          supplierId: preselectedSupplier || undefined,
          page: targetPage,
          pageSize: 20,
        },
        signal,
      })
      setPurchases(data.data.purchases)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load purchases'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [page, preselectedSupplier, purchasePath, search])

  useEffect(() => {
    const controller = new AbortController()
    void loadPurchases(controller.signal)
    return () => controller.abort()
  }, [loadPurchases])

  useEffect(() => {
    if (!businessId) return
    const controller = new AbortController()
    setOptionsError('')
    Promise.all([
      api.get<ApiEnvelope<SupplierListData>>(`/businesses/${encodeURIComponent(businessId)}/suppliers`, {
        params: { page: 1, pageSize: 100 }, signal: controller.signal,
      }),
      api.get<ApiEnvelope<ProductListData>>(`/businesses/${encodeURIComponent(businessId)}/products`, {
        signal: controller.signal,
      }),
    ]).then(([supplierResponse, productResponse]) => {
      setSuppliers(supplierResponse.data.data.suppliers)
      setProducts(productResponse.data.data.products)
      if (preselectedSupplier) setValue('supplierId', preselectedSupplier)
    }).catch((requestError: unknown) => {
      if (!axios.isCancel(requestError)) setOptionsError(getApiErrorMessage(requestError, 'Unable to load purchase options'))
    })
    return () => controller.abort()
  }, [businessId, preselectedSupplier, setValue])

  const openCreate = () => {
    setFormError('')
    reset({ ...defaultValues(), supplierId: preselectedSupplier })
    setCreateOpen(true)
  }
  const save = handleSubmit(async (values) => {
    if (!purchasePath) return
    if (values.initialPayment > totalAmount) {
      setFormError('Initial payment cannot exceed the purchase total')
      return
    }
    setFormError('')
    try {
      await api.post<ApiEnvelope<Purchase>>(purchasePath, {
        ...values,
        dueDate: values.dueDate || null,
        notes: values.notes.trim() || null,
      })
      setCreateOpen(false)
      setSuccess('Purchase recorded and stock updated.')
      reset(defaultValues())
      await loadPurchases()
    } catch (requestError: unknown) {
      setFormError(getApiErrorMessage(requestError, 'Unable to record purchase'))
    }
  })

  const openDetails = async (purchase: Purchase) => {
    if (!purchasePath) return
    setSelected(purchase)
    setDetailLoading(true)
    setDetailError('')
    try {
      const { data } = await api.get<ApiEnvelope<Purchase>>(`${purchasePath}/${encodeURIComponent(purchase.id)}`)
      setSelected(data.data)
    } catch (requestError: unknown) {
      setDetailError(getApiErrorMessage(requestError, 'Unable to load purchase details'))
    } finally {
      setDetailLoading(false)
    }
  }

  const fieldError = (message?: string) => message ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="dashboard-eyebrow">INVENTORY PROCUREMENT</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Purchases</h1><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Supplier orders and stock receipts</p></div>
        <button type="button" onClick={openCreate} disabled={!businessId || suppliers.length === 0 || products.length === 0} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Plus size={17} /> Record purchase</button>
      </header>
      {success && <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}
      {(error || optionsError) && <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || optionsError}</div>}
      {!optionsError && (suppliers.length === 0 || products.length === 0) && <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Add at least one supplier and product before recording a purchase.</div>}
      <div className="dashboard-overview mt-7"><div className="dashboard-overview__item"><div className="dashboard-overview__label"><Plus size={16} /><span>Purchases</span></div><p className="dashboard-overview__value">{total.toLocaleString('en-IN')}</p><span className="dashboard-overview__note">Saved purchase records</span></div></div>
      <label className="relative mt-6 block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search supplier or purchase reference" aria-label="Search purchases" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" /></label>
      <div className="dashboard-panel mt-4 overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Purchase date</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3 text-right">Products</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Balance</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Details</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{isLoading ? <tr><td colSpan={8} className="px-4 py-14 text-center text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading purchases…</span></td></tr>
            : purchases.length === 0 ? <tr><td colSpan={8} className="px-4 py-14 text-center text-slate-500">No purchase records found.</td></tr>
              : purchases.map((purchase) => <tr key={purchase.id} className="text-slate-700 hover:bg-slate-50/70"><td className="px-4 py-3.5">{dateLabel(purchase.purchaseDate)}</td><td className="px-4 py-3.5 font-medium text-slate-900">{purchase.purchaseNumber}</td><td className="px-4 py-3.5">{purchase.supplier?.name ?? purchase.supplierName}</td><td className="px-4 py-3.5 text-right">{purchase._count?.items ?? '—'}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(purchase.totalAmount)}</td><td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(purchase.balance)}</td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass[purchase.displayStatus]}`}>{purchase.displayStatus.replace('_', ' ')}</span></td><td className="px-4 py-3.5 text-right"><button type="button" onClick={() => void openDetails(purchase)} aria-label={`View ${purchase.purchaseNumber}`} className="rounded-md p-2 text-blue-700 hover:bg-blue-50"><Eye size={16} /></button></td></tr>)}
          </tbody>
        </table></div>
        {totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} purchases</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
      </div>

      {createOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="purchase-dialog-title" className="my-auto max-h-[95vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4"><div><h2 id="purchase-dialog-title" className="font-semibold text-slate-900">Record purchase</h2><p className="mt-0.5 text-xs text-slate-500">Purchase receipt increases inventory and creates a payable for the unpaid amount.</p></div><button type="button" onClick={() => setCreateOpen(false)} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
        <form onSubmit={save} className="space-y-5 p-5 sm:p-6">
          {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium text-slate-700 lg:col-span-2">Supplier<select {...register('supplierId')} className={inputClass}><option value="">Select supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select>{fieldError(errors.supplierId?.message)}</label>
            <label className="text-sm font-medium text-slate-700">Purchase date<input type="date" {...register('purchaseDate')} className={inputClass} />{fieldError(errors.purchaseDate?.message)}</label>
            <label className="text-sm font-medium text-slate-700">Due date<input type="date" {...register('dueDate')} className={inputClass} />{fieldError(errors.dueDate?.message)}</label>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-3 py-2.5">Product</th><th className="px-3 py-2.5 text-right">On hand</th><th className="px-3 py-2.5">Quantity</th><th className="px-3 py-2.5">Unit cost</th><th className="px-3 py-2.5 text-right">Line total</th><th className="px-3 py-2.5"></th></tr></thead>
            <tbody className="divide-y divide-slate-100">{fields.map((field, index) => {
              const product = productById.get(watchedItems?.[index]?.productId ?? '')
              const productField = register(`items.${index}.productId`)
              const quantity = Number(watchedItems?.[index]?.quantity) || 0
              const cost = Number(watchedItems?.[index]?.unitCost) || 0
              return <tr key={field.id}><td className="px-3 py-2"><select {...productField} onChange={(event) => { productField.onChange(event); const chosen = productById.get(event.target.value); if (chosen) setValue(`items.${index}.unitCost`, Number(chosen.purchasePrice), { shouldDirty: true }) }} className="w-full rounded-md border border-slate-200 px-2 py-2"><option value="">Choose product</option>{products.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sku}</option>)}</select>{fieldError(errors.items?.[index]?.productId?.message)}</td><td className="px-3 py-2 text-right">{product?.quantity ?? '—'}</td><td className="px-3 py-2"><input type="number" min="1" step="1" {...register(`items.${index}.quantity`, { valueAsNumber: true })} className="w-24 rounded-md border border-slate-200 px-2 py-2" aria-label={`Quantity ${index + 1}`} />{fieldError(errors.items?.[index]?.quantity?.message)}</td><td className="px-3 py-2"><input type="number" min="0" step="0.01" {...register(`items.${index}.unitCost`, { valueAsNumber: true })} className="w-32 rounded-md border border-slate-200 px-2 py-2" aria-label={`Unit cost ${index + 1}`} />{fieldError(errors.items?.[index]?.unitCost?.message)}</td><td className="px-3 py-2 text-right font-medium">{formatCurrency(quantity * cost)}</td><td className="px-3 py-2"><button type="button" onClick={() => remove(index)} disabled={fields.length <= 1} aria-label={`Remove product ${index + 1}`} className="rounded-md p-2 text-red-600 disabled:opacity-30"><X size={15} /></button></td></tr>
            })}</tbody>
          </table></div>
          <button type="button" onClick={() => append({ productId: '', quantity: 1, unitCost: 0 })} className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-900"><Plus size={15} /> Add product</button>
          {fieldError(typeof errors.items?.message === 'string' ? errors.items.message : undefined)}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">Initial payment<input type="number" min="0" step="0.01" {...register('initialPayment', { valueAsNumber: true })} className={inputClass} />{fieldError(errors.initialPayment?.message)}</label>
            <label className="text-sm font-medium text-slate-700">Payment method<select {...register('paymentMethod')} className={inputClass}><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CARD">Card</option><option value="UPI">UPI</option><option value="OTHER">Other</option></select></label>
            <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="flex justify-between"><span>Total</span><strong>{formatCurrency(totalAmount)}</strong></p><p className="mt-1 flex justify-between text-slate-500"><span>Remaining</span><span>{formatCurrency(Math.max(0, totalAmount - (Number(watch('initialPayment')) || 0)))}</span></p></div>
          </div>
          <label className="block text-sm font-medium text-slate-700">Notes<textarea rows={2} {...register('notes')} className={inputClass} /></label>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-700">Cancel</button><button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{isSubmitting ? 'Saving…' : 'Save purchase'}</button></footer>
        </form>
      </section></div>}

      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="purchase-details-title" className="my-auto max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
        <header className="flex items-start justify-between"><div><h2 id="purchase-details-title" className="font-semibold text-slate-900">{selected.purchaseNumber}</h2><p className="mt-1 text-sm text-slate-500">{selected.supplier?.name ?? selected.supplierName} · {dateLabel(selected.purchaseDate)}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close details" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
        {detailLoading ? <p role="status" className="py-12 text-center text-sm text-slate-500"><LoaderCircle size={16} className="mr-2 inline animate-spin" />Loading purchase details…</p> : detailError ? <p role="alert" className="mt-4 text-sm text-red-700">{detailError}</p> : <><div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-slate-200 text-xs uppercase text-slate-500"><tr><th className="py-2">Product</th><th className="py-2">SKU</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit cost</th><th className="py-2 text-right">Total</th></tr></thead><tbody className="divide-y divide-slate-100">{selected.items?.map((item) => <tr key={item.id}><td className="py-2.5">{item.productName}</td><td className="py-2.5 text-slate-500">{item.sku}</td><td className="py-2.5 text-right">{item.quantity}</td><td className="py-2.5 text-right">{formatCurrency(item.unitCost)}</td><td className="py-2.5 text-right">{formatCurrency(item.lineTotal)}</td></tr>)}</tbody></table></div><div className="mt-5 grid gap-3 sm:grid-cols-3"><p className="text-sm">Total <strong className="block">{formatCurrency(selected.totalAmount)}</strong></p><p className="text-sm">Paid <strong className="block">{formatCurrency(selected.amountPaid)}</strong></p><p className="text-sm">Balance <strong className="block">{formatCurrency(selected.balance)}</strong></p></div><h3 className="mt-5 font-semibold text-slate-900">Payment history</h3>{selected.payments?.length ? <div className="mt-2 divide-y divide-slate-100">{selected.payments.map((payment) => <p key={payment.id} className="flex justify-between py-2 text-sm"><span>{dateLabel(payment.paymentDate)} · {payment.method.replace('_', ' ')}</span><strong>{formatCurrency(payment.amount)}</strong></p>)}</div> : <p className="mt-2 text-sm text-slate-500">No payments recorded.</p>}</>}
      </section></div>}
    </section>
  )
}
