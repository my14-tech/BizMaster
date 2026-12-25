import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Building2, Eye, LoaderCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type { Supplier, SupplierListData } from '../types/supplier'

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Enter a supplier name').max(150),
  phone: z.string().trim().max(32),
  email: z.union([z.string().trim().email('Enter a valid email').max(254), z.literal('')]),
  address: z.string().trim().max(500),
  notes: z.string().trim().max(2000),
})
type SupplierForm = z.infer<typeof supplierSchema>
const emptyForm: SupplierForm = { name: '', phone: '', email: '', address: '', notes: '' }
const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

export function SuppliersPage() {
  const { activeBusiness } = useAuth()
  const businessId = activeBusiness?.id
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [formError, setFormError] = useState('')
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SupplierForm>({
    resolver: zodResolver(supplierSchema),
    defaultValues: emptyForm,
  })
  const path = businessId ? `/businesses/${encodeURIComponent(businessId)}/suppliers` : null

  const load = useCallback(async (signal?: AbortSignal, targetPage = page) => {
    if (!path) {
      setSuppliers([])
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<SupplierListData>>(path, {
        params: { search: search.trim() || undefined, page: targetPage, pageSize: 20 },
        signal,
      })
      setSuppliers(data.data.suppliers)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load suppliers'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [page, path, search])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openNew = () => {
    setEditing(null)
    setFormError('')
    reset(emptyForm)
    setDialogOpen(true)
  }
  const openEdit = (supplier: Supplier) => {
    setEditing(supplier)
    setFormError('')
    reset({
      name: supplier.name,
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
      notes: supplier.notes ?? '',
    })
    setDialogOpen(true)
  }
  const closeDialog = () => {
    setDialogOpen(false)
    setEditing(null)
    setFormError('')
  }
  const save = handleSubmit(async (values) => {
    if (!path) {
      setFormError('Select a business before managing suppliers')
      return
    }
    setFormError('')
    const payload = {
      ...values,
      phone: values.phone.trim() || null,
      email: values.email.trim().toLowerCase() || null,
      address: values.address.trim() || null,
      notes: values.notes.trim() || null,
    }
    try {
      if (editing) {
        await api.patch<ApiEnvelope<Supplier>>(`${path}/${editing.id}`, payload)
        setSuccess('Supplier updated')
        closeDialog()
        await load()
      } else {
        await api.post<ApiEnvelope<Supplier>>(path, payload)
        setSuccess('Supplier added')
        closeDialog()
        setPage(1)
        await load(undefined, 1)
      }
    } catch (requestError: unknown) {
      setFormError(getApiErrorMessage(requestError, 'Unable to save supplier'))
    }
  })
  const remove = async (supplier: Supplier) => {
    if (!path || !window.confirm(`Delete ${supplier.name}? This cannot be undone.`)) return
    setError('')
    try {
      await api.delete(`${path}/${supplier.id}`)
      setSuccess('Supplier deleted')
      if (suppliers.length === 1 && page > 1) setPage(page - 1)
      else await load()
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to delete supplier'))
    }
  }
  const fieldError = (field: keyof SupplierForm) => {
    const message = errors[field]?.message
    return typeof message === 'string' ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null
  }

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="dashboard-eyebrow">BUSINESS CONTACTS</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Suppliers</h1>
          <p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} <span className="px-1 text-slate-300">/</span> Supplier directory</p>
        </div>
        <button type="button" onClick={openNew} disabled={!businessId} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Plus size={17} /> Add supplier</button>
      </header>

      <div className="dashboard-overview mt-7" aria-label="Supplier summary">
        <div className="dashboard-overview__item">
          <div className="dashboard-overview__label"><Building2 size={16} /><span>Suppliers</span></div>
          <p className="dashboard-overview__value">{total.toLocaleString('en-IN')}</p>
          <span className="dashboard-overview__note">In this business</span>
        </div>
      </div>
      {success && <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{success}</span><button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success"><X size={16} /></button></div>}
      {error && <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
      {!businessId && <div role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Select an active business to manage suppliers.</div>}

      <div className="mt-6">
        <label className="relative block">
          <Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" size={17} />
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search supplier name, phone or email" aria-label="Search suppliers" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" />
        </label>
      </div>

      <div className="dashboard-panel mt-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-[760px] w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th scope="col" className="px-4 py-3">Supplier</th><th scope="col" className="px-4 py-3">Phone</th><th scope="col" className="px-4 py-3">Email</th><th scope="col" className="px-4 py-3">Address</th><th scope="col" className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? <tr><td colSpan={5} className="px-4 py-14 text-center text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading suppliers…</span></td></tr>
                : suppliers.length === 0 ? <tr><td colSpan={5} className="px-4 py-14 text-center"><p className="font-medium text-slate-700">{search ? 'No matching suppliers' : 'No suppliers yet'}</p><p className="mt-1 text-xs text-slate-500">{search ? 'Adjust your search.' : 'Add a supplier to keep its contact information in one place.'}</p></td></tr>
                  : suppliers.map((supplier) => <tr key={supplier.id} className="text-slate-700 hover:bg-slate-50/70">
                    <td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{supplier.name}</p>{supplier.notes && <p className="mt-0.5 max-w-60 truncate text-xs text-slate-500" title={supplier.notes}>{supplier.notes}</p>}</td>
                    <td className="px-4 py-3.5">{supplier.phone || '—'}</td><td className="px-4 py-3.5">{supplier.email || '—'}</td><td className="max-w-64 truncate px-4 py-3.5" title={supplier.address ?? ''}>{supplier.address || '—'}</td>
                    <td className="px-4 py-3.5"><div className="flex items-center justify-end gap-1"><Link to={`/suppliers/${encodeURIComponent(supplier.id)}`} aria-label={`View ${supplier.name} purchase history`} title="View supplier details and purchase history" className="rounded-md p-2 text-slate-600 hover:bg-slate-100"><Eye size={15} /></Link><button type="button" onClick={() => openEdit(supplier)} aria-label={`Edit ${supplier.name}`} title="Edit supplier" className="rounded-md p-2 text-blue-700 hover:bg-blue-50"><Pencil size={15} /></button><button type="button" onClick={() => void remove(supplier)} aria-label={`Delete ${supplier.name}`} title="Delete supplier" className="rounded-md p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button></div></td>
                  </tr>)}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} suppliers</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
      </div>

      {dialogOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="supplier-dialog-title" className="my-auto w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 id="supplier-dialog-title" className="font-semibold text-slate-900">{editing ? 'Edit supplier' : 'Add supplier'}</h2><p className="mt-0.5 text-xs text-slate-500">Contact details for your supplier directory</p></div><button type="button" onClick={closeDialog} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
        <form onSubmit={save} noValidate onChange={() => setFormError('')} className="space-y-4 p-5 sm:p-6">{formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Name<input {...register('name')} className={inputClass} aria-invalid={Boolean(errors.name)} />{fieldError('name')}</label>
            <label className="text-sm font-medium text-slate-700">Phone<input type="tel" {...register('phone')} className={inputClass} aria-invalid={Boolean(errors.phone)} />{fieldError('phone')}</label>
            <label className="text-sm font-medium text-slate-700">Email<input type="email" {...register('email')} className={inputClass} aria-invalid={Boolean(errors.email)} />{fieldError('email')}</label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Address<textarea rows={2} {...register('address')} className={inputClass} aria-invalid={Boolean(errors.address)} />{fieldError('address')}</label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Notes<textarea rows={3} {...register('notes')} className={inputClass} aria-invalid={Boolean(errors.notes)} />{fieldError('notes')}</label>
          </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={closeDialog} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button><button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Add supplier'}</button></footer>
        </form>
      </section></div>}
    </section>
  )
}
