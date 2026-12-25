import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import axios from 'axios'
import { api, getApiErrorMessage } from '../services/api'
import type { ApiEnvelope } from '../types/auth'
import {
  formatCompactCurrency as formatCompactMoney,
  formatCurrency as formatMoney,
  isSupportedCurrency,
  type SupportedCurrency,
} from '../utils/currency'
import { useAuth } from './AuthContext'

interface BusinessCurrencyValue {
  currency: SupportedCurrency
  setCurrency: (currency: SupportedCurrency) => void
  formatCurrency: (value: number | string) => string
  formatCompactCurrency: (value: number | string) => string
  error: string
}

const BusinessCurrencyContext = createContext<BusinessCurrencyValue | undefined>(undefined)

interface BusinessSettingsResponse {
  currency: string
}

function currencyStorageKey(businessId: string) {
  return `bizmanager_currency_${businessId}`
}

export function BusinessCurrencyProvider({ children }: { children: ReactNode }) {
  const { activeBusiness } = useAuth()
  const businessId = activeBusiness?.id
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    const stored = businessId ? localStorage.getItem(currencyStorageKey(businessId)) : null
    return stored && isSupportedCurrency(stored) ? stored : 'INR'
  })
  const [error, setError] = useState('')

  const setCurrency = useCallback((nextCurrency: SupportedCurrency) => {
    setCurrencyState(nextCurrency)
    if (businessId) localStorage.setItem(currencyStorageKey(businessId), nextCurrency)
  }, [businessId])

  useEffect(() => {
    if (!businessId) {
      setCurrencyState('INR')
      setError('')
      return
    }

    const controller = new AbortController()
    const stored = localStorage.getItem(currencyStorageKey(businessId))
    setCurrencyState(stored && isSupportedCurrency(stored) ? stored : 'INR')
    setError('')
    void api.get<ApiEnvelope<BusinessSettingsResponse>>(
      `/businesses/${encodeURIComponent(businessId)}/settings`,
      { signal: controller.signal },
    ).then(({ data }) => {
      if (!isSupportedCurrency(data.data.currency)) {
        throw new Error('The saved business currency is not supported. Update it in Settings.')
      }
      setCurrency(data.data.currency)
    }).catch((requestError: unknown) => {
      if (!axios.isCancel(requestError)) {
        setError(getApiErrorMessage(requestError, 'Unable to load the saved business currency'))
      }
    })
    return () => controller.abort()
  }, [businessId, setCurrency])

  const format = useCallback(
    (value: number | string) => formatMoney(value, currency),
    [currency],
  )
  const formatCompact = useCallback(
    (value: number | string) => formatCompactMoney(value, currency),
    [currency],
  )
  const value = useMemo(
    () => ({ currency, setCurrency, formatCurrency: format, formatCompactCurrency: formatCompact, error }),
    [currency, error, format, formatCompact, setCurrency],
  )

  return (
    <BusinessCurrencyContext.Provider value={value}>
      {error && <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</div>}
      {children}
    </BusinessCurrencyContext.Provider>
  )
}

export function useBusinessCurrency() {
  const context = useContext(BusinessCurrencyContext)
  if (!context) throw new Error('useBusinessCurrency must be used within BusinessCurrencyProvider')
  return context
}
