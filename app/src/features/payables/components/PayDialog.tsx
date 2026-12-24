import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useCurrency } from '@/app/currency-provider'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isApiError } from '@/shared/api/http'
import { isIsoDate, toIsoDate } from '../due'
import { usePayPayable } from '../queries'
import { PAYABLE_PAYMENT_METHODS, type PayablePaymentMethod, type PayableSummary } from '../types'

interface PayDialogProps {
  /** The bill to pay; null keeps the dialog closed. */
  payable: PayableSummary | null
  onClose: () => void
}

/** Records that a bill was paid: when (today by default) and how. */
export function PayDialog({ payable, onClose }: PayDialogProps) {
  const { t } = useTranslation('payables')
  const { formatMoney } = useCurrency()
  return (
    <Dialog open={payable !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('pay.title')}</DialogTitle>
          <DialogDescription>
            {payable ? t('pay.description', { description: payable.description, amount: formatMoney(payable.amount) }) : ''}
          </DialogDescription>
        </DialogHeader>
        {payable ? <PayForm key={payable.id} payable={payable} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function PayForm({ payable, onClose }: { payable: PayableSummary; onClose: () => void }) {
  const { t } = useTranslation('payables')
  const { t: tc } = useTranslation()
  const pay = usePayPayable(payable.id)
  const today = toIsoDate(new Date())
  const [paidOn, setPaidOn] = useState(today)
  const [paymentMethod, setPaymentMethod] = useState<PayablePaymentMethod>('PIX')
  const valid = isIsoDate(paidOn) && paidOn <= today

  async function confirm() {
    try {
      await pay.mutateAsync({ paidOn, paymentMethod })
      toast.success(t('pay.done', { description: payable.description }))
      onClose()
    } catch (error) {
      const message = isApiError(error) ? (Object.values(error.errors ?? {})[0] ?? error.detail) : undefined
      toast.error(message ?? tc('errors.unexpected'))
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void confirm()
      }}
    >
      <Field data-invalid={valid ? undefined : true}>
        <FieldLabel htmlFor="payable-paid-on">{t('pay.paidOn')}</FieldLabel>
        <Input
          id="payable-paid-on"
          type="date"
          max={today}
          value={paidOn}
          aria-invalid={valid ? undefined : true}
          onChange={(event) => setPaidOn(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="payable-method">{t('pay.method')}</FieldLabel>
        <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PayablePaymentMethod)}>
          <SelectTrigger id="payable-method" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {PAYABLE_PAYMENT_METHODS.map((method) => (
              <SelectItem key={method} value={method}>
                {t(`method.${method}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <p className="text-muted-foreground text-xs">{t('pay.final')}</p>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          {tc('actions.cancel')}
        </Button>
        <Button type="submit" disabled={!valid} loading={pay.isPending}>
          {t('pay.confirm')}
        </Button>
      </DialogFooter>
    </form>
  )
}
