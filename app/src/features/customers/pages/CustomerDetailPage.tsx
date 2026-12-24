import { RiPencilLine } from '@remixicon/react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useCan } from '@/app/auth/permissions'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { isApiError } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/PageHeader'
import { Panel } from '@/shared/components/Panel'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { RecordMeta } from '@/shared/forms/RecordMeta'
import { Stagger, StaggerItem } from '@/shared/motion/Stagger'
import { CustomerPurchases } from '../components/CustomerPurchases'
import { useCustomer } from '../queries'
import type { Customer } from '../types'

const EMPTY = '—'

function ContactPanel({ customer }: { customer: Customer }) {
  const { t } = useTranslation('customers')
  return (
    <Panel title={t('detail.contact')}>
      <div className="flex items-center gap-3.5">
        <UserAvatar name={customer.name} size="xl" />
        <StatusBadge active={customer.active} />
      </div>
      <dl className="flex flex-col gap-3 text-sm">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-[13px]">{t('form.fields.phone')}</dt>
          <dd className="font-semibold">
            {customer.phone ? (
              <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`} className="hover:underline">
                {customer.phone}
              </a>
            ) : (
              EMPTY
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-[13px]">{t('form.fields.email')}</dt>
          <dd className="font-semibold break-all">
            {customer.email ? (
              <a href={`mailto:${customer.email}`} className="hover:underline">
                {customer.email}
              </a>
            ) : (
              EMPTY
            )}
          </dd>
        </div>
      </dl>
      <RecordMeta createdDate={customer.createdDate} lastModifiedDate={customer.lastModifiedDate} />
    </Panel>
  )
}

/** A customer's contact and purchase history. Whoever sells can read it; managers get the Edit button. */
export function CustomerDetailPage() {
  const params = useParams()
  // Non-numeric ids fall into the same "not found" state as a 404.
  const id = Number.isInteger(Number(params.id)) ? Number(params.id) : -1
  const { t } = useTranslation('customers')
  const { t: tc } = useTranslation()
  const canWrite = useCan('customers.write')
  const { data: customer, isPending, error } = useCustomer(id)

  if (isPending) {
    return (
      <div className="flex flex-col gap-6" aria-hidden="true">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    )
  }

  if (!customer) {
    const notFound = isApiError(error) && error.status === 404
    return (
      <Alert variant="destructive" className="max-w-xl">
        <AlertTitle>{notFound ? t('form.notFound') : t('list.error')}</AlertTitle>
        <AlertDescription>
          <Link to="/customers" className="underline">
            {t('form.backToCustomers')}
          </Link>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <>
      <PageHeader
        title={customer.name}
        actions={
          canWrite ? (
            <Button asChild>
              <Link to={`/customers/${customer.id}/edit`}>
                <RiPencilLine data-icon="inline-start" />
                {tc('actions.edit')}
              </Link>
            </Button>
          ) : null
        }
      />
      <Stagger className="grid items-start gap-4 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
        <StaggerItem>
          <ContactPanel customer={customer} />
        </StaggerItem>
        <StaggerItem>
          {/* Keyed by customer, so another customer starts on the first page. */}
          <CustomerPurchases key={customer.id} customerId={customer.id} />
        </StaggerItem>
      </Stagger>
    </>
  )
}
