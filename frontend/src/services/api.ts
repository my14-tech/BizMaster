import axios, { type InternalAxiosRequestConfig } from 'axios'
import type { ApiEnvelope } from '../types/auth'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL?.trim() || 'http://127.0.0.1:5000/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let accessToken: string | null = null
let refreshRequest: Promise<string> | null = null

export function setApiAccessToken(token: string | null) {
  accessToken = token
}

export function refreshAccessToken(): Promise<string> {
  if (!refreshRequest) {
    refreshRequest = api
      .post<ApiEnvelope<{ accessToken: string }>>('/auth/refresh')
      .then(({ data }) => {
        setApiAccessToken(data.data.accessToken)
        return data.data.accessToken
      })
      .finally(() => {
        refreshRequest = null
      })
  }

  return refreshRequest
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  const businessId = localStorage.getItem('bizmanager_business_id')
  if (businessId) {
    config.headers['X-Business-ID'] = businessId
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error)
    }

    const request = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined
    const path = request?.url?.split('?')[0]
    const isAuthRequest = [
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/logout',
    ].includes(path ?? '')

    if (!request || request._retry || isAuthRequest) {
      return Promise.reject(error)
    }

    request._retry = true
    try {
      await refreshAccessToken()
      return await api(request)
    } catch {
      setApiAccessToken(null)
      window.dispatchEvent(new Event('bizmanager:auth-expired'))
      return Promise.reject(error)
    }
  },
)

interface ApiErrorResponse {
  message?: unknown
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const message = error.response?.data?.message
    if (typeof message === 'string' && message.trim()) {
      return message
    }
    if (!error.response) {
      return 'Unable to connect to the server. Please try again.'
    }
  }

  return fallback
}
