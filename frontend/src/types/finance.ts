import type { Invoice, InvoiceStatus } from './invoice'

export type ObligationStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE'
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'UPI' | 'OTHER'
export type ReminderStatus = 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING'

export interface PurchaseItem {
  id: string
  productId: string | null
  productName: string
  sku: string
  quantity: number
  unitCost: number | string
  lineTotal: number | string
}

export interface PurchasePayment {
  id: string
  amount: number | string
  method: PaymentMethod
  paymentDate: string
  note: string | null
}

export interface Purchase {
  id: string
  purchaseNumber: string
  supplierId: string
  supplierName: string
  purchaseDate: string
  dueDate: string | null
  subtotal: number | string
  totalAmount: number | string
  amountPaid: number | string
  balance: number
  status: InvoiceStatus
  displayStatus: ObligationStatus
  notes: string | null
  supplier?: { id: string; name: string; phone?: string | null; email?: string | null }
  _count?: { items: number }
  items?: PurchaseItem[]
  payments?: PurchasePayment[]
}

export interface PurchaseListData {
  purchases: Purchase[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface Receivable extends Invoice {
  balance: number
  displayStatus: ObligationStatus
}

export interface ReceivableListData {
  receivables: Receivable[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface DashboardReminder {
  id: string
  type: 'RECEIVABLE' | 'PAYABLE'
  reference: string
  partyName: string
  totalAmount: number
  paidAmount: number
  balance: number
  dueDate: string
  status: ReminderStatus
}

export interface DashboardData {
  asOf: string
  summary: {
    sales: number
    expenses: number
    profit: number
    receivables: number
    payables: number
    totalProducts: number
    totalUnits: number
    lowStockProducts: number
    totalCustomers: number
  }
  trend: Array<{ period: string; sales: number; expenses: number }>
  recentTransactions: Array<{
    id: string
    type: 'INCOME' | 'EXPENSE'
    amount: number | string
    category: string
    description: string | null
    transactionDate: string
    customer: { name: string } | null
    supplier: { name: string } | null
  }>
  reminders: DashboardReminder[]
}
