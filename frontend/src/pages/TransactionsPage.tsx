import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  ArrowDownLeft,
  ArrowUpRight,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Customer, CustomerListData } from '../types/customer'
import type { BusinessTransaction, TransactionListData, TransactionType } from '../types/transaction'

const transactionFormSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.number().finite().positive('Amount must be greater than zero').max(9_999_999_999.99),
  category: z.string().trim().min(2, 'Enter a category').max(100),
  description: z.string().trim().max(1000),
  transactionDate: z.iso.date(),
  customerId: z.string(),
})

type TransactionFormValues = z.infer<typeof transactionFormSchema>
type TransactionSort = 'transactionDate' | 'amount' | 'category'

const today = () => {
  const date = new Date()
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 10)
}

const newValues = (type: TransactionType): TransactionFormValues => ({
  type,
  amount: 0,
  category: '',
  description: '',
  transactionDate: today(),
  customerId: '',
})

const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(value))

export function TransactionsPage({ fixedType }: { fixedType?: TransactionType }) {
  const { activeBusiness } = useAuth()
  const { formatCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [transactions, setTransactions] = useState<BusinessTransaction[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpenses: 0, net: 0 })
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TransactionType | ''>(fixedType ?? '')
  const [category, setCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sortBy, setSortBy] = useState<TransactionSort>('transactionDate')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<BusinessTransaction | null>(null)
  const [formError, setFormError] = useState('')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: newValues(fixedType ?? 'EXPENSE'),
  })

  const transactionsPath = businessId
    ? `/businesses/${encodeURIComponent(businessId)}/transactions`
    : null
  const customersPath = businessId
    ? `/businesses/${encodeURIComponent(businessId)}/customers`
    : null

  const loadTransactions = useCallback(async (signal?: AbortSignal, requestedPage = page) => {
    if (!transactionsPath) {
      setTransactions([])
      setSummary({ totalIncome: 0, totalExpenses: 0, net: 0 })
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<TransactionListData>>(transactionsPath, {
        params: {
          search: search.trim() || undefined,
          type: (fixedType ?? type) || undefined,
          category: category || undefined,
          from: from || undefined,
          to: to || undefined,
          sortBy,
          sortOrder,
          page: requestedPage,
          pageSize: 20,
        },
        signal,
      })
      setTransactions(data.data.transactions)
      setCategories(data.data.categories)
      setSummary(data.data.summary)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) {
        setError(getApiErrorMessage(requestError, 'Unable to load transactions'))
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [category, fixedType, from, page, search, sortBy, sortOrder, to, transactionsPath, type])

  useEffect(() => {
    const controller = new AbortController()
    void loadTransactions(controller.signal)
    return () => controller.abort()
  }, [loadTransactions])

  useEffect(() => {
    if (!customersPath) {
      setCustomers([])
      return
    }
    const controller = new AbortController()
    void api.get<ApiEnvelope<CustomerListData>>(customersPath, {
      params: { page: 1, pageSize: 100 },
      signal: controller.signal,
    }).then(({ data }) => {
      setCustomers(data.data.customers)
    }).catch((requestError: unknown) => {
      if (!axios.isCancel(requestError)) {
        setFormError(getApiErrorMessage(requestError, 'Unable to load customer options'))
      }
    })
    return () => controller.abort()
  }, [customersPath])

  const openCreateDialog = () => {
    setEditingTransaction(null)
    setFormError('')
    reset(newValues(fixedType ?? 'EXPENSE'))
    setDialogOpen(true)
  }

  const openEditDialog = (item: BusinessTransaction) => {
    setEditingTransaction(item)
    setFormError('')
    reset({
      type: item.type,
      amount: Number(item.amount),
      category: item.category,
      description: item.description ?? '',
      transactionDate: item.transactionDate.slice(0, 10),
      customerId: item.customerId ?? '',
    })
    setDialogOpen(true)
  }

  const closeDialog = () => {
    setDialogOpen(false)
    setEditingTransaction(null)
    setFormError('')
  }

  const saveTransaction = handleSubmit(async (values) => {
    if (!transactionsPath) {
      setFormError('Select a business before managing its transactions')
      return
    }

    setFormError('')
    const details = {
      ...values,
      type: fixedType ?? values.type,
      description: values.description.trim() || null,
      customerId: values.customerId || null,
    }
    try {
      if (editingTransaction) {
        await api.patch<ApiEnvelope<BusinessTransaction>>(
          `${transactionsPath}/${editingTransaction.id}`,
          details,
        )
        setSuccess('Transaction updated')
        closeDialog()
        await loadTransactions()
      } else {
        await api.post<ApiEnvelope<BusinessTransaction>>(transactionsPath, details)
        setSuccess('Transaction recorded')
        closeDialog()
        setPage(1)
        await loadTransactions(undefined, 1)
      }
    } catch (requestError: unknown) {
      setFormError(getApiErrorMessage(requestError, 'Unable to save transaction'))
    }
  })

  const deleteTransaction = async (item: BusinessTransaction) => {
    if (!transactionsPath || !window.confirm('Delete this transaction? This cannot be undone.')) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`${transactionsPath}/${item.id}`)
      setSuccess('Transaction deleted')
      if (transactions.length === 1 && page > 1) setPage(page - 1)
      else await loadTransactions()
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to delete transaction'))
    }
  }

  const resetFilters = () => {
    setSearch('')
    setType(fixedType ?? '')
    setCategory('')
    setFrom('')
    setTo('')
    setSortBy('transactionDate')
    setSortOrder('desc')
    setPage(1)
  }

  const inputError = (field: keyof TransactionFormValues) => {
    const message = errors[field]?.message
    return typeof message === 'string'
      ? <span className="mt-1 block text-xs text-red-600">{message}</span>
      : null
  }
  const pageTitle = fixedType === 'EXPENSE' ? 'Expenses' : 'Transactions'

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="dashboard-eyebrow">MONEY MOVEMENT</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{pageTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeBusiness?.name ?? 'Your business'} <span className="px-1 text-slate-300">/</span>
            {' '}{fixedType === 'EXPENSE' ? 'Record and review business expenses' : 'Track business income and expenses'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateDialog}
          disabled={!businessId}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus size={17} /> {fixedType === 'EXPENSE' ? 'Record expense' : 'Record transaction'}
        </button>
      </header>

      <div className="dashboard-overview mt-7" aria-label="Income and expense summary">
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><ArrowDownLeft size={16} /><span>Income</span></div>
          <p className="dashboard-overview__value">{formatCurrency(summary.totalIncome)}</p>
          <span className="dashboard-overview__note">For selected date range</span>
        </div>
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><ArrowUpRight size={16} /><span>Expenses</span></div>
          <p className="dashboard-overview__value">{formatCurrency(summary.totalExpenses)}</p>
          <span className="dashboard-overview__note">For selected date range</span>
        </div>
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><span>Net</span></div>
          <p className="dashboard-overview__value">{formatCurrency(summary.net)}</p>
          <span className="dashboard-overview__note">Income minus expenses</span>
        </div>
      </div>

      {success && (
        <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success"><X size={16} /></button>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button>
        </div>
      )}
      {!businessId && (
        <div role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Select an active business to manage transactions.
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <label className="relative block sm:col-span-2 xl:col-span-2">
          <Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" size={17} />
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search category, description, customer" aria-label="Search transactions" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" />
        </label>
        {!fixedType && (
          <select value={type} onChange={(event) => { setType(event.target.value as TransactionType | ''); setPage(1) }} aria-label="Filter by transaction type" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="">All types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
          </select>
        )}
        <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }} aria-label="Filter by category" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
          <option value="">All categories</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label className="text-xs font-medium text-slate-500">From
          <input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1) }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700" />
        </label>
        <label className="text-xs font-medium text-slate-500">To
          <input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1) }} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700" />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <label className="text-xs text-slate-500">Sort
          <select value={sortBy} onChange={(event) => { setSortBy(event.target.value as TransactionSort); setPage(1) }} className="ml-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700">
            <option value="transactionDate">Date</option>
            <option value="amount">Amount</option>
            <option value="category">Category</option>
          </select>
        </label>
        <button type="button" onClick={() => { setSortOrder((current) => current === 'asc' ? 'desc' : 'asc'); setPage(1) }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700" aria-label={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}>
          {sortOrder === 'asc' ? 'Ascending' : 'Descending'}
        </button>
        <button type="button" onClick={resetFilters} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Clear filters</button>
      </div>

      <div className="dashboard-panel mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-[900px] w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Date</th>
                {!fixedType && <th scope="col" className="px-4 py-3">Type</th>}
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Description / Customer</th>
                <th scope="col" className="px-4 py-3 text-right">Amount</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan={fixedType ? 5 : 6} className="px-4 py-14 text-center text-sm text-slate-500">
                  <span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading transactions…</span>
                </td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={fixedType ? 5 : 6} className="px-4 py-14 text-center">
                  <p className="font-medium text-slate-700">{search || category || from || to || type ? 'No matching transactions' : 'No transactions yet'}</p>
                  <p className="mt-1 text-xs text-slate-500">{search || category || from || to || type ? 'Change or clear your filters.' : 'Record income or an expense to get started.'}</p>
                </td></tr>
              ) : transactions.map((item) => (
                <tr key={item.id} className="text-slate-700 hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3.5">{formatDate(item.transactionDate)}</td>
                  {!fixedType && (
                    <td className="px-4 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.type === 'INCOME' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {item.type === 'INCOME' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3.5 font-medium text-slate-800">{item.category}</td>
                  <td className="px-4 py-3.5">
                    <p className="max-w-72 truncate" title={item.description ?? ''}>{item.description || '—'}</p>
                    {item.customer && <p className="mt-0.5 text-xs text-slate-500">{item.customer.name}</p>}
                  </td>
                  <td className={`px-4 py-3.5 text-right font-semibold tabular-nums ${item.type === 'INCOME' ? 'text-emerald-700' : 'text-slate-800'}`}>
                    {item.type === 'INCOME' ? '+' : '−'}{formatCurrency(item.amount)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => openEditDialog(item)} aria-label="Edit transaction" title="Edit transaction" className="rounded-md p-2 text-blue-700 hover:bg-blue-50"><Pencil size={15} /></button>
                      <button type="button" onClick={() => void deleteTransaction(item)} aria-label="Delete transaction" title="Delete transaction" className="rounded-md p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
            <span>Page {page} of {totalPages} · {total} transactions</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button>
              <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="transaction-dialog-title" className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 id="transaction-dialog-title" className="font-semibold text-slate-900">{editingTransaction ? 'Edit transaction' : fixedType === 'EXPENSE' ? 'Record expense' : 'Record transaction'}</h2>
                <p className="mt-0.5 text-xs text-slate-500">Save a dated income or expense record</p>
              </div>
              <button type="button" onClick={closeDialog} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </header>
            <form onSubmit={saveTransaction} noValidate onChange={() => setFormError('')} className="space-y-4 p-5 sm:p-6">
              {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{formError}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                {!fixedType && <label className="text-sm font-medium text-slate-700">Type
                  <select {...register('type')} className={inputClass} aria-invalid={Boolean(errors.type)}>
                    <option value="INCOME">Income</option><option value="EXPENSE">Expense</option>
                  </select>
                  {inputError('type')}
                </label>}
                <label className="text-sm font-medium text-slate-700">Amount (INR)
                  <input type="number" min="0.01" step="0.01" {...register('amount', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.amount)} />
                  {inputError('amount')}
                </label>
                <label className="text-sm font-medium text-slate-700">Category
                  <input list="transaction-categories" {...register('category')} className={inputClass} aria-invalid={Boolean(errors.category)} />
                  <datalist id="transaction-categories">{categories.map((item) => <option key={item} value={item} />)}</datalist>
                  {inputError('category')}
                </label>
                <label className="text-sm font-medium text-slate-700">Date
                  <input type="date" {...register('transactionDate')} className={inputClass} aria-invalid={Boolean(errors.transactionDate)} />
                  {inputError('transactionDate')}
                </label>
                <label className="text-sm font-medium text-slate-700">Customer <span className="font-normal text-slate-400">(optional)</span>
                  <select {...register('customerId')} className={inputClass}>
                    <option value="">No customer linked</option>
                    {customers.map((customer: Customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span>
                  <textarea rows={3} {...register('description')} className={inputClass} aria-invalid={Boolean(errors.description)} />
                  {inputError('description')}
                </label>
              </div>
              <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={closeDialog} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
                  {isSubmitting ? 'Saving…' : editingTransaction ? 'Save changes' : 'Record transaction'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
