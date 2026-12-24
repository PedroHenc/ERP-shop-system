import { PAGE_SIZES, createListParams } from '@/shared/list/list-params'

export { PAGE_SIZES }

/** `search` matches the name, the email or the phone. */
export const customerListParams = createListParams({
  sortFields: ['name', 'active'],
  defaultSort: 'name',
  filters: { search: 'text', active: 'boolean' },
})

export type CustomerListParams = typeof customerListParams.defaults
export type CustomerSortField = CustomerListParams['sortBy']
