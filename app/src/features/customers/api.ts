import { request } from '@/shared/api/http'
import type { Customer, CustomerListParams, CustomerPage, CustomerRequest } from './types'

export function fetchCustomersPage(params: CustomerListParams, signal?: AbortSignal): Promise<CustomerPage> {
  return request<CustomerPage>('/customers/page', { query: { ...params }, signal })
}

/** Active customers matching the term, for picking one on a sale. */
export function searchCustomers(term: string, signal?: AbortSignal): Promise<CustomerPage> {
  return request<CustomerPage>('/customers/page', {
    query: { search: term || undefined, active: true, page: 0, size: 8, sortBy: 'name', direction: 'ASC' },
    signal,
  })
}

export function fetchCustomer(id: number, signal?: AbortSignal): Promise<Customer> {
  return request<Customer>(`/customers/${id}`, { signal })
}

export function createCustomer(body: CustomerRequest): Promise<Customer> {
  return request<Customer>('/customers', { method: 'POST', body })
}

export function updateCustomer(id: number, body: CustomerRequest): Promise<Customer> {
  return request<Customer>(`/customers/${id}`, { method: 'PUT', body })
}

export function setCustomerStatus(id: number, active: boolean): Promise<Customer> {
  return request<Customer>(`/customers/${id}/status`, { method: 'PATCH', body: { active } })
}
