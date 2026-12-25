export type InvoiceStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'

export interface InvoiceItem {
  id: string
  productId: string | null
  productName: string
  sku: string
  quantity: number
  unitPrice: number | string
  lineTotal: number | string
}

export interface InvoicePayment {
  id: string
  amount: number | string
  method: string
  paymentDate: string
  note: string | null
}

export interface Invoice {
  id: string
  invoiceNumber: string
  customerId: string | null
  customerName: string
  customerPhone: string | null
  status: InvoiceStatus
  subtotal: number | string
  discount: number | string
  totalAmount: number | string
  amountPaid: number | string
  issueDate: string
  dueDate: string | null
  notes: string | null
  customer: { id: string; name: string; email?: string | null; phone?: string | null; address?: string | null } | null
  _count?: { items: number }
  items?: InvoiceItem[]
  payments?: InvoicePayment[]
}

export interface InvoiceListData {
  invoices: Invoice[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
