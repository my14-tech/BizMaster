import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { refreshAccessToken, setApiAccessToken } from '../services/api'
import type { AuthUser, BusinessSummary } from '../types/auth'

interface AuthContextValue {
  user: AuthUser | null
  businesses: BusinessSummary[]
  activeBusiness: BusinessSummary | null
  accessToken: string | null
  isInitializing: boolean
  login: (data: {
    user: AuthUser
    businesses: BusinessSummary[]
    accessToken: string
  }) => void
  register: (data: {
    user: AuthUser
    business: BusinessSummary
    accessToken: string
  }) => void
  selectBusiness: (business: BusinessSummary) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    JSON.parse(localStorage.getItem('bizmanager_user') ?? 'null'),
  )
  const [businesses, setBusinesses] = useState<BusinessSummary[]>(() =>
    JSON.parse(localStorage.getItem('bizmanager_businesses') ?? '[]'),
  )
  const [activeBusiness, setActiveBusiness] = useState<BusinessSummary | null>(() =>
    JSON.parse(localStorage.getItem('bizmanager_active_business') ?? 'null'),
  )
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    let active = true

    const clearSession = () => {
      setUser(null)
      setBusinesses([])
      setActiveBusiness(null)
      setAccessToken(null)
      setApiAccessToken(null)
      localStorage.removeItem('bizmanager_user')
      localStorage.removeItem('bizmanager_businesses')
      localStorage.removeItem('bizmanager_active_business')
      localStorage.removeItem('bizmanager_access_token')
      localStorage.removeItem('bizmanager_business_id')
    }

    const handleAuthExpired = () => {
      clearSession()
      setIsInitializing(false)
    }

    localStorage.removeItem('bizmanager_access_token')
    window.addEventListener('bizmanager:auth-expired', handleAuthExpired)

    void refreshAccessToken()
      .then((token) => {
        if (active) {
          setAccessToken(token)
        }
      })
      .catch(() => {
        if (active) {
          clearSession()
        }
      })
      .finally(() => {
        if (active) {
          setIsInitializing(false)
        }
      })

    return () => {
      active = false
      window.removeEventListener('bizmanager:auth-expired', handleAuthExpired)
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      businesses,
      activeBusiness,
      accessToken,
      isInitializing,
      login: ({ user: nextUser, businesses: nextBusinesses, accessToken: token }) => {
        const currentBusiness = nextBusinesses[0] ?? null
        setUser(nextUser)
        setBusinesses(nextBusinesses)
        setActiveBusiness(currentBusiness)
        setAccessToken(token)
        setApiAccessToken(token)
        localStorage.setItem('bizmanager_user', JSON.stringify(nextUser))
        localStorage.setItem('bizmanager_businesses', JSON.stringify(nextBusinesses))
        localStorage.setItem('bizmanager_active_business', JSON.stringify(currentBusiness))
        localStorage.removeItem('bizmanager_access_token')
        if (currentBusiness) {
          localStorage.setItem('bizmanager_business_id', currentBusiness.id)
        } else {
          localStorage.removeItem('bizmanager_business_id')
        }
      },
      register: ({ user: nextUser, business, accessToken: token }) => {
        setUser(nextUser)
        setBusinesses([business])
        setActiveBusiness(business)
        setAccessToken(token)
        setApiAccessToken(token)
        localStorage.setItem('bizmanager_user', JSON.stringify(nextUser))
        localStorage.setItem('bizmanager_businesses', JSON.stringify([business]))
        localStorage.setItem('bizmanager_active_business', JSON.stringify(business))
        localStorage.removeItem('bizmanager_access_token')
        localStorage.setItem('bizmanager_business_id', business.id)
      },
      selectBusiness: (business) => {
        setActiveBusiness(business)
        localStorage.setItem('bizmanager_active_business', JSON.stringify(business))
        localStorage.setItem('bizmanager_business_id', business.id)
      },
      logout: () => {
        setUser(null)
        setBusinesses([])
        setActiveBusiness(null)
        setAccessToken(null)
        setApiAccessToken(null)
        localStorage.removeItem('bizmanager_user')
        localStorage.removeItem('bizmanager_businesses')
        localStorage.removeItem('bizmanager_active_business')
        localStorage.removeItem('bizmanager_access_token')
        localStorage.removeItem('bizmanager_business_id')
      },
    }),
    [accessToken, activeBusiness, businesses, isInitializing, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
