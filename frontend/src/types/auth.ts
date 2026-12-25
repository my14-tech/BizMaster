export interface AuthUser {
  id: string
  name: string
  email: string
}

export interface BusinessSummary {
  id: string
  name: string
  role: string
  category?: string
  logoUrl?: string | null
}

export interface ApiEnvelope<T> {
  success: boolean
  data: T
}

export interface LoginResponse {
  user: AuthUser
  businesses: BusinessSummary[]
  accessToken: string
}

export interface RegisterResponse {
  user: AuthUser
  business: {
    id: string
    name: string
    category: string
    logoUrl?: string | null
  }
  accessToken: string
}
