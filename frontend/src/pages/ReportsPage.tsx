import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, LoaderCircle, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { BusinessReport } from '../types/report'

type ReportPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY'
const today = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
const yearStart = () => `${today().slice(0, 4)}-01-01`
const periodLabel = (period: string, granularity: ReportPeriod) => {
  const date = new Date(`${period}T00:00:00.000Z`)
  return new Intl.DateTimeFormat('en-IN', granularity === 'MONTHLY'
    ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
    : { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}
const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

export function ReportsPage() {
  const { activeBusiness } = useAuth()
  const { currency, formatCurrency: money, formatCompactCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(today)
  const [period, setPeriod] = useState<ReportPeriod>('MONTHLY')
  const [report, setReport] = useState<BusinessReport | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const path = businessId ? `/businesses/${encodeURIComponent(businessId)}/reports` : null

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!path) {
      setReport(null)
      setIsLoading(false)
      setError('Select an active business to view reports.')
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<BusinessReport>>(path, {
        params: { from, to, period },
        signal,
      })
      setReport(data.data)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load reports'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [from, path, period, to])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const exportCsv = () => {
    if (!report) return
    const rows: Array<Array<string | number>> = [
      ['Business Master report', activeBusiness?.name ?? ''],
      ['From', report.range.from],
      ['To', report.range.to],
      ['Currency', currency],
      ['Sales', report.summary.sales],
      ['Expenses', report.summary.expenses],
      ['Profit', report.summary.profit],
      ['Receivables', report.summary.receivables],
      [],
      [`${period} sales and expenses`],
      ['Period', 'Sales', 'Expenses'],
      ...report.trend.map((item) => [item.period, item.sales, item.expenses]),
      [],
      ['Top customers'],
      ['Customer', 'Purchases', 'Invoices'],
      ...report.topCustomers.map((customer) => [customer.name, customer.purchases, customer.invoiceCount]),
      [],
      ['Low stock products'],
      ['Product', 'SKU', 'Quantity', 'Low-stock threshold'],
      ...report.inventory.lowStock.map((product) => [product.name, product.sku, product.quantity, product.lowStockThreshold]),
    ]
    const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `business-master-report-${from}-to-${to}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const cards = report ? [
    { title: 'Sales', value: report.summary.sales, note: `${report.summary.invoiceCount} invoices`, icon: TrendingUp, color: 'text-emerald-700' },
    { title: 'Expenses', value: report.summary.expenses, note: `${report.summary.expenseCount} recorded expenses`, icon: TrendingDown, color: 'text-rose-700' },
    { title: 'Net profit', value: report.summary.profit, note: 'Sales less expenses', icon: Wallet, color: report.summary.profit >= 0 ? 'text-blue-700' : 'text-rose-700' },
    { title: 'Receivables', value: report.summary.receivables, note: 'Outstanding across open invoices', icon: Wallet, color: 'text-amber-700' },
  ] : []

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="dashboard-eyebrow">BUSINESS INTELLIGENCE</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Reports & analytics</h1><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Figures are calculated from saved records</p></div>
        <button type="button" onClick={exportCsv} disabled={!report || isLoading} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={16} /> Export CSV</button>
      </header>

      <div className="mt-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem_auto]">
        <label className="text-xs font-medium text-slate-600">From<input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium text-slate-600">To<input type="date" value={to} min={from} max={today()} onChange={(event) => setTo(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium text-slate-600">Granularity<select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label>
        <button type="button" onClick={() => void load()} disabled={isLoading || !path || from > to} className="self-end rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50">Refresh report</button>
      </div>

      {error && <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}

      {isLoading ? <div role="status" className="dashboard-panel mt-5 flex min-h-80 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Calculating database reports…</div> : report && <>
        <div className="dashboard-overview mt-6 grid-cols-2 xl:grid-cols-4">
          {cards.map(({ title, value, note, icon: Icon, color }) => <div className="dashboard-overview__item" key={title}><div className="dashboard-overview__label"><Icon size={16} /><span>{title}</span></div><p className={`dashboard-overview__value ${color}`}>{money(value)}</p><span className="dashboard-overview__note">{note}</span></div>)}
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
          <article className="dashboard-panel">
            <header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Sales and expenses</h2><p className="mt-1 text-xs text-slate-500">{from} to {to} · {period.toLowerCase()} totals</p></div></header>
            {report.trend.length ? <div className="h-80 p-3 sm:p-5"><ResponsiveContainer width="100%" height="100%"><BarChart data={report.trend} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="period" tickFormatter={(value: string) => periodLabel(value, period)} tick={{ fontSize: 11 }} minTickGap={20} /><YAxis tickFormatter={(value: number) => formatCompactCurrency(value)} tick={{ fontSize: 11 }} /><Tooltip labelFormatter={(value) => periodLabel(String(value), period)} formatter={(value) => money(Number(value))} /><Legend /><Bar dataKey="sales" name="Sales" fill="#287c67" radius={[4, 4, 0, 0]} /><Bar dataKey="expenses" name="Expenses" fill="#d8795b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <div className="dashboard-empty"><p className="text-sm text-slate-500">No sales or expense records in this range.</p></div>}
          </article>
          <article className="dashboard-panel"><header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Inventory snapshot</h2><p className="mt-1 text-xs text-slate-500">Current business stock</p></div></header><div className="space-y-4 p-5"><div><p className="text-xs text-slate-500">Products</p><p className="mt-1 text-xl font-semibold">{report.inventory.totalProducts.toLocaleString('en-IN')}</p></div><div><p className="text-xs text-slate-500">Units in stock</p><p className="mt-1 text-xl font-semibold">{report.inventory.totalUnits.toLocaleString('en-IN')}</p></div><div><p className="text-xs text-slate-500">Inventory value at cost</p><p className="mt-1 text-xl font-semibold">{money(report.inventory.valuationAtCost)}</p></div><div><p className="text-xs text-slate-500">Low-stock products</p><p className="mt-1 text-xl font-semibold text-amber-700">{report.inventory.lowStockProducts.toLocaleString('en-IN')}</p></div></div></article>
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <article className="dashboard-panel overflow-hidden"><header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Top customers</h2><p className="mt-1 text-xs text-slate-500">Invoice purchases for the selected period</p></div></header><div className="overflow-x-auto"><table className="w-full min-w-[400px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3 text-right">Invoices</th><th className="px-4 py-3 text-right">Purchases</th></tr></thead><tbody className="divide-y divide-slate-100">{report.topCustomers.map((customer) => <tr key={customer.customerId}><td className="px-4 py-3">{customer.name}</td><td className="px-4 py-3 text-right">{customer.invoiceCount}</td><td className="px-4 py-3 text-right">{money(customer.purchases)}</td></tr>)}</tbody></table>{report.topCustomers.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No customer invoices in this range.</p>}</div></article>
          <article className="dashboard-panel overflow-hidden"><header className="dashboard-panel__header"><div><h2 className="text-sm font-semibold text-slate-900">Low-stock items</h2><p className="mt-1 text-xs text-slate-500">At or below configured reorder level · up to 100 shown</p></div></header><div className="overflow-x-auto"><table className="w-full min-w-[400px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3 text-right">On hand</th><th className="px-4 py-3 text-right">Threshold</th></tr></thead><tbody className="divide-y divide-slate-100">{report.inventory.lowStock.map((product) => <tr key={product.id}><td className="px-4 py-3">{product.name}</td><td className="px-4 py-3 text-slate-500">{product.sku}</td><td className="px-4 py-3 text-right font-semibold text-amber-700">{product.quantity}</td><td className="px-4 py-3 text-right">{product.lowStockThreshold}</td></tr>)}</tbody></table>{report.inventory.lowStock.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No low-stock products.</p>}</div></article>
        </div>
      </>}
    </section>
  )
}
