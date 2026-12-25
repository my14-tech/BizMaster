import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { LoaderCircle, Save, Settings2, X } from 'lucide-react'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'
import { useBusinessCurrency } from '../context/BusinessCurrencyContext'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import { supportedCurrencies } from '../utils/currency'

const settingsSchema = z.object({
  currency: z.enum(supportedCurrencies),
  timezone: z.string().trim().min(1, 'Enter a timezone').max(64),
  fiscalYearStart: z.number().int().min(1).max(12),
  allowNegativeStock: z.boolean(),
})
type SettingsForm = z.infer<typeof settingsSchema>
const defaultSettings: SettingsForm = {
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  fiscalYearStart: 4,
  allowNegativeStock: false,
}
const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

export function SettingsPage() {
  const { activeBusiness } = useAuth()
  const { setCurrency } = useBusinessCurrency()
  const businessId = activeBusiness?.id
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [success, setSuccess] = useState('')
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: defaultSettings,
  })
  const path = businessId ? `/businesses/${encodeURIComponent(businessId)}/settings` : null

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!path) {
      setIsLoading(false)
      setLoadError('Select an active business to manage settings.')
      return
    }
    setIsLoading(true)
    setLoadError('')
    try {
      const { data } = await api.get<ApiEnvelope<SettingsForm>>(path, { signal })
      const settings = settingsSchema.parse(data.data)
      reset(settings)
      setCurrency(settings.currency)
    } catch (requestError: unknown) {
      if (!axios.isCancel(requestError)) {
        setLoadError(getApiErrorMessage(requestError, 'Unable to load business settings'))
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [path, reset, setCurrency])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const save = handleSubmit(async (values) => {
    if (!path) {
      setSaveError('Select an active business to manage settings.')
      return
    }
    setSaveError('')
    setSuccess('')
    try {
      const { data } = await api.patch<ApiEnvelope<SettingsForm>>(path, values)
      const settings = settingsSchema.parse(data.data)
      reset(settings)
      setCurrency(settings.currency)
      setSuccess('Business settings saved.')
    } catch (requestError: unknown) {
      setSaveError(getApiErrorMessage(requestError, 'Unable to save business settings'))
    }
  })
  const fieldError = (field: keyof SettingsForm) => {
    const message = errors[field]?.message
    return typeof message === 'string' ? <span className="mt-1 block text-xs text-red-600">{message}</span> : null
  }

  return (
    <section className="dashboard-page mx-auto max-w-[1000px]">
      <header>
        <p className="dashboard-eyebrow">PREFERENCES</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Business settings</h1>
        <p className="mt-1 text-sm text-slate-500">{activeBusiness?.name ?? 'Your business'} · Regional formats and inventory policy</p>
      </header>

      {success && <div role="status" className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{success}</span><button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success"><X size={16} /></button></div>}
      {(loadError || saveError) && <div role="alert" className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{loadError || saveError}</span><button type="button" onClick={() => { setLoadError(''); setSaveError('') }} aria-label="Dismiss error"><X size={16} /></button></div>}

      <form onSubmit={save} className="dashboard-panel mt-6 p-5 sm:p-7">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-blue-700"><Settings2 size={19} /></div>
          <div><h2 className="font-semibold text-slate-900">Regional and inventory preferences</h2><p className="mt-1 text-sm text-slate-500">These settings apply to this business only.</p></div>
        </div>
        {isLoading ? <div role="status" className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> Loading settings…</div> : (
          <>
            <div className="grid gap-5 py-6 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Currency
                <select {...register('currency')} className={inputClass} aria-invalid={Boolean(errors.currency)}>
                  {supportedCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                </select>
                {fieldError('currency')}
              </label>
              <label className="text-sm font-medium text-slate-700">Timezone
                <input {...register('timezone')} placeholder="Asia/Kolkata" className={inputClass} aria-invalid={Boolean(errors.timezone)} />
                {fieldError('timezone')}
              </label>
              <label className="text-sm font-medium text-slate-700">Fiscal year starts in
                <select {...register('fiscalYearStart', { valueAsNumber: true })} className={inputClass} aria-invalid={Boolean(errors.fiscalYearStart)}>
                  {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, index, 1)))}</option>)}
                </select>
                {fieldError('fiscalYearStart')}
              </label>
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-4 text-sm">
                <input type="checkbox" {...register('allowNegativeStock')} className="mt-0.5 h-4 w-4 accent-blue-700" />
                <span><span className="font-medium text-slate-800">Allow stock to go below zero</span><span className="mt-1 block text-xs leading-5 text-slate-500">Enable only if your workflow allows recording sales before inventory is received.</span></span>
              </label>
            </div>
            <footer className="flex justify-end border-t border-slate-100 pt-4">
              <button type="submit" disabled={isSubmitting || !businessId} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"><Save size={16} />{isSubmitting ? 'Saving…' : 'Save settings'}</button>
            </footer>
          </>
        )}
      </form>
    </section>
  )
}
