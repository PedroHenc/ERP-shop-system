import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { customerFixture, customerPageFixture } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { API, server } from '@/test/server'
import type { Customer } from '../types'

const compact = vi.hoisted(() => ({ value: false }))
vi.mock('@/hooks/use-compact', () => ({ useIsCompact: () => compact.value }))

function mockList(customers: Customer[] = [customerFixture({ id: 3 })]) {
  const seen = vi.fn()
  server.use(
    http.get(`${API}/customers/page`, ({ request }) => {
      const query = new URL(request.url).searchParams
      seen({ search: query.get('search'), active: query.get('active'), sortBy: query.get('sortBy'), direction: query.get('direction') })
      return HttpResponse.json(customerPageFixture(customers))
    }),
  )
  return seen
}

describe('CustomerListPage', () => {
  beforeEach(() => {
    compact.value = false
  })

  it('lists customers and marks Sales as the current tab', async () => {
    mockList([customerFixture({ id: 3 }), customerFixture({ id: 4, name: 'Bruno', phone: null, email: null, active: false })])
    renderRoute('/customers')
    const row = (await screen.findByRole('link', { name: 'Bruno' })).closest('tr') as HTMLElement
    expect(within(row).getAllByText('—')).toHaveLength(2)
    expect(within(row).getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Maria Souza' })).toHaveAttribute('href', '/customers/3')
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('link', { name: 'Sales' })).toHaveAttribute('aria-current', 'page')
  })

  it('searches, filters by status and sorts through the URL', async () => {
    const seen = mockList()
    const { user, router } = renderRoute('/customers')
    await screen.findByText('Maria Souza')
    await user.type(screen.getByRole('searchbox', { name: 'Name, phone or email' }), '1199')
    // The request (not the URL) tells that the page already rendered with the search.
    await waitFor(() => expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ search: '1199' })))
    expect(router.state.location.search).toContain('search=1199')
    await user.click(screen.getByRole('tab', { name: 'Inactive' }))
    await user.click(screen.getByRole('button', { name: /Customer/ }))
    await waitFor(() => expect(seen).toHaveBeenLastCalledWith({ search: '1199', active: 'false', sortBy: 'name', direction: 'DESC' }))
  })

  it('deactivates after confirmation', async () => {
    mockList()
    const patched = vi.fn()
    server.use(
      http.patch(`${API}/customers/3/status`, async ({ request }) => {
        patched(await request.json())
        return HttpResponse.json(customerFixture({ id: 3, active: false }))
      }),
    )
    const { user } = renderRoute('/customers', { role: 'MANAGER' })
    await screen.findByText('Maria Souza')
    await user.click(screen.getByRole('button', { name: 'Actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(patched).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByText('Customer deactivated')).toBeInTheDocument()
    expect(patched).toHaveBeenCalledWith({ active: false })
  })

  it('activates an inactive customer right away', async () => {
    mockList([customerFixture({ id: 3, active: false })])
    server.use(http.patch(`${API}/customers/3/status`, () => HttpResponse.json(customerFixture({ id: 3 }))))
    const { user } = renderRoute('/customers')
    await screen.findByText('Maria Souza')
    await user.click(screen.getByRole('button', { name: 'Actions' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Activate' }))
    expect(await screen.findByText('Customer activated')).toBeInTheDocument()
  })

  it('lets a cashier register and open customers, but not change or export them', async () => {
    mockList()
    const { user, router } = renderRoute('/customers', { role: 'CASHIER' })
    await screen.findByText('Maria Souza')
    expect(screen.getByRole('link', { name: 'New customer' })).toHaveAttribute('href', '/customers/new')
    expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
    await user.click(screen.getByText('maria@mail.test'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/customers/3'))
  })

  it('is not open to the stock team', async () => {
    mockList()
    renderRoute('/customers', { role: 'STOCK' })
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument()
  })

  it('tells an empty store from an empty search', async () => {
    mockList([])
    const { user } = renderRoute('/customers?search=zzz')
    expect(await screen.findByText('No results for these filters')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('No customers yet')).toBeInTheDocument()
  })

  it('offers a retry when the list fails', async () => {
    server.use(http.get(`${API}/customers/page`, () => HttpResponse.json({}, { status: 500 })))
    renderRoute('/customers')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows cards with phone and status on phones', async () => {
    compact.value = true
    mockList()
    renderRoute('/customers')
    const item = (await screen.findByRole('link', { name: 'Maria Souza' })).closest('li') as HTMLElement
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(within(item).getByText('(11) 99999-0000')).toBeInTheDocument()
    expect(within(item).getByText('Active')).toBeInTheDocument()
  })
})
