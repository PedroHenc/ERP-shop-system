import { RiBillLine } from '@remixicon/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useCan } from '@/app/auth/permissions'
import { Button } from '@/components/ui/button'
import { useOrderPayable } from '../queries'
import { PayableStatusPill } from './PayableStatusPill'

/** On a received purchase order: creates its bill to pay, or opens the one it already has. */
export function OrderBillLink({ orderId }: { orderId: number }) {
  const { t } = useTranslation('payables')
  const canManage = useCan('finance.manage')
  const { data: payable } = useOrderPayable(orderId, canManage)
  // Undefined while loading (or when it fails): offering to create could be wrong.
  if (!canManage || payable === undefined) return null
  return payable === null ? (
    <Button asChild>
      <Link to={`/payables/new?order=${orderId}`}>
        <RiBillLine data-icon="inline-start" />
        {t('order.create')}
      </Link>
    </Button>
  ) : (
    <Button asChild variant="outline">
      <Link to={`/payables/${payable.id}`}>
        <RiBillLine data-icon="inline-start" />
        {t('order.see')}
        <PayableStatusPill payable={payable} />
      </Link>
    </Button>
  )
}
