import { PAGE_SIZES, createListParams } from '@/shared/list/list-params'
import { isIsoDate } from './due'
import type { PayableQuery } from './types'

export { PAGE_SIZES }

/** The tabs of the list: the open bills by default. "Overdue" is not a status, but open past its due date. */
export const PAYABLE_VIEWS = ['open', 'overdue', 'paid', 'cancelled', 'all'] as const
export type PayableView = (typeof PAYABLE_VIEWS)[number]

/** The API sorts by due date: the single sort field only satisfies the shared list helpers. */
export const payableListParams = createListParams({
  sortFields: ['dueDate'],
  defaultSort: 'dueDate',
  filters: { view: 'text', search: 'text', supplierId: 'id', dueFrom: 'text', dueTo: 'text' },
})

export type PayableListParams = typeof payableListParams.defaults

export function toPayableView(value: string | undefined): PayableView {
  return (PAYABLE_VIEWS as readonly string[]).includes(value ?? '') ? (value as PayableView) : 'open'
}

const VIEW_QUERY: Record<PayableView, Pick<PayableQuery, 'status' | 'overdue'>> = {
  open: { status: 'OPEN' },
  overdue: { overdue: true },
  paid: { status: 'PAID' },
  cancelled: { status: 'CANCELLED' },
  all: {},
}

function day(value: string | undefined): string | undefined {
  return value !== undefined && isIsoDate(value) ? value : undefined
}

export function toPayableQuery(params: PayableListParams): PayableQuery {
  return {
    page: params.page,
    size: params.size,
    ...VIEW_QUERY[toPayableView(params.view)],
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    search: params.search,
    supplierId: params.supplierId,
    dueFrom: day(params.dueFrom),
    dueTo: day(params.dueTo),
  }
}
