import { RiAddLine, RiContactsLine } from '@remixicon/react'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useCan } from '@/app/auth/permissions'
import { ADD_ICON_MOTION, Button } from '@/components/ui/button'
import { CustomerCardList } from '@/features/customers/components/CustomerCardList'
import { CustomerTable } from '@/features/customers/components/CustomerTable'
import { PAGE_SIZES, customerListParams } from '@/features/customers/list-params'
import { customerKeys, useSetCustomerStatus, useCustomersPage } from '@/features/customers/queries'
import type { Customer } from '@/features/customers/types'
import { useIsCompact } from '@/hooks/use-compact'
import { isApiError } from '@/shared/api/http'
import { DataTablePagination } from '@/shared/components/DataTablePagination'
import { ExportCustomersButton } from '@/features/customers/export'
import { PageHeader } from '@/shared/components/PageHeader'
import { SetStatusDialog } from '@/shared/components/SetStatusDialog'
import { EmptyState } from '@/shared/list/EmptyState'
import { ListCard } from '@/shared/list/ListCard'
import { ListError } from '@/shared/list/ListError'
import { SearchInput } from '@/shared/list/SearchInput'
import { StatusTabs } from '@/shared/list/StatusTabs'
import { useDebouncedText } from '@/shared/list/useDebouncedText'
import { useListSearchParams } from '@/shared/list/useListSearchParams'

export function CustomerListPage() {
  const { t } = useTranslation('customers')
  const { t: tc } = useTranslation()
  const queryClient = useQueryClient()
  const compact = useIsCompact()
  const canCreate = useCan('customers.create')
  const canWrite = useCan('customers.write')
  const { params, update, updateFilters, updateTextFilter, clearFilters } = useListSearchParams(customerListParams)
  const [toDeactivate, setToDeactivate] = useState<Customer | null>(null)
  const { data, isPending, isError, isPlaceholderData, refetch } = useCustomersPage(params)
  const { mutateAsync: setStatus } = useSetCustomerStatus()
  const [search, setSearch] = useDebouncedText(params.search, (value) => updateTextFilter({ search: value }))

  async function changeStatus(customer: Customer, active: boolean) {
    try {
      await setStatus({ id: customer.id, active })
      toast.success(active ? t('status.activated') : t('status.deactivated'))
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error(t('status.notFound'))
        await queryClient.invalidateQueries({ queryKey: customerKeys.all })
      } else if (!(isApiError(error) && error.status === 403)) {
        // A 403 already got the global permission toast.
        toast.error(tc('errors.unexpected'))
      }
    }
  }

  const newCustomerButton = canCreate ? (
    <Button asChild>
      <Link to="/customers/new">
        <RiAddLine data-icon="inline-start" className={ADD_ICON_MOTION} />
        {t('list.newCustomer')}
      </Link>
    </Button>
  ) : null

  const actions = {
    onDeactivate: setToDeactivate,
    onActivate: (customer: Customer) => void changeStatus(customer, true),
  }

  let body: ReactNode
  if (isError) {
    body = <ListError message={t('list.error')} onRetry={() => void refetch()} />
  } else if (data && data.content.length === 0) {
    body = customerListParams.hasActiveFilters(params) ? (
      <EmptyState
        icon={RiContactsLine}
        title={tc('empty.noResultsTitle')}
        description={tc('empty.noResultsDescription')}
        action={
          <Button variant="outline" onClick={clearFilters}>
            {tc('actions.clearFilters')}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={RiContactsLine}
        title={t('list.emptyTitle')}
        description={t('list.emptyDescription')}
        action={newCustomerButton}
      />
    )
  } else if (compact) {
    body = <CustomerCardList customers={data?.content ?? []} loading={isPending} {...actions} />
  } else {
    body = (
      <CustomerTable
        customers={data?.content ?? []}
        loading={isPending}
        sortBy={params.sortBy}
        direction={params.direction}
        onSortChange={(sortBy, direction) => update({ sortBy, direction, page: 0 })}
        {...actions}
      />
    )
  }

  const toolbar = (
    <>
      <StatusTabs
        value={params.active}
        onChange={(active) => updateFilters({ active })}
        count={isPlaceholderData ? undefined : data?.totalElements}
      />
      <SearchInput value={search} onChange={setSearch} label={t('list.searchCustomers')} />
    </>
  )

  const showFooter = !isError && data !== undefined && data.content.length > 0

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <>
            {/* The whole customer base in a file is for who manages it, not for every cashier. */}
            {canWrite ? <ExportCustomersButton params={params} /> : null}
            {newCustomerButton}
          </>
        }
      />
      <ListCard
        toolbar={toolbar}
        refreshing={isPlaceholderData}
        footer={
          showFooter ? (
            <DataTablePagination
              page={params.page}
              size={params.size}
              sizes={PAGE_SIZES}
              totalElements={data.totalElements}
              totalPages={data.totalPages}
              onPageChange={(page) => update({ page })}
              onSizeChange={(size) => update({ size, page: 0 })}
            />
          ) : undefined
        }
      >
        {body}
      </ListCard>
      <SetStatusDialog
        name={toDeactivate?.name ?? null}
        onOpenChange={(open) => {
          if (!open) setToDeactivate(null)
        }}
        onConfirm={async () => {
          if (toDeactivate) await changeStatus(toDeactivate, false)
          setToDeactivate(null)
        }}
      />
    </>
  )
}
