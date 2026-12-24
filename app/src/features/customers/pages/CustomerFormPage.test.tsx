import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { customerFixture, customerPageFixture } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { API, server } from '@/test/server'

function mockReads(customer = customerFixture({ id: 7, version: 2 })) {
  server.use(
    http.get(`${API}/customers/page`, () => HttpResponse.json(customerPageFixture([customer]))),
    http.get(`${API}/customers/7`, () => HttpResponse.json(customer)),
    http.get(`${API}/sales/page`, () =>
      HttpResponse.json({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0, last: true }),
    ),
  )
}

describe('CustomerFormPage', () => {
  it('lets a cashier register a customer with only a name', async () => {
    mockReads()
    const posted = vi.fn()
    server.use(
      http.post(`${API}/customers`, async ({ request }) => {
        posted(await request.json())
        return HttpResponse.json(customerFixture({ id: 9 }), { status: 201 })
      }),
    )
    const { user, router } = renderRoute('/customers/new', { role: 'CASHIER' })
    await user.type(await screen.findByLabelText('Name'), 'Maria')
    // Always created active: a cashier could not undo the opposite.
    expect(screen.queryByRole('switch', { name: 'Active' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/customers'))
    expect(posted).toHaveBeenCalledWith({ name: 'Maria', phone: null, email: null, active: true, version: null })
    expect(await screen.findByText('Customer saved')).toBeInTheDocument()
  })

  it('validates before calling the API', async () => {
    const posted = vi.fn()
    server.use(http.post(`${API}/customers`, () => posted()))
    const { user } = renderRoute('/customers/new')
    await user.type(await screen.findByLabelText('Email'), 'x@')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This field is required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(posted).not.toHaveBeenCalled()
  })

  it('edits with the loaded version and returns to the customer', async () => {
    mockReads()
    const put = vi.fn()
    server.use(
      http.put(`${API}/customers/7`, async ({ request }) => {
        put(await request.json())
        return HttpResponse.json(customerFixture({ id: 7, version: 3 }))
      }),
    )
    const { user, router } = renderRoute('/customers/7/edit', { role: 'MANAGER' })
    const phone = await screen.findByLabelText('Phone')
    expect(screen.getByRole('switch', { name: 'Active' })).toBeChecked()
    await user.clear(phone)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/customers/7'))
    expect(put).toHaveBeenCalledWith({ name: 'Maria Souza', phone: null, email: 'maria@mail.test', active: true, version: 2 })
  })

  it('shows the conflict when someone else saved first', async () => {
    mockReads()
    server.use(http.put(`${API}/customers/7`, () => HttpResponse.json({ title: 'Conflict' }, { status: 409 })))
    const { user } = renderRoute('/customers/7/edit')
    await user.type(await screen.findByLabelText('Name'), ' Lima')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('This customer was changed by someone else')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  it('is closed to cashiers when editing', async () => {
    mockReads()
    renderRoute('/customers/7/edit', { role: 'CASHIER' })
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument()
  })
})
