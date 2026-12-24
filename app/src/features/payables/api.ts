import { request } from '@/shared/api/http'
import type { Payable, PayableFromOrderRequest, PayablePage, PayableQuery, PayableRequest, PaymentRequest } from './types'

export function fetchPayables(query: PayableQuery, signal?: AbortSignal): Promise<PayablePage> {
  return request<PayablePage>('/payables/page', { query: { ...query }, signal })
}

export function fetchPayable(id: number, signal?: AbortSignal): Promise<Payable> {
  return request<Payable>(`/payables/${id}`, { signal })
}

export function createPayable(body: PayableRequest): Promise<Payable> {
  return request<Payable>('/payables', { method: 'POST', body })
}

export function createPayableFromOrder(orderId: number, body: PayableFromOrderRequest): Promise<Payable> {
  return request<Payable>(`/payables/from-purchase-order/${orderId}`, { method: 'POST', body })
}

export function updatePayable(id: number, body: PayableRequest): Promise<Payable> {
  return request<Payable>(`/payables/${id}`, { method: 'PUT', body })
}

export function payPayable(id: number, body: PaymentRequest): Promise<Payable> {
  return request<Payable>(`/payables/${id}/pay`, { method: 'POST', body })
}

export function cancelPayable(id: number): Promise<Payable> {
  return request<Payable>(`/payables/${id}/cancel`, { method: 'POST' })
}
