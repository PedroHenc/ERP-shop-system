import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { SaleSummary } from '@/features/sales/types'
import { customerFixture } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { API, server } from '@/test/server'

const purchase = (overrides: Partial<SaleSummary> = {}): SaleSummary => ({
  id: 7, number: 12, status: 'COMPLETED', total: 39.8, paymentMethod: 'PIX', itemCount: 2, customerName: 'Maria Souza',
  createdByName: 'Bruno Caixa', createdAt: '2026-10-30T15:00:00Z', ...overrides,
})

function mockCustomer(sales: SaleSummary[], totalElements = sales.length) {
  const queries = vi.fn()
  server.use(
    http.get(`${API}/customers/3`, () => HttpResponse.json(customerFixture({ id: 3 }))),
    http.get(`${API}/sales/page`, ({ request }) => {
      queries(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({
        content: sales, page: 0, size: 10, totalElements, totalPages: Math.ceil(totalElements / 10), last: totalElements <= 10,
      })
    }),
  )
  return queries
}

describe('CustomerDetailPage', () => {
  it('shows the contact and every purchase, paged', async () => {
    const queries = mockCustomer([purchase(), purchase({ id: 6, number: 11, status: 'CANCELLED' })], 12)
    const { user } = renderRoute('/customers/3', { role: 'CASHIER' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Maria Souza' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '(11) 99999-0000' })).toHaveAttribute('href', 'tel:11999990000')
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    const history = screen.getByRole('region', { name: 'Purchase history' })
    const rows = await within(history).findAllByRole('button', { name: /Open sale/ })
    expect(rows).toHaveLength(2)
    // The page is already about her: no name on each row.
    expect(rows[0]).not.toHaveTextContent('Maria Souza')
    expect(rows[1]).toHaveTextContent('Cancelled')
    expect(queries).toHaveBeenCalledWith({ customerId: '3', page: '0', size: '10' })
    await user.click(within(history).getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(queries).toHaveBeenLastCalledWith({ customerId: '3', page: '1', size: '10' }))
  })

  it('says when there is no purchase yet and offers Edit to managers', async () => {
    mockCustomer([])
    renderRoute('/customers/3', { role: 'MANAGER' })
    expect(await screen.findByText('No purchases yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/customers/3/edit')
  })

  it('shows Customer not found for a 404 or a non-numeric id', async () => {
    server.use(http.get(`${API}/customers/-1`, () => HttpResponse.json({ title: 'Not Found' }, { status: 404 })))
    renderRoute('/customers/abc')
    expect(await screen.findByText('Customer not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to customers' })).toHaveAttribute('href', '/customers')
  })
})
