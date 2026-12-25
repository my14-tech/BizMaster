import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { FileText, LoaderCircle, Plus, Printer, Search, X } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Customer, CustomerListData } from '../types/customer'
import type { Invoice, InvoiceListData, InvoiceStatus } from '../types/invoice'
import type { Product, ProductListData } from '../types/product'

const invoiceFormSchema = z.object({
  customerId: z.string().min(1, 'Select a customer'),
  issueDate: z.iso.date(),
  dueDate: z.string(),
  discount: z.number().finite().min(0, 'Discount cannot be negative'),
  initialPayment: z.number().finite().min(0, 'Payment cannot be negative'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CARD', 'UPI', 'OTHER']),
  notes: z.string().max(1000),
  items: z.array(z.object({
    productId: z.string().min(1, 'Select a product'),
    quantity: z.number().int().positive('Quantity must be greater than zero').max(100_000),
  })).min(1, 'Add at least one product'),
})

type InvoiceFormValues = z.infer<typeof invoiceFormSchema>
const today = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
const defaultValues = (): InvoiceFormValues => ({
  customerId: '',
  issueDate: today(),
  dueDate: '',
  discount: 0,
  initialPayment: 0,
  paymentMethod: 'CASH',
  notes: '',
  items: [{ productId: '', quantity: 1 }],
})
const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(value))

export function InvoicesPage() {
  const { activeBusiness } = useAuth()
  const { formatCurrency: money } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<InvoiceStatus | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [paymentDate, setPaymentDate] = useState(today())
  const [paymentNote, setPaymentNote] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const [isPaying, setIsPaying] = useState(false)
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: defaultValues(),
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const watchedItems = watch('items')
  const watchedDiscount = watch('discount')
  const watchedPayment = watch('initialPayment')

  const basePath = businessId ? `/businesses/${encodeURIComponent(businessId)}` : null
  const invoicePath = basePath ? `${basePath}/invoices` : null

  const loadInvoices = useCallback(async (signal?: AbortSignal, targetPage = page) => {
    if (!invoicePath) {
      setInvoices([])
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<InvoiceListData>>(invoicePath, {
        params: {
          search: search.trim() || undefined,
          status: status || undefined,
          from: from || undefined,
          to: to || undefined,
          page: targetPage,
          pageSize: 20,
        },
        signal,
      })
      setInvoices(data.data.invoices)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load invoices'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [from, invoicePath, page, search, status, to])

  useEffect(() => {
    const controller = new AbortController()
    void loadInvoices(controller.signal)
    return () => controller.abort()
  }, [loadInvoices])

  useEffect(() => {
    if (!basePath) {
      setCustomers([])
      setProducts([])
      return
    }
    const controller = new AbortController()
    setOptionsError('')
    Promise.all([
      api.get<ApiEnvelope<CustomerListData>>(`${basePath}/customers`, {
        params: { page: 1, pageSize: 100 }, signal: controller.signal,
      }),
      api.get<ApiEnvelope<ProductListData>>(`${basePath}/products`, { signal: controller.signal }),
    ]).then(([customerResponse, productResponse]) => {
      setCustomers(customerResponse.data.data.customers)
      setProducts(productResponse.data.data.products)
    }).catch((requestError: unknown) => {
      if (!axios.isCancel(requestError)) setOptionsError(getApiErrorMessage(requestError, 'Unable to load invoice options'))
    })
    return () => controller.abort()
  }, [basePath])

  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const subtotal = (watchedItems ?? []).reduce((totalValue, item) => {
    const product = productById.get(item.productId)
    return totalValue + (product ? Number(product.sellingPrice) * (Number(item.quantity) || 0) : 0)
  }, 0)
  const invoiceTotal = Math.max(0, subtotal - (Number(watchedDiscount) || 0))
  const balance = Math.max(0, invoiceTotal - (Number(watchedPayment) || 0))

  const openCreate = () => {
    setError('')
    reset(defaultValues())
    setCreateOpen(true)
  }
  const closeCreate = () => setCreateOpen(false)
  const createInvoice = handleSubmit(async (values) => {
    if (!invoicePath) return
    if (values.discount > subtotal) {
      setError('Discount cannot exceed the invoice subtotal')
      return
    }
    if (values.initialPayment > invoiceTotal) {
      setError('Initial payment cannot exceed the invoice total')
      return
    }
    try {
      await api.post<ApiEnvelope<Invoice>>(invoicePath, {
        ...values,
        dueDate: values.dueDate || null,
        notes: values.notes.trim() || null,
      })
      setCreateOpen(false)
      setSuccess('Invoice created and stock updated.')
      setPage(1)
      await loadInvoices(undefined, 1)
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to create invoice'))
    }
  })

  const openDetails = async (item: Invoice) => {
    if (!invoicePath) return
    setSelectedInvoice(item)
    setDetailOpen(true)
    setDetailLoading(true)
    try {
      const { data } = await api.get<ApiEnvelope<Invoice>>(`${invoicePath}/${item.id}`)
      setSelectedInvoice(data.data)
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to load invoice details'))
    } finally {
      setDetailLoading(false)
    }
  }

  const recordPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!invoicePath || !selectedInvoice) return
    const amount = Number(paymentAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError('Enter an amount greater than zero')
      return
    }
    setPaymentError('')
    setIsPaying(true)
    try {
      const { data } = await api.post<ApiEnvelope<Invoice>>(
        `${invoicePath}/${selectedInvoice.id}/payments`,
        { amount, method: paymentMethod, paymentDate, note: paymentNote.trim() || null },
      )
      setSelectedInvoice(data.data)
      setPaymentAmount('')
      setPaymentNote('')
      setSuccess('Payment recorded.')
      await loadInvoices()
    } catch (requestError: unknown) {
      setPaymentError(getApiErrorMessage(requestError, 'Unable to record payment'))
    } finally {
      setIsPaying(false)
    }
  }

  const statusClass = (value: InvoiceStatus) =>
    value === 'PAID' ? 'bg-emerald-50 text-emerald-700'
      : value === 'PARTIALLY_PAID' ? 'bg-amber-50 text-amber-700'
        : 'bg-rose-50 text-rose-700'
  const fieldError = (field: keyof InvoiceFormValues) => {
    const message = errors[field]?.message
    return typeof message === 'string' ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null
  }

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="dashboard-eyebrow">SALES & BILLING</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Invoices</h1><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Billing history and customer payments</p></div>
        <button type="button" onClick={openCreate} disabled={!businessId} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Plus size={17} /> Create invoice</button>
      </header>

      {success && <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{success}</span><button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success"><X size={16} /></button></div>}
      {error && <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="relative block sm:col-span-2"><Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" size={17} /><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search invoice or customer" aria-label="Search invoices" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" /></label>
        <select value={status} onChange={(event) => { setStatus(event.target.value as InvoiceStatus | ''); setPage(1) }} aria-label="Filter by payment status" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="">All statuses</option><option value="UNPAID">Unpaid</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option></select>
        <label className="text-xs font-medium text-slate-500">From<input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1) }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm" /></label>
        <label className="text-xs font-medium text-slate-500">To<input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1) }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm" /></label>
      </div>

      <div className="dashboard-panel mt-5 overflow-hidden">
        <div className="overflow-x-auto"><table className="min-w-[900px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th scope="col" className="px-4 py-3">Invoice</th><th scope="col" className="px-4 py-3">Customer</th><th scope="col" className="px-4 py-3">Date</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3 text-right">Total</th><th scope="col" className="px-4 py-3 text-right">Balance</th><th scope="col" className="px-4 py-3 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? <tr><td colSpan={7} className="px-4 py-14 text-center text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading invoices…</span></td></tr>
              : invoices.length === 0 ? <tr><td colSpan={7} className="px-4 py-14 text-center"><FileText size={22} className="mx-auto text-slate-400" /><p className="mt-2 font-medium text-slate-700">{search || status || from || to ? 'No matching invoices' : 'No invoices yet'}</p><p className="mt-1 text-xs text-slate-500">Create an invoice to record a sale and update stock.</p></td></tr>
                : invoices.map((invoice) => <tr key={invoice.id} className="text-slate-700 hover:bg-slate-50/70">
                  <td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{invoice.invoiceNumber}</p><p className="mt-0.5 text-xs text-slate-500">{invoice._count?.items ?? 0} line items</p></td>
                  <td className="px-4 py-3.5">{invoice.customer?.name ?? invoice.customerName}</td><td className="whitespace-nowrap px-4 py-3.5">{dateLabel(invoice.issueDate)}</td>
                  <td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(invoice.status)}`}>{invoice.status.replace('_', ' ')}</span></td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{money(invoice.totalAmount)}</td><td className="px-4 py-3.5 text-right tabular-nums">{money(Number(invoice.totalAmount) - Number(invoice.amountPaid))}</td>
                  <td className="px-4 py-3.5 text-right"><button type="button" onClick={() => void openDetails(invoice)} className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">View</button></td>
                </tr>)}
          </tbody>
        </table></div>
        {totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} invoices</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
      </div>

      {createOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="create-invoice-title" className="my-auto w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 id="create-invoice-title" className="font-semibold text-slate-900">Create invoice</h2><p className="mt-0.5 text-xs text-slate-500">Product prices and stock are verified by the server before saving.</p></div><button type="button" onClick={closeCreate} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
        <form onSubmit={createInvoice} className="space-y-4 p-5">
          {optionsError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{optionsError}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium text-slate-700 lg:col-span-2">Customer<select {...register('customerId')} className={inputClass}><option value="">Choose customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select>{fieldError('customerId')}</label>
            <label className="text-sm font-medium text-slate-700">Invoice date<input type="date" {...register('issueDate')} className={inputClass} />{fieldError('issueDate')}</label>
            <label className="text-sm font-medium text-slate-700">Due date<input type="date" {...register('dueDate')} className={inputClass} />{fieldError('dueDate')}</label>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="min-w-[640px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2 text-right">In stock</th><th className="px-3 py-2 text-right">Unit price</th><th className="px-3 py-2">Quantity</th><th className="px-3 py-2 text-right">Line total</th><th className="px-3 py-2"></th></tr></thead>
            <tbody className="divide-y divide-slate-100">{fields.map((field, index) => {
              const product = productById.get(watchedItems?.[index]?.productId)
              const quantity = Number(watchedItems?.[index]?.quantity) || 0
              return <tr key={field.id}><td className="px-3 py-2"><select {...register(`items.${index}.productId`)} aria-label={`Product ${index + 1}`} className="w-full rounded-md border border-slate-200 px-2 py-2"><option value="">Choose product</option>{products.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sku}</option>)}</select>{errors.items?.[index]?.productId?.message && <span className="text-xs text-red-600">{errors.items[index].productId.message}</span>}</td><td className="px-3 py-2 text-right tabular-nums">{product?.quantity ?? '—'}</td><td className="px-3 py-2 text-right tabular-nums">{product ? money(product.sellingPrice) : '—'}</td><td className="px-3 py-2"><input type="number" min="1" step="1" {...register(`items.${index}.quantity`, { valueAsNumber: true })} className="w-24 rounded-md border border-slate-200 px-2 py-2" aria-label={`Quantity ${index + 1}`} /></td><td className="px-3 py-2 text-right font-medium tabular-nums">{product ? money(Number(product.sellingPrice) * quantity) : '—'}</td><td className="px-3 py-2"><button type="button" onClick={() => remove(index)} disabled={fields.length <= 1} aria-label={`Remove product ${index + 1}`} className="rounded-md p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"><X size={15} /></button></td></tr>
            })}</tbody></table></div>
          <button type="button" onClick={() => append({ productId: '', quantity: 1 })} className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"><Plus size={16} /> Add product</button>
          {errors.items?.message && <p role="alert" className="text-xs text-red-600">{errors.items.message}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium text-slate-700">Discount<input type="number" min="0" step="0.01" {...register('discount', { valueAsNumber: true })} className={inputClass} />{fieldError('discount')}</label>
            <label className="text-sm font-medium text-slate-700">Payment received<input type="number" min="0" step="0.01" {...register('initialPayment', { valueAsNumber: true })} className={inputClass} />{fieldError('initialPayment')}</label>
            <label className="text-sm font-medium text-slate-700">Payment method<select {...register('paymentMethod')} className={inputClass}><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CARD">Card</option><option value="UPI">UPI</option><option value="OTHER">Other</option></select></label>
            <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="flex justify-between"><span>Subtotal</span><strong>{money(subtotal)}</strong></p><p className="mt-1 flex justify-between"><span>Total</span><strong>{money(invoiceTotal)}</strong></p><p className="mt-1 flex justify-between text-slate-500"><span>Balance</span><span>{money(balance)}</span></p></div>
          </div>
          <label className="block text-sm font-medium text-slate-700">Notes<textarea rows={2} {...register('notes')} className={inputClass} /></label>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={closeCreate} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-700">Cancel</button><button type="submit" disabled={isSubmitting || !products.length || !customers.length} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50">{isSubmitting ? 'Saving…' : 'Create invoice'}</button></footer>
        </form>
      </section></div>}

      {detailOpen && selectedInvoice && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="invoice-detail-title" className="my-auto max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        {detailLoading ? <div role="status" className="flex min-h-60 items-center justify-center gap-2 text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading invoice…</div> : <div className="invoice-printable p-6 sm:p-8">
          <div className="no-print mb-5 flex justify-end gap-2"><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><Printer size={16} /> Print</button><button type="button" onClick={() => setDetailOpen(false)} aria-label="Close invoice" className="rounded-lg border border-slate-200 p-2"><X size={17} /></button></div>
          <header className="flex justify-between gap-4 border-b border-slate-200 pb-5"><div><p className="dashboard-eyebrow">SALES INVOICE</p><h2 id="invoice-detail-title" className="mt-1 text-xl font-bold text-slate-900">{selectedInvoice.invoiceNumber}</h2><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name}</p></div><div className="text-right text-sm"><p><span className="text-slate-500">Issued </span>{dateLabel(selectedInvoice.issueDate)}</p>{selectedInvoice.dueDate && <p className="mt-1"><span className="text-slate-500">Due </span>{dateLabel(selectedInvoice.dueDate)}</p>}<span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(selectedInvoice.status)}`}>{selectedInvoice.status.replace('_', ' ')}</span></div></header>
          <div className="grid gap-4 py-5 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase text-slate-500">Bill to</p><p className="mt-1 font-semibold text-slate-900">{selectedInvoice.customer?.name ?? selectedInvoice.customerName}</p><p className="text-sm text-slate-500">{selectedInvoice.customer?.email}</p><p className="text-sm text-slate-500">{selectedInvoice.customer?.phone ?? selectedInvoice.customerPhone}</p><p className="text-sm text-slate-500">{selectedInvoice.customer?.address}</p></div><div className="sm:text-right"><p className="text-xs font-semibold uppercase text-slate-500">Invoice total</p><p className="mt-1 text-2xl font-bold text-slate-900">{money(selectedInvoice.totalAmount)}</p><p className="mt-1 text-sm text-slate-500">Paid {money(selectedInvoice.amountPaid)} · Due {money(Number(selectedInvoice.totalAmount) - Number(selectedInvoice.amountPaid))}</p></div></div>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-slate-200 text-xs uppercase text-slate-500"><tr><th className="py-2">Item</th><th className="py-2">SKU</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Total</th></tr></thead><tbody className="divide-y divide-slate-100">{selectedInvoice.items?.map((item) => <tr key={item.id}><td className="py-2.5">{item.productName}</td><td className="py-2.5 text-slate-500">{item.sku}</td><td className="py-2.5 text-right">{item.quantity}</td><td className="py-2.5 text-right">{money(item.unitPrice)}</td><td className="py-2.5 text-right">{money(item.lineTotal)}</td></tr>)}</tbody></table></div>
          <div className="ml-auto mt-4 max-w-xs space-y-1 text-sm"><p className="flex justify-between"><span>Subtotal</span><span>{money(selectedInvoice.subtotal)}</span></p><p className="flex justify-between"><span>Discount</span><span>−{money(selectedInvoice.discount)}</span></p><p className="flex justify-between border-t border-slate-200 pt-2 font-bold"><span>Total</span><span>{money(selectedInvoice.totalAmount)}</span></p></div>
          <div className="mt-6"><h3 className="font-semibold text-slate-900">Payment history</h3>{selectedInvoice.payments?.length ? <div className="mt-2 space-y-2">{selectedInvoice.payments.map((payment) => <div key={payment.id} className="flex justify-between border-b border-slate-100 py-2 text-sm"><span>{dateLabel(payment.paymentDate)} · {payment.method.replace('_', ' ')}</span><strong>{money(payment.amount)}</strong></div>)}</div> : <p className="mt-2 text-sm text-slate-500">No payments recorded.</p>}</div>
          {selectedInvoice.notes && <p className="mt-5 text-sm text-slate-600"><strong>Notes: </strong>{selectedInvoice.notes}</p>}
          {Number(selectedInvoice.amountPaid) < Number(selectedInvoice.totalAmount) && <form onSubmit={recordPayment} className="no-print mt-6 rounded-lg border border-slate-200 p-4"><h3 className="font-semibold text-slate-900">Record payment</h3>{paymentError && <p role="alert" className="mt-2 text-sm text-red-600">{paymentError}</p>}<div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Amount<input type="number" min="0.01" max={Number(selectedInvoice.totalAmount) - Number(selectedInvoice.amountPaid)} step="0.01" required value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className={inputClass}><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CARD">Card</option><option value="UPI">UPI</option><option value="OTHER">Other</option></select></label><label className="text-xs font-medium text-slate-600">Payment date<input type="date" required value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Note<input value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} maxLength={500} className={inputClass} /></label></div><button type="submit" disabled={isPaying} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isPaying ? 'Saving…' : 'Save payment'}</button></form>}
        </div>}
      </section></div>}
    </section>
  )
}
