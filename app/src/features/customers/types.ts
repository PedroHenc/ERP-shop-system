export interface Customer {
  id: number
  version: number
  name: string
  phone: string | null
  email: string | null
  active: boolean
  createdDate: string
  lastModifiedDate: string
}

export interface CustomerRequest {
  name: string
  phone: string | null
  email: string | null
  active: boolean
  version: number | null
}

export interface CustomerPage {
  content: Customer[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

export type { CustomerListParams, CustomerSortField } from './list-params'
