import { zodResolver } from '@hookform/resolvers/zod'
import type { ParseKeys } from 'i18next'
import { type ReactNode, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useBlocker, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useActiveSuppliers } from '@/features/purchases/queries'
import { isApiError } from '@/shared/api/http'
import { UnsavedChangesDialog } from '@/shared/components/UnsavedChangesDialog'
import { FormActionBar } from '@/shared/forms/FormActionBar'
import { applyServerErrors } from '@/shared/forms/applyServerErrors'
import { payableFormDefaults, payableFormSchema, type PayableFormValues } from '../schema'

const VALIDATION_PREFIX = 'payables:validation.'
const NO_SUPPLIER = 'none'
const REQUIRED = "after:text-destructive after:ml-0.5 after:content-['*']"

interface PayableFormProps {
  defaultValues: PayableFormValues
  /** The purchase order behind the bill: supplier and amount are its own and cannot be changed. */
  order?: { id: number; number: number }
  /** Name of the bill's supplier, shown even when it is no longer active. */
  supplierName: string | null
  save: (values: PayableFormValues) => Promise<unknown>
  /** Beside the form; knows about unsaved changes, so it can hold back what depends on them. */
  aside?: (dirty: boolean) => ReactNode
}

function isFormField(name: string): name is keyof PayableFormValues {
  return Object.hasOwn(payableFormDefaults, name)
}

export function PayableForm({ defaultValues, order, supplierName, save, aside }: PayableFormProps) {
  const { t } = useTranslation('payables')
  const { t: tc } = useTranslation()
  const navigate = useNavigate()
  const { data: suppliers = [] } = useActiveSuppliers()
  const [failure, setFailure] = useState<string | null>(null)
  const saved = useRef(false)
  const form = useForm<PayableFormValues>({ resolver: zodResolver(payableFormSchema), defaultValues })
  const { isDirty, isSubmitting, errors } = form.formState

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => isDirty && !saved.current && currentLocation.pathname !== nextLocation.pathname,
  )

  const options = suppliers.map((supplier) => ({ id: supplier.id, name: supplier.tradeName || supplier.legalName }))
  const currentId = defaultValues.supplierId
  if (currentId !== null && !options.some((option) => option.id === currentId)) {
    options.push({ id: currentId, name: supplierName ?? '' })
  }

  const submit = form.handleSubmit(async (values) => {
    setFailure(null)
    try {
      await save(values)
    } catch (error) {
      const result = applyServerErrors(error, isFormField, (name, message) => {
        if (isFormField(name)) form.setError(name, { type: 'server', message })
      })
      if (result.type === 'unexpected') {
        // A 403 already got the global permission toast.
        if (!(isApiError(error) && error.status === 403)) toast.error(tc('errors.unexpected'))
      } else if (result.failure) {
        setFailure(result.failure.kind === 'message' ? result.failure.text : tc('errors.unexpected'))
      }
      return
    }
    saved.current = true
    toast.success(t('form.saved'))
    void navigate('/payables')
  })

  /** Client-side messages are i18n keys (see schema.ts); server messages are already text. */
  function errorOf(name: keyof PayableFormValues) {
    const message = errors[name]?.message
    if (!message) return null
    return (
      <FieldError>
        {message.startsWith(VALIDATION_PREFIX) ? t(message.slice('payables:'.length) as ParseKeys<'payables'>) : message}
      </FieldError>
    )
  }

  const invalid = (name: keyof PayableFormValues) => (errors[name] ? true : undefined)

  return (
    <>
      <form onSubmit={(event) => void submit(event)} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>{t('form.saveError')}</AlertTitle>
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          ) : null}
          <Card>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <Field className="sm:col-span-2" data-invalid={invalid('description')}>
                <FieldLabel htmlFor="payable-description" className={REQUIRED}>
                  {t('form.description')}
                </FieldLabel>
                <Input
                  id="payable-description"
                  placeholder={t('form.descriptionPlaceholder')}
                  aria-invalid={invalid('description')}
                  {...form.register('description')}
                />
                {errorOf('description')}
              </Field>
              <Field data-invalid={invalid('amount')}>
                <FieldLabel htmlFor="payable-amount" className={REQUIRED}>
                  {t('form.amount')}
                </FieldLabel>
                {/* Read-only through `disabled` on the element: RHF's own `disabled` would drop the value. */}
                <Input
                  id="payable-amount"
                  inputMode="decimal"
                  aria-invalid={invalid('amount')}
                  {...form.register('amount')}
                  disabled={order !== undefined}
                />
                {errorOf('amount')}
              </Field>
              <Field data-invalid={invalid('dueDate')}>
                <FieldLabel htmlFor="payable-due-date" className={REQUIRED}>
                  {t('form.dueDate')}
                </FieldLabel>
                <Input id="payable-due-date" type="date" aria-invalid={invalid('dueDate')} {...form.register('dueDate')} />
                {errorOf('dueDate')}
              </Field>
              <Field className="sm:col-span-2" data-invalid={invalid('supplierId')}>
                <FieldLabel htmlFor="payable-supplier">{t('form.supplier')}</FieldLabel>
                <Controller
                  control={form.control}
                  name="supplierId"
                  render={({ field }) => (
                    <Select
                      value={field.value === null ? NO_SUPPLIER : String(field.value)}
                      onValueChange={(value) => field.onChange(value === NO_SUPPLIER ? null : Number(value))}
                      disabled={order !== undefined}
                    >
                      <SelectTrigger id="payable-supplier" className="w-full" aria-invalid={invalid('supplierId')}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value={NO_SUPPLIER}>{t('form.noSupplier')}</SelectItem>
                        {options.map((option) => (
                          <SelectItem key={option.id} value={String(option.id)}>
                            {option.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errorOf('supplierId')}
                {order ? (
                  <FieldDescription>
                    {t('form.fromOrder')}{' '}
                    <Link to={`/purchases/${order.id}`} className="underline">
                      {t('order.number', { number: order.number })}
                    </Link>
                  </FieldDescription>
                ) : null}
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="payable-notes">{t('form.notes')}</FieldLabel>
                <Textarea
                  id="payable-notes"
                  maxLength={1000}
                  placeholder={t('form.notesPlaceholder')}
                  {...form.register('notes')}
                />
              </Field>
            </CardContent>
          </Card>
          <FormActionBar dirty={isDirty} submitting={isSubmitting} onCancel={() => void navigate('/payables')} />
        </div>
        {aside?.(isDirty)}
      </form>
      <UnsavedChangesDialog
        open={blocker.state === 'blocked'}
        onStay={() => {
          if (blocker.state === 'blocked') blocker.reset()
        }}
        onLeave={() => {
          if (blocker.state === 'blocked') blocker.proceed()
        }}
      />
    </>
  )
}
