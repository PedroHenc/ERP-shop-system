import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelPayable,
  createPayable,
  createPayableFromOrder,
  fetchPayable,
  fetchPayables,
  payPayable,
  updatePayable,
} from './api'
import type { Payable, PayableFromOrderRequest, PayableQuery, PayableRequest, PaymentRequest } from './types'

export const payableKeys = {
  all: ['payables'] as const,
  list: (query: PayableQuery) => [...payableKeys.all, 'list', query] as const,
  detail: (id: number) => [...payableKeys.all, 'detail', id] as const,
  ofOrder: (orderId: number) => [...payableKeys.all, 'of-order', orderId] as const,
}

export function usePayables(query: PayableQuery) {
  return useQuery({
    queryKey: payableKeys.list(query),
    queryFn: ({ signal }) => fetchPayables(query, signal),
    placeholderData: keepPreviousData,
  })
}

export function usePayable(id: number) {
  return useQuery({ queryKey: payableKeys.detail(id), queryFn: ({ signal }) => fetchPayable(id, signal) })
}

/** The bill of a purchase order, or null: an order has at most one that is not cancelled. */
export function useOrderPayable(orderId: number, enabled = true) {
  return useQuery({
    queryKey: payableKeys.ofOrder(orderId),
    queryFn: ({ signal }) => fetchPayables({ page: 0, size: 100, purchaseOrderId: orderId }, signal),
    select: (page) => page.content.find((payable) => payable.status !== 'CANCELLED') ?? null,
    enabled,
  })
}

function usePayableMutation<T>(fn: (variables: T) => Promise<Payable>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (payable) => {
      queryClient.setQueryData(payableKeys.detail(payable.id), payable)
      return queryClient.invalidateQueries({ queryKey: payableKeys.all })
    },
  })
}

export function useCreatePayable() {
  return usePayableMutation((body: PayableRequest) => createPayable(body))
}

export function useCreatePayableFromOrder(orderId: number) {
  return usePayableMutation((body: PayableFromOrderRequest) => createPayableFromOrder(orderId, body))
}

export function useUpdatePayable(id: number) {
  return usePayableMutation((body: PayableRequest) => updatePayable(id, body))
}

export function usePayPayable(id: number) {
  return usePayableMutation((body: PaymentRequest) => payPayable(id, body))
}

export function useCancelPayable(id: number) {
  return usePayableMutation(() => cancelPayable(id))
}
