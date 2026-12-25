export interface BusinessReport {
  range: { from: string; to: string; period: 'DAILY' | 'WEEKLY' | 'MONTHLY' }
  summary: {
    sales: number
    expenses: number
    profit: number
    receivables: number
    invoiceCount: number
    expenseCount: number
  }
  trend: Array<{ period: string; sales: number; expenses: number }>
  topCustomers: Array<{
    customerId: string
    name: string
    purchases: number
    invoiceCount: number
  }>
  inventory: {
    totalProducts: number
    totalUnits: number
    lowStockProducts: number
    valuationAtCost: number
    lowStock: Array<{
      id: string
      name: string
      sku: string
      quantity: number
      lowStockThreshold: number
    }>
  }
}
