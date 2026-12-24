export const PAYABLE_STATUSES = ['OPEN', 'PAID', 'CANCELLED'] as const
export type PayableStatus = (typeof PAYABLE_STATUSES)[number]

export const PAYABLE_PAYMENT_METHODS = ['PIX', 'BOLETO', 'BANK_TRANSFER', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD'] as const
export type PayablePaymentMethod = (typeof PAYABLE_PAYMENT_METHODS)[number]

export interface PayableSummary {
  id: number
  description: string
  supplierId: number | null
  supplierName: string | null
  /** The received order this bill pays; null when it was typed in. */
  purchaseOrderId: number | null
  purchaseOrderNumber: number | null
  amount: number
  /** Calendar day, e.g. "2026-02-10". */
  dueDate: string
  status: PayableStatus
  paidOn: string | null
}

export interface Payable extends PayableSummary {
  notes: string | null
  createdByName: string | null
  createdAt: string
  paymentMethod: PayablePaymentMethod | null
  paidAt: string | null
  paidByName: string | null
  cancelledAt: string | null
  cancelledByName: string | null
}

export interface PayablePage {
  content: PayableSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface PayableQuery {
  page: number
  size: number
  status?: PayableStatus
  overdue?: boolean
  /** IANA zone whose "today" decides what is overdue. */
  zone?: string
  supplierId?: number
  purchaseOrderId?: number
  search?: string
  dueFrom?: string
  dueTo?: string
}

export interface PayableRequest {
  description: string
  supplierId: number | null
  amount: number
  dueDate: string
  notes: string | null
}

/** Supplier and amount come from the order. */
export type PayableFromOrderRequest = Pick<PayableRequest, 'description' | 'dueDate' | 'notes'>

export interface PaymentRequest {
  paidOn: string
  paymentMethod: PayablePaymentMethod
}
