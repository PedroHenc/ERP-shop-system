import { describe, expect, it } from 'vitest'
import { customerFixture } from '@/test/fixtures'
import { type CustomerFormValues, customerFormDefaults, customerFormSchema, toCustomerFormValues, toCustomerRequest } from './schema'

function errorsOf(overrides: Partial<CustomerFormValues>): string[] {
  const result = customerFormSchema.safeParse({ ...customerFormDefaults, name: 'Maria', ...overrides })
  return result.success ? [] : result.error.issues.map((issue) => `${String(issue.path[0])}: ${issue.message}`)
}

describe('customerFormSchema', () => {
  it('needs only a name', () => {
    expect(errorsOf({})).toEqual([])
    expect(errorsOf({ name: '  ' })).toEqual(['name: customers:validation.required'])
  })

  it('limits lengths and checks the email only when filled', () => {
    expect(errorsOf({ name: 'a'.repeat(151) })).toEqual(['name: customers:validation.maxLength150'])
    expect(errorsOf({ phone: '1'.repeat(21) })).toEqual(['phone: customers:validation.maxLength20'])
    expect(errorsOf({ email: 'x@' })).toEqual(['email: customers:validation.email'])
    expect(errorsOf({ email: 'maria@mail.test' })).toEqual([])
  })
})

describe('customer form mapping', () => {
  it('trims and sends blank optionals as null', () => {
    expect(toCustomerRequest({ name: ' Maria ', phone: ' ', email: '', active: true }, 2)).toEqual({
      name: 'Maria', phone: null, email: null, active: true, version: 2,
    })
  })

  it('shows missing optionals as empty fields', () => {
    expect(toCustomerFormValues(customerFixture({ phone: null, email: null }))).toEqual({
      name: 'Maria Souza', phone: '', email: '', active: true,
    })
  })
})
