export interface Customer {
  id: string
  businessId: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface CustomerListData {
  customers: Customer[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
