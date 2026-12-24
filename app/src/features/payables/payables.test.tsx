import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { PurchaseOrder } from '@/features/purchases/types'
import { renderRoute } from '@/test/render'
import { API, server } from '@/test/server'
import { toIsoDate } from './due'
import type { Payable, PayableSummary } from './types'

function day(offset: number): string {
  const now = new Date()
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset))
}

function summary(overrides: Partial<PayableSummary> = {}): PayableSummary {
  return {
    id: 1,
    description: 'Rent',
    supplierId: null,
    supplierName: null,
    purchaseOrderId: null,
    purchaseOrderNumber: null,
    amount: 1500.5,
    dueDate: day(5),
    status: 'OPEN',
    paidOn: null,
    ...overrides,
  }
}

function bill(overrides: Partial<Payable> = {}): Payable {
  return {
    ...summary(),
    notes: null,
    createdByName: 'Ana',
    createdAt: '2026-11-01T10:00:00Z',
    paymentMethod: null,
    paidAt: null,
    paidByName: null,
    cancelledAt: null,
    cancelledByName: null,
    ...overrides,
  }
}

const receivedOrder: PurchaseOrder = {
  id: 7,
  number: 12,
  status: 'RECEIVED',
  supplierId: 3,
  supplierName: 'Distri',
  notes: null,
  total: 80,
  receivedTotal: 72,
  createdByName: 'Ana',
  createdAt: '2026-11-01T10:00:00Z',
  orderedAt: null,
  receivedAt: '2026-11-02T10:00:00Z',
  receivedByName: 'Ana',
  cancelledAt: null,
  items: [],
}

/** Serves the list and records each page query. */
function serveList(content: PayableSummary[]) {
  const queries: URLSearchParams[] = []
  server.use(
    http.get(`${API}/payables/page`, ({ request }) => {
      queries.push(new URL(request.url).searchParams)
      return HttpResponse.json({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 })
    }),
    http.get(`${API}/suppliers/page`, () =>
      HttpResponse.json({ content: [{ id: 3, legalName: 'Distribuidora Ltda', tradeName: 'Distri', active: true }] }),
    ),
  )
  return queries
}

describe('Bills list', () => {
  it('starts with the open bills and flags the overdue ones', async () => {
    const queries = serveList([
      summary({ id: 1, description: 'Electricity', dueDate: day(-3) }),
      summary({ id: 2, description: 'Rent', dueDate: day(0) }),
    ])
    renderRoute('/payables')
    const list = await screen.findByRole('list', { name: 'Bills to pay' })
    const [late, today] = await within(list).findAllByRole('listitem')
    expect(within(late).getByRole('link', { name: /Electricity/ })).toHaveAttribute('href', '/payables/1')
    expect(late).toHaveTextContent('3 days overdue')
    expect(late).toHaveTextContent('$1,500.50')
    expect(today).toHaveTextContent('Due today')
    expect(today).not.toHaveTextContent('overdue')
    expect(queries[0].get('status')).toBe('OPEN')
  })

  it('sends the filters to the API', async () => {
    const queries = serveList([summary()])
    const { user, router } = renderRoute('/payables')
    await user.click(await screen.findByRole('tab', { name: /Overdue/ }))
    await waitFor(() => expect(queries.at(-1)?.get('overdue')).toBe('true'))
    expect(queries.at(-1)?.get('zone')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    expect(queries.at(-1)?.has('status')).toBe(false)

    await user.type(screen.getByRole('searchbox', { name: 'Search bill or supplier' }), 'rent')
    await waitFor(() => expect(queries.at(-1)?.get('search')).toBe('rent'))

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.click(await screen.findByRole('combobox', { name: 'Supplier' }))
    await user.click(await screen.findByRole('option', { name: 'Distri' }))
    await waitFor(() => expect(queries.at(-1)?.get('supplierId')).toBe('3'))
    expect(router.state.location.search).toContain('view=overdue')
  })

  it('takes the due dates and the page from the address', async () => {
    const queries = serveList([summary()])
    renderRoute('/payables?view=all&dueFrom=2026-01-01&dueTo=2026-02-30&page=2')
    await screen.findByRole('list', { name: 'Bills to pay' })
    expect(queries[0].get('dueFrom')).toBe('2026-01-01')
    // Not a real day: ignored.
    expect(queries[0].has('dueTo')).toBe(false)
    expect(queries[0].get('page')).toBe('2')
    expect(queries[0].has('status')).toBe(false)
  })

  it('records a payment from the list', async () => {
    serveList([summary({ id: 1, description: 'Rent' }), summary({ id: 2, description: 'Old', status: 'PAID', paidOn: day(-1) })])
    const paid = vi.fn()
    server.use(
      http.post(`${API}/payables/1/pay`, async ({ request }) => {
        paid(await request.json())
        return HttpResponse.json(bill({ status: 'PAID', paidOn: day(0), paymentMethod: 'BOLETO' }))
      }),
    )
    const { user } = renderRoute('/payables')
    await user.click(await screen.findByRole('button', { name: 'Pay Rent' }))
    expect(screen.queryByRole('button', { name: 'Pay Old' })).not.toBeInTheDocument()
    const dialog = await screen.findByRole('dialog', { name: 'Record payment' })
    expect(within(dialog).getByLabelText('Payment date')).toHaveValue(day(0))
    await user.click(within(dialog).getByRole('combobox', { name: 'Payment method' }))
    await user.click(await screen.findByRole('option', { name: 'Boleto' }))
    await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(paid).toHaveBeenCalledWith({ paidOn: day(0), paymentMethod: 'BOLETO' }))
    expect(await screen.findByText('Payment of "Rent" recorded')).toBeInTheDocument()
  })

  it.each(['STOCK', 'CASHIER'] as const)('is not for %s', async (role) => {
    const queries = serveList([])
    renderRoute('/payables', { role })
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Finance' })).not.toBeInTheDocument()
    expect(queries).toHaveLength(0)
  })
})

describe('Bill form', () => {
  it('creates a bill, saying first what is missing', async () => {
    serveList([])
    const created = vi.fn()
    server.use(
      http.post(`${API}/payables`, async ({ request }) => {
        created(await request.json())
        return HttpResponse.json(bill(), { status: 201 })
      }),
    )
    const { user, router } = renderRoute('/payables/new')
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a description')).toBeInTheDocument()
    expect(screen.getByText('Enter an amount above zero, with up to 2 decimals')).toBeInTheDocument()
    expect(screen.getByText('Choose the due date')).toBeInTheDocument()
    expect(created).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Description/), 'Rent')
    await user.type(screen.getByLabelText(/Amount/), '1500,50')
    await user.type(screen.getByLabelText(/Due date/), day(5))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(created).toHaveBeenCalledWith({ description: 'Rent', supplierId: null, amount: 1500.5, dueDate: day(5), notes: null }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/payables'))
  })

  it('edits an open bill and shows the error of the API on its field', async () => {
    serveList([])
    server.use(
      http.get(`${API}/payables/1`, () => HttpResponse.json(bill({ supplierId: 9, supplierName: 'Old supplier' }))),
      http.put(`${API}/payables/1`, () => HttpResponse.json({ errors: { dueDate: 'Not that day' } }, { status: 400 })),
    )
    const { user } = renderRoute('/payables/1')
    const amount = await screen.findByLabelText(/Amount/)
    expect(amount).toHaveValue('1500.50')
    // No longer among the active suppliers, but still the bill's.
    expect(screen.getByRole('combobox', { name: 'Supplier' })).toHaveTextContent('Old supplier')
    await user.clear(amount)
    await user.type(amount, '10')
    // Paying uses what is saved, so the changes are saved first.
    expect(screen.getByRole('button', { name: 'Record payment' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Not that day')).toBeInTheDocument()
  })

  it('cancels a bill after confirming', async () => {
    serveList([])
    let current = bill()
    server.use(
      http.get(`${API}/payables/1`, () => HttpResponse.json(current)),
      http.post(`${API}/payables/1/cancel`, () => {
        current = bill({ status: 'CANCELLED', cancelledAt: '2026-11-03T10:00:00Z', cancelledByName: 'Bia' })
        return HttpResponse.json(current)
      }),
    )
    const { user } = renderRoute('/payables/1')
    await user.click(await screen.findByRole('button', { name: 'Cancel bill' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel this bill?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel bill' }))
    expect(await screen.findByText('Bia')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Amount/)).not.toBeInTheDocument()
  })

  it('shows a paid bill read-only, with how it was paid', async () => {
    serveList([])
    server.use(
      http.get(`${API}/payables/1`, () =>
        HttpResponse.json(bill({ status: 'PAID', paidOn: '2026-11-02', paymentMethod: 'BANK_TRANSFER', paidByName: 'Bia', paidAt: '2026-11-02T10:00:00Z' })),
      ),
    )
    renderRoute('/payables/1')
    expect(await screen.findByText('Bank transfer')).toBeInTheDocument()
    expect(screen.getByText('Nov 2, 2026')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Record payment' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })
})

describe('Bill of a purchase order', () => {
  function serveOrder(order = receivedOrder) {
    server.use(http.get(`${API}/purchase-orders/7`, () => HttpResponse.json(order)))
  }

  it('goes from the received order to a bill with the received total', async () => {
    const queries = serveList([])
    serveOrder()
    const created = vi.fn()
    server.use(
      http.post(`${API}/payables/from-purchase-order/7`, async ({ request }) => {
        created(await request.json())
        return HttpResponse.json(bill({ purchaseOrderId: 7, purchaseOrderNumber: 12 }), { status: 201 })
      }),
    )
    const { user } = renderRoute('/purchases/7')
    await user.click(await screen.findByRole('link', { name: 'Create bill to pay' }))
    expect(queries[0].get('purchaseOrderId')).toBe('7')

    expect(await screen.findByLabelText(/Amount/)).toHaveValue('72.00')
    expect(screen.getByLabelText(/Amount/)).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Supplier' })).toBeDisabled()
    expect(screen.getByLabelText(/Description/)).toHaveValue('Purchase order #12')
    await user.type(screen.getByLabelText(/Due date/), day(30))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(created).toHaveBeenCalledWith({ description: 'Purchase order #12', dueDate: day(30), notes: null }))
  })

  it('links to the bill the order already has, ignoring cancelled ones', async () => {
    serveList([
      summary({ id: 4, status: 'CANCELLED', purchaseOrderId: 7 }),
      summary({ id: 5, purchaseOrderId: 7, purchaseOrderNumber: 12 }),
    ])
    serveOrder()
    renderRoute('/purchases/7')
    expect(await screen.findByRole('link', { name: /See the bill/ })).toHaveAttribute('href', '/payables/5')
    expect(screen.queryByRole('link', { name: 'Create bill to pay' })).not.toBeInTheDocument()
  })

  it('does not start a second bill from the address', async () => {
    serveList([summary({ id: 5, purchaseOrderId: 7, purchaseOrderNumber: 12 })])
    serveOrder()
    renderRoute('/payables/new?order=7')
    expect(await screen.findByText('Order #12 already has a bill')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('refuses an order that was not received', async () => {
    serveList([])
    serveOrder({ ...receivedOrder, status: 'ORDERED', receivedTotal: null })
    renderRoute('/payables/new?order=7')
    expect(await screen.findByText('Order #12 has nothing received to pay for')).toBeInTheDocument()
  })

  it('says nothing about bills to the stock team', async () => {
    const queries = serveList([])
    serveOrder()
    renderRoute('/purchases/7', { role: 'STOCK' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Order #12' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Create bill to pay' })).not.toBeInTheDocument()
    expect(queries).toHaveLength(0)
  })
})
