export interface Supplier {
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

export interface SupplierListData {
  suppliers: Supplier[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
