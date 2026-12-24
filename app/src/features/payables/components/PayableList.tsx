import { RiBillLine } from '@remixicon/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useCurrency } from '@/app/currency-provider'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { placeholderKeys } from '@/shared/list/placeholder-keys'
import { NUDGE_ON_HOVER } from '@/shared/motion/presets'
import { daysOverdue, fromIsoDate } from '../due'
import type { PayableSummary } from '../types'
import { PayableStatusPill } from './PayableStatusPill'

interface PayableListProps {
  payables: PayableSummary[]
  loading: boolean
  onPay: (payable: PayableSummary) => void
}

/** Bills as list rows: what and to whom, when it is due, the amount, and a shortcut to pay the open ones. */
export function PayableList({ payables, loading, onPay }: PayableListProps) {
  const { t, i18n } = useTranslation('payables')
  const { formatMoney } = useCurrency()
  const date = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short' }), [i18n.language])

  if (loading) {
    return (
      <ul className="flex flex-col gap-1" aria-hidden="true">
        {placeholderKeys(5).map((key) => (
          <li key={key} className="grid grid-cols-[auto_1fr_auto] items-center gap-3.5 px-3 py-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-20" />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="flex flex-col gap-1" aria-label={t('list.label')}>
      {payables.map((payable) => {
        const cancelled = payable.status === 'CANCELLED'
        const overdue = payable.status === 'OPEN' && daysOverdue(payable.dueDate) > 0
        return (
          <li key={payable.id} className="flex items-center gap-1 sm:gap-2">
            <Link
              to={`/payables/${payable.id}`}
              className={cn(
                'hover:bg-muted/60 focus-visible:bg-muted/60 grid min-w-0 flex-1 items-center gap-x-3.5 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)_auto] rounded-2xl px-3 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                NUDGE_ON_HOVER,
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'hidden size-10 shrink-0 items-center justify-center rounded-full sm:flex',
                  overdue ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground',
                )}
              >
                <RiBillLine className="size-5" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={cn('line-clamp-2 min-w-0 font-bold break-words sm:line-clamp-1', cancelled && 'text-muted-foreground line-through')}>
                    {payable.description}
                  </span>
                  <PayableStatusPill payable={payable} />
                </span>
                <span className="text-muted-foreground line-clamp-2 text-[13px] sm:line-clamp-1">
                  {payable.supplierName ? `${payable.supplierName} · ` : ''}
                  <span className={cn(overdue && 'text-destructive font-semibold')}>
                    {t('list.due', { date: date.format(fromIsoDate(payable.dueDate)) })}
                  </span>
                  {payable.paidOn ? ` · ${t('list.paidOn', { date: date.format(fromIsoDate(payable.paidOn)) })}` : ''}
                </span>
              </span>
              <span
                className={cn(
                  'font-extrabold whitespace-nowrap tabular-nums',
                  cancelled && 'text-muted-foreground line-through',
                )}
              >
                {formatMoney(payable.amount)}
              </span>
            </Link>
            {payable.status === 'OPEN' ? (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 rounded-full"
                aria-label={t('list.payOne', { description: payable.description })}
                onClick={() => onPay(payable)}
              >
                {t('list.pay')}
              </Button>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
