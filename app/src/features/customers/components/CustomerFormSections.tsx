import type { ParseKeys } from 'i18next'
import { Controller } from 'react-hook-form'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { CustomerFormValues } from '@/features/customers/schema'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { RecordMeta } from '@/shared/forms/RecordMeta'

type Form = UseFormReturn<CustomerFormValues>
type TextName = 'name' | 'phone' | 'email'

const REQUIRED = "after:ml-0.5 after:text-destructive after:content-['*']"
const VALIDATION_PREFIX = 'customers:validation.'

function useErrorText() {
  const { t } = useTranslation('customers')
  // Client-side messages are i18n keys (see schema.ts); server messages are already text.
  return (message: string | undefined) =>
    message?.startsWith(VALIDATION_PREFIX) ? t(message.slice('customers:'.length) as ParseKeys<'customers'>) : message
}

function TextField({ form, name, required = false }: { form: Form; name: TextName; required?: boolean }) {
  const { t } = useTranslation('customers')
  const errorText = useErrorText()
  const error = form.formState.errors[name]
  const message = errorText(error?.message)
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={`customer-${name}`} className={required ? REQUIRED : undefined}>
        {t(`form.fields.${name}`)}
      </FieldLabel>
      <Input
        id={`customer-${name}`}
        type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : undefined}
        aria-invalid={error ? true : undefined}
        {...form.register(name)}
      />
      {message ? <FieldError>{message}</FieldError> : null}
    </Field>
  )
}

function ActiveSwitch({ form }: { form: Form }) {
  const { t } = useTranslation('customers')
  const errorText = useErrorText()
  return (
    <Controller
      control={form.control}
      name="active"
      render={({ field, fieldState }) => (
        <Field orientation="horizontal" data-invalid={fieldState.error ? true : undefined}>
          <Switch
            id="customer-active"
            checked={field.value}
            onCheckedChange={field.onChange}
            aria-invalid={fieldState.error ? true : undefined}
          />
          <FieldLabel htmlFor="customer-active">{t('form.fields.active')}</FieldLabel>
          {fieldState.error?.message ? <FieldError>{errorText(fieldState.error.message)}</FieldError> : null}
        </Field>
      )}
    />
  )
}

export function CustomerDetailsSection({ form }: { form: Form }) {
  const { t } = useTranslation('customers')
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('form.details')}</CardTitle>
        <CardDescription>{t('form.detailsHelp')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <TextField form={form} name="name" required />
        </div>
        <TextField form={form} name="phone" />
        <TextField form={form} name="email" />
      </CardContent>
    </Card>
  )
}

interface CustomerSummaryProps {
  form: Form
  createdDate?: string
  lastModifiedDate?: string
}

export function CustomerSummary({ form, createdDate, lastModifiedDate }: CustomerSummaryProps) {
  const { t: tc } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{tc('form.summary')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {/* New customers are always active; the switch is for who edits them. */}
        {createdDate ? <ActiveSwitch form={form} /> : <StatusBadge active />}
        <RecordMeta createdDate={createdDate} lastModifiedDate={lastModifiedDate} />
      </CardContent>
    </Card>
  )
}
