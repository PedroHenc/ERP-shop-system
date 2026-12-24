import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createCustomer, fetchCustomer, fetchCustomersPage, searchCustomers, setCustomerStatus, updateCustomer } from './api'
import type { CustomerListParams, CustomerRequest } from './types'

export const customerKeys = {
  all: ['customers'] as const,
  list: (params: CustomerListParams) => [...customerKeys.all, 'list', params] as const,
  search: (term: string) => [...customerKeys.all, 'search', term] as const,
  detail: (id: number) => [...customerKeys.all, 'detail', id] as const,
}

export function useCustomersPage(params: CustomerListParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomersPage(params, signal),
    placeholderData: keepPreviousData,
  })
}

export function useCustomerSearch(term: string, enabled: boolean) {
  return useQuery({
    queryKey: customerKeys.search(term),
    queryFn: ({ signal }) => searchCustomers(term, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useCustomer(id: number | undefined) {
  return useQuery({
    queryKey: customerKeys.detail(id ?? -1),
    queryFn: ({ signal }) => fetchCustomer(id as number, signal),
    enabled: id !== undefined,
    // Always revalidate on mount: the edit form snapshots this data, so it must not start from a stale cache.
    refetchOnMount: 'always',
  })
}

export function useCreateCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CustomerRequest) => createCustomer(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.all }),
  })
}

export function useUpdateCustomer(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CustomerRequest) => updateCustomer(id, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: customerKeys.all }),
        // Sales show their customer's current name.
        queryClient.invalidateQueries({ queryKey: ['sales'] }),
      ]),
  })
}

export function useSetCustomerStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => setCustomerStatus(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.all }),
  })
}
