export type TransactionType = 'INCOME' | 'EXPENSE'

export interface BusinessTransaction {
  id: string
  businessId: string
  customerId: string | null
  type: TransactionType
  amount: number | string
  category: string
  description: string | null
  transactionDate: string
  createdAt: string
  updatedAt: string
  customer: { id: string; name: string } | null
}

export interface TransactionListData {
  transactions: BusinessTransaction[]
  categories: string[]
  summary: {
    totalIncome: number
    totalExpenses: number
    net: number
  }
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
