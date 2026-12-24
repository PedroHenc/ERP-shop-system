import { useTranslation } from 'react-i18next'
import { Pill } from '@/shared/components/Pill'
import { daysOverdue, toIsoDate } from '../due'
import type { PayableSummary } from '../types'

/** The situation of a bill. Overdue is the only solid pill, so late bills stand out in a list. */
export function PayableStatusPill({ payable }: { payable: Pick<PayableSummary, 'status' | 'dueDate'> }) {
  const { t } = useTranslation('payables')
  if (payable.status === 'PAID') return <Pill tone="ok">{t('status.PAID')}</Pill>
  if (payable.status === 'CANCELLED') return <Pill tone="neutral">{t('status.CANCELLED')}</Pill>
  const late = daysOverdue(payable.dueDate)
  if (late > 0) return <Pill tone="dangerSolid">{t('status.overdue', { count: late })}</Pill>
  if (payable.dueDate === toIsoDate(new Date())) return <Pill tone="warning">{t('status.dueToday')}</Pill>
  return <Pill tone="neutral">{t('status.OPEN')}</Pill>
}
