import { z } from 'zod'
import { parseDecimal } from '@/features/purchases/cost'
import { isIsoDate } from './due'
import type { Payable, PayableRequest } from './types'

const KEY = 'payables:validation.'

function isAmount(text: string): boolean {
  return parseDecimal(text) > 0 && /^\d+([.,]\d{1,2})?$/.test(text.trim())
}

export const payableFormSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, { error: `${KEY}required` })
    .max(200, { error: `${KEY}maxLength200` }),
  supplierId: z.number().nullable(),
  /** As typed: "1500,50" or "1500.50". */
  amount: z.string().refine(isAmount, { error: `${KEY}amount` }),
  dueDate: z.string().refine(isIsoDate, { error: `${KEY}dueDate` }),
  notes: z.string().max(1000),
})

export type PayableFormValues = z.infer<typeof payableFormSchema>

export const payableFormDefaults: PayableFormValues = { description: '', supplierId: null, amount: '', dueDate: '', notes: '' }

export function toPayableRequest(values: PayableFormValues): PayableRequest {
  return {
    description: values.description.trim(),
    supplierId: values.supplierId,
    amount: parseDecimal(values.amount),
    dueDate: values.dueDate,
    notes: values.notes.trim() || null,
  }
}

/** An amount as someone would type it in the language: "1500,50" in pt-BR, "1500.50" in English. */
export function amountText(amount: number, language: string): string {
  return new Intl.NumberFormat(language, { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
}

export function toPayableFormValues(payable: Payable, language: string): PayableFormValues {
  return {
    description: payable.description,
    supplierId: payable.supplierId,
    amount: amountText(payable.amount, language),
    dueDate: payable.dueDate,
    notes: payable.notes ?? '',
  }
}
