import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { CustomerForm } from '@/features/customers/components/CustomerForm'
import { useCreateCustomer, useCustomer, useUpdateCustomer } from '@/features/customers/queries'
import { customerFormDefaults, toCustomerFormValues, toCustomerRequest } from '@/features/customers/schema'
import type { CustomerFormValues } from '@/features/customers/schema'
import type { Customer } from '@/features/customers/types'
import { isApiError } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/PageHeader'
import { FormSkeleton } from '@/shared/forms/FormSkeleton'

/** After saving: a new customer goes back to the list, an edited one to their page. */
function useSaved(to = '/customers') {
  const { t } = useTranslation('customers')
  const navigate = useNavigate()
  return () => {
    toast.success(t('form.saved'))
    void navigate(to)
  }
}

function CreateCustomer() {
  const { t } = useTranslation('customers')
  const create = useCreateCustomer()
  const onSaved = useSaved()
  return (
    <>
      <PageHeader title={t('form.newTitle')} />
      <CustomerForm
        defaultValues={customerFormDefaults}
        submitting={create.isPending}
        onSubmit={async (values: CustomerFormValues) => {
          await create.mutateAsync(toCustomerRequest(values, null))
        }}
        onSaved={onSaved}
      />
    </>
  )
}

function EditCustomer({ id }: { id: number }) {
  const { t } = useTranslation('customers')
  const { data: customer, isPending, isFetching, error, refetch } = useCustomer(id)
  // Bumped after a manual reload so the form remounts with the server data.
  const [reloads, setReloads] = useState(0)

  // Until this mount's first fetch completes, cached data may be stale; the form snapshots whatever it first sees.
  const [ready, setReady] = useState(false)
  if (!ready && customer && !isFetching) setReady(true)

  if (isPending || (!ready && isFetching && !error)) {
    return (
      <>
        <PageHeader title={t('form.editTitle')} />
        <FormSkeleton sections={1} />
      </>
    )
  }

  if (error || !customer) {
    const notFound = isApiError(error) && error.status === 404
    return (
      <>
        <PageHeader title={t('form.editTitle')} />
        <Alert variant="destructive" className="max-w-xl">
          <AlertTitle>{notFound ? t('form.notFound') : t('list.error')}</AlertTitle>
          <AlertDescription>
            <Link to="/customers" className="underline">
              {t('form.backToCustomers')}
            </Link>
          </AlertDescription>
        </Alert>
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('form.editTitle')} />
      <EditForm
        key={reloads}
        customer={customer}
        id={id}
        onReload={() => void refetch().then(() => setReloads((count) => count + 1))}
      />
    </>
  )
}

/** Freezes the field values and their version together at mount, so a background refetch can't pair old values with a newer version. */
function EditForm({ customer, id, onReload }: { customer: Customer; id: number; onReload: () => void }) {
  const update = useUpdateCustomer(id)
  const onSaved = useSaved(`/customers/${id}`)
  const [snapshot] = useState(() => ({ values: toCustomerFormValues(customer), version: customer.version }))
  return (
    <CustomerForm
      defaultValues={snapshot.values}
      submitting={update.isPending}
      onSubmit={async (values: CustomerFormValues) => {
        await update.mutateAsync(toCustomerRequest(values, snapshot.version))
      }}
      onSaved={onSaved}
      onReload={onReload}
      cancelTo={`/customers/${id}`}
      createdDate={customer.createdDate}
      lastModifiedDate={customer.lastModifiedDate}
    />
  )
}

export function CustomerFormPage() {
  const { id } = useParams()
  if (id === undefined) return <CreateCustomer />
  const numericId = Number(id)
  // Non-numeric ids fall into the same "not found" state as a 404.
  return Number.isInteger(numericId) ? <EditCustomer id={numericId} /> : <EditCustomer id={-1} />
}
