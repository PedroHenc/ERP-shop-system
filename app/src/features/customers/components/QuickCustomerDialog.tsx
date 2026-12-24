import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { isApiError } from '@/shared/api/http'
import { useCreateCustomer } from '../queries'
import type { Customer } from '../types'

interface QuickCustomerDialogProps {
  /** What was being searched: starts the phone when it is a number, the name otherwise. */
  initialText: string
  onCreated: (customer: Customer) => void
  onClose: () => void
}

/** Registers a customer in the middle of a sale with the bare minimum: a name and, if they want, a phone. */
export function QuickCustomerDialog({ initialText, onCreated, onClose }: QuickCustomerDialogProps) {
  const { t } = useTranslation('customers')
  const { t: tc } = useTranslation()
  const create = useCreateCustomer()
  const isPhone = /^[\d+().\-\s]+$/.test(initialText)
  const [name, setName] = useState(isPhone ? '' : initialText)
  const [phone, setPhone] = useState(isPhone ? initialText : '')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    if (name.trim() === '') {
      setError(t('validation.required'))
      return
    }
    setError(null)
    try {
      const customer = await create.mutateAsync({
        name: name.trim(),
        phone: phone.trim() || null,
        email: null,
        active: true,
        version: null,
      })
      toast.success(t('form.saved'))
      onCreated(customer)
      onClose()
    } catch (failure) {
      // A 403 already got the global permission toast.
      if (isApiError(failure) && failure.status === 403) return
      const message = isApiError(failure) ? (Object.values(failure.errors ?? {})[0] ?? failure.detail) : undefined
      setError(message ?? tc('errors.unexpected'))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('form.newTitle')}</DialogTitle>
            <DialogDescription>{t('picker.newHint')}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="quick-customer-name">{t('form.fields.name')}</FieldLabel>
            <Input
              id="quick-customer-name"
              autoFocus
              autoComplete="off"
              maxLength={150}
              aria-invalid={error ? true : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {error ? <FieldError>{error}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="quick-customer-phone">{t('form.fields.phone')}</FieldLabel>
            <Input
              id="quick-customer-phone"
              type="tel"
              autoComplete="off"
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tc('actions.cancel')}
            </Button>
            <Button type="submit" loading={create.isPending}>
              {tc('actions.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
