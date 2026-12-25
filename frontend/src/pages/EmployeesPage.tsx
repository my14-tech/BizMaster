import { useCallback, useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { CalendarCheck2, LoaderCircle, Pencil, Plus, Search, UserRound, X } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import type {
  Employee,
  EmployeeAttendance,
  EmployeeDetails,
  EmployeeLeave,
  EmployeeListData,
} from '../types/employee'

const employeeFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter an employee name').max(150),
  phone: z.string().trim().max(32),
  email: z.union([z.string().trim().email('Enter a valid email').max(254), z.literal('')]),
  address: z.string().trim().max(500),
  position: z.string().trim().min(2, 'Enter a job title').max(100),
  salary: z.number().finite().min(0, 'Salary cannot be negative'),
  joiningDate: z.iso.date(),
})
type EmployeeForm = z.infer<typeof employeeFormSchema>
type StaffTab = 'attendance' | 'leaves' | 'salaries'
const today = () => {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
const employeeDefaults = (): EmployeeForm => ({
  name: '', phone: '', email: '', address: '', position: '', salary: 0, joiningDate: today(),
})
const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(value))

export function EmployeesPage() {
  const { activeBusiness } = useAuth()
  const { formatCurrency: currency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [employees, setEmployees] = useState<Employee[]>([])
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | ''>('true')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [formError, setFormError] = useState('')
  const [selected, setSelected] = useState<EmployeeDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [tab, setTab] = useState<StaffTab>('attendance')
  const [recordError, setRecordError] = useState('')
  const [recordSuccess, setRecordSuccess] = useState('')
  const [recordSaving, setRecordSaving] = useState(false)
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EmployeeForm>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: employeeDefaults(),
  })
  const employeesPath = businessId
    ? `/businesses/${encodeURIComponent(businessId)}/employees`
    : null

  const loadEmployees = useCallback(async (signal?: AbortSignal, targetPage = page) => {
    if (!employeesPath) {
      setEmployees([])
      setTotal(0)
      setTotalPages(0)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const { data } = await api.get<ApiEnvelope<EmployeeListData>>(employeesPath, {
        params: {
          search: search.trim() || undefined,
          active: activeFilter || undefined,
          page: targetPage,
          pageSize: 20,
        },
        signal,
      })
      setEmployees(data.data.employees)
      setTotal(data.data.pagination.total)
      setTotalPages(data.data.pagination.totalPages)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) setError(getApiErrorMessage(requestError, 'Unable to load employees'))
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [activeFilter, employeesPath, page, search])

  useEffect(() => {
    const controller = new AbortController()
    void loadEmployees(controller.signal)
    return () => controller.abort()
  }, [loadEmployees])

  const openNew = () => {
    setEditing(null)
    setFormError('')
    reset(employeeDefaults())
    setEditorOpen(true)
  }
  const openEdit = (employee: Employee) => {
    setEditing(employee)
    setFormError('')
    reset({
      name: employee.name,
      phone: employee.phone ?? '',
      email: employee.email ?? '',
      address: employee.address ?? '',
      position: employee.position,
      salary: Number(employee.salary),
      joiningDate: employee.joiningDate.slice(0, 10),
    })
    setEditorOpen(true)
  }
  const saveEmployee = handleSubmit(async (values) => {
    if (!employeesPath) return
    setFormError('')
    const payload = {
      ...values,
      phone: values.phone.trim() || null,
      email: values.email.trim().toLowerCase() || null,
      address: values.address.trim() || null,
    }
    try {
      if (editing) {
        await api.patch<ApiEnvelope<Employee>>(`${employeesPath}/${editing.id}`, payload)
        setSuccess('Employee updated')
      } else {
        await api.post<ApiEnvelope<Employee>>(employeesPath, payload)
        setSuccess('Employee added')
        setPage(1)
      }
      setEditorOpen(false)
      await loadEmployees(undefined, editing ? page : 1)
    } catch (requestError: unknown) {
      setFormError(getApiErrorMessage(requestError, 'Unable to save employee'))
    }
  })

  const openDetails = async (employee: Employee) => {
    if (!employeesPath) return
    setSelected(null)
    setDetailsLoading(true)
    setRecordError('')
    setRecordSuccess('')
    try {
      const { data } = await api.get<ApiEnvelope<EmployeeDetails>>(`${employeesPath}/${employee.id}`)
      setSelected(data.data)
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to load employee details'))
    } finally {
      setDetailsLoading(false)
    }
  }
  const refreshSelected = async () => {
    if (!employeesPath || !selected) return
    const { data } = await api.get<ApiEnvelope<EmployeeDetails>>(`${employeesPath}/${selected.id}`)
    setSelected(data.data)
    await loadEmployees()
  }
  const setActive = async (employee: Employee) => {
    if (!employeesPath) return
    try {
      await api.patch<ApiEnvelope<Employee>>(`${employeesPath}/${employee.id}`, { isActive: !employee.isActive })
      setSuccess(employee.isActive ? 'Employee archived' : 'Employee reactivated')
      await loadEmployees()
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Unable to update employee status'))
    }
  }

  const submitRecord = async (
    event: FormEvent<HTMLFormElement>,
    endpoint: 'attendance' | 'leaves' | 'salaries',
  ) => {
    event.preventDefault()
    if (!employeesPath || !selected) return
    const formElement = event.currentTarget
    setRecordError('')
    setRecordSuccess('')
    setRecordSaving(true)
    const formData = new FormData(event.currentTarget)
    const value = (key: string) => String(formData.get(key) ?? '')
    let payload: Record<string, unknown>
    if (endpoint === 'attendance') {
      const checkIn = value('checkIn')
      const checkOut = value('checkOut')
      payload = {
        date: value('date'),
        status: value('status'),
        checkIn: checkIn ? new Date(checkIn).toISOString() : null,
        checkOut: checkOut ? new Date(checkOut).toISOString() : null,
        overtimeHours: Number(value('overtimeHours') || 0),
        overtimePay: Number(value('overtimePay') || 0),
        notes: value('notes').trim() || null,
      }
    } else if (endpoint === 'leaves') {
      payload = { startDate: value('startDate'), endDate: value('endDate'), reason: value('reason').trim() }
    } else {
      payload = {
        periodMonth: Number(value('periodMonth')),
        periodYear: Number(value('periodYear')),
        amount: Number(value('amount')),
        overtimePay: Number(value('overtimePay') || 0),
        paidAt: value('paidAt'),
        note: value('note').trim() || null,
      }
    }
    try {
      await api.post<ApiEnvelope<unknown>>(`${employeesPath}/${selected.id}/${endpoint}`, payload)
      setRecordSuccess(endpoint === 'attendance' ? 'Attendance saved.' : endpoint === 'leaves' ? 'Leave request submitted.' : 'Salary payment recorded.')
      formElement.reset()
      await refreshSelected()
    } catch (requestError: unknown) {
      setRecordError(getApiErrorMessage(requestError, 'Unable to save this staff record'))
    } finally {
      setRecordSaving(false)
    }
  }

  const updateLeave = async (leave: EmployeeLeave, status: 'APPROVED' | 'REJECTED') => {
    if (!employeesPath || !selected) return
    setRecordError('')
    try {
      await api.patch<ApiEnvelope<EmployeeLeave>>(
        `${employeesPath}/${selected.id}/leaves/${leave.id}`,
        { status },
      )
      setRecordSuccess(`Leave ${status.toLowerCase()}.`)
      await refreshSelected()
    } catch (requestError: unknown) {
      setRecordError(getApiErrorMessage(requestError, 'Unable to update leave request'))
    }
  }
  const fieldError = (field: keyof EmployeeForm) => {
    const message = errors[field]?.message
    return typeof message === 'string' ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null
  }

  return (
    <section className="dashboard-page mx-auto max-w-[1440px]">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="dashboard-eyebrow">PEOPLE & PAYROLL</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Employees</h1><p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Employee records and staff operations</p></div>
        <button type="button" onClick={openNew} disabled={!businessId} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Plus size={17} /> Add employee</button>
      </header>
      <div className="dashboard-overview mt-7" aria-label="Employee summary"><div className="dashboard-overview__item"><div className="dashboard-overview__label"><UserRound size={16} /><span>Employees</span></div><p className="dashboard-overview__value">{total.toLocaleString('en-IN')}</p><span className="dashboard-overview__note">Matching current filter</span></div></div>
      {success && <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{success}</span><button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success"><X size={16} /></button></div>}
      {error && <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <label className="relative block"><Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" size={17} /><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search name, role or email" aria-label="Search employees" className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm outline-none focus:border-blue-500" /></label>
        <select value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value as 'true' | 'false' | ''); setPage(1) }} aria-label="Filter by employee status" className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="true">Active employees</option><option value="false">Archived employees</option><option value="">All employees</option></select>
      </div>
      <div className="dashboard-panel mt-5 overflow-hidden"><div className="overflow-x-auto"><table className="min-w-[900px] w-full border-collapse text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Position</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Joining date</th><th className="px-4 py-3 text-right">Monthly salary</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
        {isLoading ? <tr><td colSpan={6} className="px-4 py-14 text-center text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" /> Loading employees…</span></td></tr>
          : employees.length === 0 ? <tr><td colSpan={6} className="px-4 py-14 text-center"><p className="font-medium text-slate-700">{search ? 'No matching employees' : 'No employees yet'}</p><p className="mt-1 text-xs text-slate-500">Add staff details to begin tracking attendance and payroll.</p></td></tr>
            : employees.map((employee) => <tr key={employee.id} className="text-slate-700 hover:bg-slate-50/70"><td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{employee.name}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${employee.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{employee.isActive ? 'Active' : 'Archived'}</span></td><td className="px-4 py-3.5">{employee.position}</td><td className="px-4 py-3.5">{employee.email || employee.phone || '—'}</td><td className="px-4 py-3.5">{dateLabel(employee.joiningDate)}</td><td className="px-4 py-3.5 text-right tabular-nums">{currency(employee.salary)}</td><td className="px-4 py-3.5"><div className="flex justify-end gap-1"><button type="button" onClick={() => openEdit(employee)} className="rounded-md p-2 text-blue-700 hover:bg-blue-50" aria-label={`Edit ${employee.name}`} title="Edit"><Pencil size={15} /></button><button type="button" onClick={() => void openDetails(employee)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label={`Manage records for ${employee.name}`} title="Attendance, leave and salary"><CalendarCheck2 size={16} /></button><button type="button" onClick={() => void setActive(employee)} className="rounded-md px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100">{employee.isActive ? 'Archive' : 'Restore'}</button></div></td></tr>)}
      </tbody></table></div>{totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>Page {page} of {totalPages} · {total} employees</span><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages || isLoading} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}</div>

      {editorOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="employee-dialog-title" className="my-auto w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl"><header className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 id="employee-dialog-title" className="font-semibold text-slate-900">{editing ? 'Edit employee' : 'Add employee'}</h2><p className="mt-0.5 text-xs text-slate-500">Keep staff contact and salary information current</p></div><button type="button" onClick={() => setEditorOpen(false)} aria-label="Close dialog" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header><form onSubmit={saveEmployee} noValidate onChange={() => setFormError('')} className="space-y-4 p-5">{formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}<div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700 sm:col-span-2">Name<input {...register('name')} className={inputClass} />{fieldError('name')}</label><label className="text-sm font-medium text-slate-700">Phone<input type="tel" {...register('phone')} className={inputClass} />{fieldError('phone')}</label><label className="text-sm font-medium text-slate-700">Email<input type="email" {...register('email')} className={inputClass} />{fieldError('email')}</label><label className="text-sm font-medium text-slate-700">Position<input {...register('position')} className={inputClass} />{fieldError('position')}</label><label className="text-sm font-medium text-slate-700">Monthly salary<input type="number" min="0" step="0.01" {...register('salary', { valueAsNumber: true })} className={inputClass} />{fieldError('salary')}</label><label className="text-sm font-medium text-slate-700">Joining date<input type="date" {...register('joiningDate')} className={inputClass} />{fieldError('joiningDate')}</label><label className="text-sm font-medium text-slate-700 sm:col-span-2">Address<textarea rows={2} {...register('address')} className={inputClass} />{fieldError('address')}</label></div><footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setEditorOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-700">Cancel</button><button type="submit" disabled={isSubmitting} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Add employee'}</button></footer></form></section></div>}

      {(selected || detailsLoading) && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="staff-record-title" className="my-auto max-h-[95vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">{detailsLoading || !selected ? <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading staff records…</div> : <>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 id="staff-record-title" className="font-semibold text-slate-900">{selected.name}</h2><p className="mt-0.5 text-xs text-slate-500">{selected.position} · {currency(selected.salary)} monthly</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close staff records" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
        <div className="flex gap-1 border-b border-slate-100 px-5 pt-3">{(['attendance', 'leaves', 'salaries'] as StaffTab[]).map((value) => <button key={value} type="button" onClick={() => { setTab(value); setRecordError(''); setRecordSuccess('') }} className={`rounded-t-lg px-3 py-2 text-sm font-medium capitalize ${tab === value ? 'border-b-2 border-blue-700 text-blue-700' : 'text-slate-500 hover:text-slate-800'}`}>{value === 'salaries' ? 'Salary history' : value}</button>)}</div>
        <div className="space-y-4 p-5">{recordSuccess && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{recordSuccess}</p>}{recordError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{recordError}</p>}
          {tab === 'attendance' && <>
            <form onSubmit={(event) => void submitRecord(event, 'attendance')} className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-3 lg:grid-cols-6"><label className="text-xs font-medium text-slate-600">Date<input name="date" type="date" required defaultValue={today()} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Status<select name="status" className={inputClass}><option value="PRESENT">Present</option><option value="REMOTE">Remote</option><option value="HALF_DAY">Half day</option><option value="ABSENT">Absent</option></select></label><label className="text-xs font-medium text-slate-600">Check-in<input name="checkIn" type="datetime-local" className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Check-out<input name="checkOut" type="datetime-local" className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Overtime hours<input name="overtimeHours" type="number" min="0" max="24" step="0.25" defaultValue="0" className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Overtime pay<input name="overtimePay" type="number" min="0" step="0.01" defaultValue="0" className={inputClass} /></label><label className="text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-5">Note<input name="notes" maxLength={500} className={inputClass} /></label><button disabled={recordSaving} className="self-end rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{recordSaving ? 'Saving…' : 'Save attendance'}</button></form>
            <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Date</th><th className="py-2">Status</th><th className="py-2">Check-in</th><th className="py-2">Check-out</th><th className="py-2 text-right">Overtime</th><th className="py-2 text-right">Overtime pay</th></tr></thead><tbody className="divide-y divide-slate-100">{selected.attendance.map((item: EmployeeAttendance) => <tr key={item.id}><td className="py-2.5">{dateLabel(item.date)}</td><td className="py-2.5">{item.status.replace('_', ' ')}</td><td className="py-2.5">{item.checkIn ? new Date(item.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td><td className="py-2.5">{item.checkOut ? new Date(item.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td><td className="py-2.5 text-right">{item.overtimeHours} h</td><td className="py-2.5 text-right">{currency(item.overtimePay)}</td></tr>)}</tbody></table>{selected.attendance.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No attendance records yet.</p>}</div>
          </>}
          {tab === 'leaves' && <>
            <form onSubmit={(event) => void submitRecord(event, 'leaves')} className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-4"><label className="text-xs font-medium text-slate-600">From<input name="startDate" type="date" required className={inputClass} /></label><label className="text-xs font-medium text-slate-600">To<input name="endDate" type="date" required className={inputClass} /></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Reason<input name="reason" required minLength={2} maxLength={500} className={inputClass} /></label><button disabled={recordSaving} className="rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{recordSaving ? 'Saving…' : 'Request leave'}</button></form>
            <div className="space-y-2">{selected.leaves.map((leave: EmployeeLeave) => <div key={leave.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-3"><div><p className="text-sm font-medium text-slate-800">{dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</p><p className="mt-0.5 text-xs text-slate-500">{leave.reason}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{leave.status}</span>{leave.status === 'PENDING' && <><button type="button" onClick={() => void updateLeave(leave, 'APPROVED')} className="rounded-md bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700">Approve</button><button type="button" onClick={() => void updateLeave(leave, 'REJECTED')} className="rounded-md bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700">Reject</button></>}</div></div>)}{selected.leaves.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No leave requests yet.</p>}</div>
          </>}
          {tab === 'salaries' && <>
            <form onSubmit={(event) => void submitRecord(event, 'salaries')} className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-3 lg:grid-cols-6"><label className="text-xs font-medium text-slate-600">Month<select name="periodMonth" defaultValue={new Date().getMonth() + 1} className={inputClass}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2020, index, 1))}</option>)}</select></label><label className="text-xs font-medium text-slate-600">Year<input name="periodYear" type="number" min="2000" max="2200" defaultValue={new Date().getFullYear()} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Salary amount<input name="amount" type="number" min="0" step="0.01" required defaultValue={Number(selected.salary)} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Overtime pay<input name="overtimePay" type="number" min="0" step="0.01" defaultValue="0" className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Paid date<input name="paidAt" type="date" required defaultValue={today()} className={inputClass} /></label><label className="text-xs font-medium text-slate-600">Note<input name="note" maxLength={500} className={inputClass} /></label><button disabled={recordSaving} className="rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-1">{recordSaving ? 'Saving…' : 'Record salary'}</button></form>
            <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Period</th><th className="py-2">Paid date</th><th className="py-2 text-right">Salary</th><th className="py-2 text-right">Overtime</th><th className="py-2">Note</th></tr></thead><tbody className="divide-y divide-slate-100">{selected.salaries.map((salary) => <tr key={salary.id}><td className="py-2.5">{new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(salary.periodYear, salary.periodMonth - 1, 1)))} {salary.periodYear}</td><td className="py-2.5">{dateLabel(salary.paidAt)}</td><td className="py-2.5 text-right">{currency(salary.amount)}</td><td className="py-2.5 text-right">{currency(salary.overtimePay)}</td><td className="py-2.5">{salary.note || '—'}</td></tr>)}</tbody></table>{selected.salaries.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No salary payments recorded.</p>}</div>
          </>}
        </div></>}</section></div>}
    </section>
  )
}
