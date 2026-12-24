import { z } from 'zod'
import type { Customer, CustomerRequest } from './types'

const KEY = 'customers:validation.'

const emailSchema = z.email()

export const customerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: `${KEY}required` })
    .max(150, { error: `${KEY}maxLength150` }),
  email: z
    .string()
    .trim()
    .max(150, { error: `${KEY}maxLength150` })
    // Over-long values already report maxLength150; don't stack a second message.
    .refine((value) => value === '' || value.length > 150 || emailSchema.safeParse(value).success, {
      error: `${KEY}email`,
    }),
  phone: z
    .string()
    .trim()
    .max(20, { error: `${KEY}maxLength20` }),
  active: z.boolean(),
})

export type CustomerFormValues = z.infer<typeof customerFormSchema>

export const customerFormDefaults: CustomerFormValues = {
  name: '',
  email: '',
  phone: '',
  active: true,
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function toCustomerRequest(values: CustomerFormValues, version: number | null): CustomerRequest {
  return {
    name: values.name.trim(),
    email: blankToNull(values.email),
    phone: blankToNull(values.phone),
    active: values.active,
    version,
  }
}

export function toCustomerFormValues(customer: Customer): CustomerFormValues {
  return {
    name: customer.name,
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    active: customer.active,
  }
}
