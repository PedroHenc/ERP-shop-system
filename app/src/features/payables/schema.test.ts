import { describe, expect, it } from 'vitest'
import { amountText, payableFormDefaults, payableFormSchema, toPayableRequest } from './schema'

const valid = { ...payableFormDefaults, description: ' Rent ', amount: '1500,50', dueDate: '2026-02-10' }

function errorsOf(values: object): string[] {
  const result = payableFormSchema.safeParse({ ...valid, ...values })
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`)
}

describe('payable form schema', () => {
  it('turns the form into a request', () => {
    expect(toPayableRequest(payableFormSchema.parse(valid))).toEqual({
      description: 'Rent',
      supplierId: null,
      amount: 1500.5,
      dueDate: '2026-02-10',
      notes: null,
    })
  })

  it.each([
    ['pt-BR', '12890,50'],
    ['en', '12890.50'],
  ])('writes an amount in %s so that it reads back the same', (language, text) => {
    expect(amountText(12890.5, language)).toBe(text)
    expect(toPayableRequest({ ...valid, amount: text }).amount).toBe(12890.5)
  })

  it('requires a description and a due date', () => {
    expect(errorsOf({ description: ' ' })).toEqual(['description payables:validation.required'])
    expect(errorsOf({ dueDate: '' })).toEqual(['dueDate payables:validation.dueDate'])
  })

  it.each(['', '0', '-3', 'abc', '10,005', '1.500'])('refuses the amount "%s"', (amount) => {
    expect(errorsOf({ amount })).toEqual(['amount payables:validation.amount'])
  })
})
