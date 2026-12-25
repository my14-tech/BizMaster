export interface Product {
  id: string
  businessId: string
  name: string
  sku: string
  category: string
  description: string | null
  purchasePrice: number | string
  sellingPrice: number | string
  quantity: number
  unit: string
  lowStockThreshold: number
  createdAt: string
  updatedAt: string
}

export interface ProductSummary {
  totalProducts: number
  totalStock: number
  lowStockProducts: number
}

export interface ProductListData {
  products: Product[]
  categories: string[]
  summary: ProductSummary
}
