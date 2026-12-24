import { RiCloseCircleLine, RiMoneyDollarCircleLine } from '@remixicon/react'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useCurrency } from '@/app/currency-provider'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { usePurchaseOrder } from '@/features/purchases/queries'
import { isApiError } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/PageHeader'
import { FormSkeleton } from '@/shared/forms/FormSkeleton'
import { PayDialog } from '../components/PayDialog'
import { PayableForm } from '../components/PayableForm'
import { PayableStatusPill } from '../components/PayableStatusPill'
import { fromIsoDate } from '../due'
import {
  useCancelPayable,
  useCreatePayable,
  useCreatePayableFromOrder,
  useOrderPayable,
  usePayable,
  useUpdatePayable,
} from '../queries'
import { amountText, payableFormDefaults, toPayableFormValues, toPayableRequest } from '../schema'
import type { Payable } from '../types'

/** A positive whole number from the address, or null. */
function toId(value: string | null | undefined): number | null {
  return /^[1-9]\d*$/.test(value ?? '') ? Number(value) : null
}

/** /payables/new (?order=7 bills a received purchase order) and /payables/:id. */
export function PayablePage() {
  const { id } = useParams()
  const [search] = useSearchParams()
  if (id !== undefined) return <ExistingPayable id={toId(id) ?? 0} />
  const orderId = toId(search.get('order'))
  return orderId === null ? <NewPayable /> : <NewPayableFromOrder orderId={orderId} />
}

function NewPayable() {
  const { t } = useTranslation('payables')
  const create = useCreatePayable()
  return (
    <>
      <PageHeader title={t('form.newTitle')} description={t('form.newDescription')} />
      <PayableForm
        defaultValues={payableFormDefaults}
        supplierName={null}
        save={(values) => create.mutateAsync(toPayableRequest(values))}
      />
    </>
  )
}

function Problem({ title, to, link }: { title: string; to: string; link: string }) {
  const { t } = useTranslation('payables')
  return (
    <>
      <PageHeader title={t('title')} />
      <Alert variant="destructive" className="max-w-xl">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <Link to={to} className="underline">
            {link}
          </Link>
        </AlertDescription>
      </Alert>
    </>
  )
}

function NewPayableFromOrder({ orderId }: { orderId: number }) {
  const { t, i18n } = useTranslation('payables')
  const order = usePurchaseOrder(orderId)
  const existing = useOrderPayable(orderId)
  const create = useCreatePayableFromOrder(orderId)

  if (order.isPending || existing.isPending) {
    return (
      <>
        <PageHeader title={t('form.newTitle')} />
        <FormSkeleton />
      </>
    )
  }
  if (!order.data || existing.data === undefined) {
    return <Problem title={t('order.error')} to="/purchases" link={t('order.back')} />
  }
  const { number, receivedTotal, supplierId, supplierName } = order.data
  // Once saved, the refreshed list already has this bill: the form is on its way out, not a duplicate.
  if (existing.data !== null && !create.isSuccess) {
    return <Problem title={t('order.duplicate', { number })} to={`/payables/${existing.data.id}`} link={t('order.see')} />
  }
  if (order.data.status !== 'RECEIVED' || !receivedTotal) {
    return <Problem title={t('order.nothing', { number })} to={`/purchases/${orderId}`} link={t('order.number', { number })} />
  }
  return (
    <>
      <PageHeader title={t('form.newTitle')} description={t('order.description', { number })} />
      <PayableForm
        defaultValues={{
          ...payableFormDefaults,
          description: t('order.billDescription', { number }),
          supplierId,
          amount: amountText(receivedTotal, i18n.language),
        }}
        order={{ id: orderId, number }}
        supplierName={supplierName}
        save={(values) => {
          const { description, dueDate, notes } = toPayableRequest(values)
          return create.mutateAsync({ description, dueDate, notes })
        }}
      />
    </>
  )
}

function ExistingPayable({ id }: { id: number }) {
  const { t } = useTranslation('payables')
  const { data: payable, isPending, error } = usePayable(id)
  if (isPending) {
    return (
      <>
        <PageHeader title={t('form.editTitle')} />
        <FormSkeleton />
      </>
    )
  }
  if (error || !payable) {
    const notFound = isApiError(error) && error.status === 404
    return <Problem title={notFound ? t('form.notFound') : t('list.error')} to="/payables" link={t('form.back')} />
  }
  return payable.status === 'OPEN' ? <OpenPayable key={payable.id} payable={payable} /> : <ClosedPayable payable={payable} />
}

function orderOf(payable: Payable) {
  return payable.purchaseOrderId !== null && payable.purchaseOrderNumber !== null
    ? { id: payable.purchaseOrderId, number: payable.purchaseOrderNumber }
    : undefined
}

function OpenPayable({ payable }: { payable: Payable }) {
  const { t, i18n } = useTranslation('payables')
  const { formatMoney } = useCurrency()
  const update = useUpdatePayable(payable.id)
  const [defaults] = useState(() => toPayableFormValues(payable, i18n.language))
  const [paying, setPaying] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  return (
    <>
      <PageHeader title={payable.description} actions={<PayableStatusPill payable={payable} />} />
      <PayableForm
        defaultValues={defaults}
        order={orderOf(payable)}
        supplierName={payable.supplierName}
        save={(values) => update.mutateAsync(toPayableRequest(values))}
        aside={(dirty) => (
          <Card className="lg:sticky lg:top-24">
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-muted-foreground text-sm">{t('view.toPay')}</span>
                <span className="text-2xl font-extrabold tracking-[-0.01em] tabular-nums">{formatMoney(payable.amount)}</span>
              </div>
              <Button type="button" disabled={dirty} onClick={() => setPaying(true)}>
                <RiMoneyDollarCircleLine data-icon="inline-start" />
                {t('pay.confirm')}
              </Button>
              {dirty ? <p className="text-muted-foreground -mt-2 text-xs">{t('pay.saveFirst')}</p> : null}
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => setCancelling(true)}>
                <RiCloseCircleLine data-icon="inline-start" />
                {t('cancel.confirm')}
              </Button>
              <History payable={payable} />
            </CardContent>
          </Card>
        )}
      />
      <PayDialog payable={paying ? payable : null} onClose={() => setPaying(false)} />
      <CancelDialog payable={payable} open={cancelling} onOpenChange={setCancelling} />
    </>
  )
}

function CancelDialog({ payable, open, onOpenChange }: { payable: Payable; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation('payables')
  const { t: tc } = useTranslation()
  const cancel = useCancelPayable(payable.id)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('cancel.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('cancel.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('cancel.keep')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              void cancel
                .mutateAsync(undefined)
                .then(() => toast.success(t('cancel.done')))
                .catch(() => toast.error(tc('errors.unexpected')))
            }
          >
            {t('cancel.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Who created, paid or cancelled the bill, and when it was recorded. */
function History({ payable }: { payable: Payable }) {
  const { t, i18n } = useTranslation('payables')
  const date = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }), [i18n.language])
  const steps = [
    { label: t('view.created'), at: payable.createdAt, by: payable.createdByName },
    { label: t('view.paymentRecorded'), at: payable.paidAt, by: payable.paidByName },
    { label: t('view.cancelled'), at: payable.cancelledAt, by: payable.cancelledByName },
  ].filter((step) => step.at !== null)
  return (
    <ol className="flex flex-col gap-2 border-t pt-4 text-sm">
      {steps.map((step) => (
        <li key={step.label} className="flex justify-between gap-3">
          <span className="text-muted-foreground">{step.label}</span>
          <span className="text-right">
            {date.format(new Date(step.at as string))}
            {step.by ? <span className="text-muted-foreground block text-xs">{step.by}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Paid and cancelled bills are final: read-only. */
function ClosedPayable({ payable }: { payable: Payable }) {
  const { t, i18n } = useTranslation('payables')
  const { formatMoney } = useCurrency()
  const date = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }), [i18n.language])
  const order = orderOf(payable)
  const details: { label: string; value: ReactNode }[] = [
    { label: t('form.supplier'), value: payable.supplierName ?? t('form.noSupplier') },
    { label: t('form.dueDate'), value: date.format(fromIsoDate(payable.dueDate)) },
  ]
  if (payable.paidOn) details.push({ label: t('pay.paidOn'), value: date.format(fromIsoDate(payable.paidOn)) })
  if (payable.paymentMethod) details.push({ label: t('pay.method'), value: t(`method.${payable.paymentMethod}`) })
  if (order) {
    details.push({
      label: t('view.order'),
      value: (
        <Link to={`/purchases/${order.id}`} className="underline">
          {t('order.number', { number: order.number })}
        </Link>
      ),
    })
  }
  return (
    <>
      <PageHeader title={payable.description} actions={<PayableStatusPill payable={payable} />} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="min-w-0">
          <CardContent className="flex flex-col gap-5">
            <dl className="grid gap-5 sm:grid-cols-2">
              {details.map((detail) => (
                <div key={detail.label} className="flex flex-col gap-1">
                  <dt className="text-muted-foreground text-[13px]">{detail.label}</dt>
                  <dd className="font-semibold">{detail.value}</dd>
                </div>
              ))}
            </dl>
            {payable.notes ? <p className="bg-muted rounded-2xl p-3 text-sm whitespace-pre-line">{payable.notes}</p> : null}
          </CardContent>
        </Card>
        <Card className="lg:sticky lg:top-24">
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-muted-foreground text-sm">{t('form.amount')}</span>
              <span className="text-2xl font-extrabold tracking-[-0.01em] tabular-nums">{formatMoney(payable.amount)}</span>
            </div>
            <History payable={payable} />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
