import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CircleDollarSign,
  LoaderCircle,
  Package,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { DashboardData } from '../types/finance'

const dateLabel = (value: string) => new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(value))

export function DashboardPage() {
  const { user, activeBusiness } = useAuth()
  const { formatCurrency, formatCompactCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const today = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date())

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!businessId) {
      setDashboard(null)
      setIsLoading(false)
      setError('Select an active business to view its dashboard.')
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<DashboardData>>(
        `/businesses/${encodeURIComponent(businessId)}/dashboard`,
        { signal },
      )
      setDashboard(data.data)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) {
        setError(getApiErrorMessage(requestError, 'Unable to load dashboard data'))
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [businessId])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const summary = dashboard?.summary
  const cards = summary ? [
    { title: 'Sales this month', value: formatCurrency(summary.sales), icon: CircleDollarSign },
    { title: 'Expenses this month', value: formatCurrency(summary.expenses), icon: ArrowUpRight },
    { title: 'Net profit this month', value: formatCurrency(summary.profit), icon: ArrowDownLeft },
    { title: 'Receivables', value: formatCurrency(summary.receivables), icon: ArrowDownLeft },
    { title: 'Payables', value: formatCurrency(summary.payables), icon: ArrowUpRight },
    { title: 'Products', value: summary.totalProducts.toLocaleString('en-IN'), icon: Package },
    { title: 'Low stock', value: summary.lowStockProducts.toLocaleString('en-IN'), icon: Boxes },
    { title: 'Customers', value: summary.totalCustomers.toLocaleString('en-IN'), icon: Users },
  ] : []

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="dashboard-heading flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="dashboard-eyebrow">OVERVIEW</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Good day{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeBusiness?.name ?? 'Your business'} <span className="px-1 text-slate-300">/</span> Business overview
          </p>
        </div>
        <div className="dashboard-date"><CalendarDays size={16} /><time>{today}</time></div>
      </header>

      {error && <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {isLoading ? (
        <div role="status" className="dashboard-panel mt-6 flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
          <LoaderCircle size={18} className="animate-spin" /> Loading verified business data…
        </div>
      ) : dashboard && (
        <>
          <div className="dashboard-overview mt-7" aria-label="Business metrics">
            {cards.map(({ title, value, icon: Icon }) => (
              <div className="dashboard-overview__item" key={title}>
                <div className="dashboard-overview__label"><Icon size={16} strokeWidth={1.8} /><span>{title}</span></div>
                <p className="dashboard-overview__value">{value}</p>
                <span className="dashboard-overview__note">Live database totals</span>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.9fr)]">
            <article className="dashboard-panel">
              <header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Sales and expenses</h2><p className="mt-1 text-xs text-slate-500">Monthly totals for the last six months</p></div></header>
              {dashboard.trend.some((point) => point.sales || point.expenses) ? (
                <div className="h-72 p-3 sm:p-5">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.trend}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="period" tickFormatter={(value: string) => new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(`${value}-01T00:00:00.000Z`))} />
                      <YAxis tickFormatter={(value: number) => formatCompactCurrency(value)} />
                      <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                      <Bar dataKey="sales" name="Sales" fill="#287c67" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#d8795b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="dashboard-empty"><p className="text-sm text-slate-500">No sales or expense records in this range.</p></div>}
            </article>

            <article className="dashboard-panel overflow-hidden">
              <header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Payment due reminders</h2><p className="mt-1 text-xs text-slate-500">Overdue and due within the next seven days</p></div><span className="dashboard-live-status"><span />{dashboard.reminders.length} reminders</span></header>
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {dashboard.reminders.map((reminder) => (
                  <Link key={`${reminder.type}:${reminder.id}`} to={reminder.type === 'RECEIVABLE' ? '/receivables' : '/payables'} className="block px-4 py-3 hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{reminder.partyName}</p><p className="mt-0.5 text-xs text-slate-500">{reminder.reference} · {reminder.type === 'RECEIVABLE' ? 'Collect' : 'Pay'} by {dateLabel(reminder.dueDate)}</p></div>
                      <div className="shrink-0 text-right"><p className="text-sm font-semibold text-slate-900">{formatCurrency(reminder.balance)}</p><span className={`text-xs font-medium ${reminder.status === 'OVERDUE' ? 'text-red-700' : reminder.status === 'DUE_TODAY' ? 'text-amber-700' : 'text-blue-700'}`}>{reminder.status.replace('_', ' ')}</span></div>
                    </div>
                  </Link>
                ))}
                {dashboard.reminders.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No upcoming or overdue payments.</p>}
              </div>
            </article>
          </div>

          <article className="dashboard-panel mt-6 overflow-hidden">
            <header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Recent transactions</h2><p className="mt-1 text-xs text-slate-500">Latest recorded income and expenses</p></div></header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Category</th><th className="px-4 py-3 text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.recentTransactions.map((transaction) => <tr key={transaction.id}><td className="px-4 py-3">{dateLabel(transaction.transactionDate)}</td><td className="px-4 py-3">{transaction.description || transaction.customer?.name || transaction.supplier?.name || '—'}</td><td className="px-4 py-3">{transaction.category}</td><td className={`px-4 py-3 text-right font-medium ${transaction.type === 'INCOME' ? 'text-emerald-700' : 'text-slate-800'}`}>{transaction.type === 'INCOME' ? '+' : '−'}{formatCurrency(transaction.amount)}</td></tr>)}
                </tbody>
              </table>
              {dashboard.recentTransactions.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No transactions recorded yet.</p>}
            </div>
          </article>
        </>
      )}
    </section>
  )
}
