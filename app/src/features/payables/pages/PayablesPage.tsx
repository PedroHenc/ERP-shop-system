import { RiAddLine, RiBillLine } from '@remixicon/react'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ADD_ICON_MOTION, Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useActiveSuppliers } from '@/features/purchases/queries'
import { DataTablePagination } from '@/shared/components/DataTablePagination'
import { PageHeader } from '@/shared/components/PageHeader'
import { SegmentedControl } from '@/shared/components/SegmentedControl'
import { EmptyState } from '@/shared/list/EmptyState'
import { FiltersButton } from '@/shared/list/FiltersButton'
import { ListCard } from '@/shared/list/ListCard'
import { ListError } from '@/shared/list/ListError'
import { SearchInput } from '@/shared/list/SearchInput'
import { useDebouncedText } from '@/shared/list/useDebouncedText'
import { useListSearchParams } from '@/shared/list/useListSearchParams'
import { PayDialog } from '../components/PayDialog'
import { PayableList } from '../components/PayableList'
import { ExportPayablesButton } from '../export'
import { PAGE_SIZES, PAYABLE_VIEWS, type PayableView, payableListParams, toPayableQuery, toPayableView } from '../list-params'
import { usePayables } from '../queries'
import type { PayableSummary } from '../types'

/** Accounts payable: the open bills first, the most urgent on top. */
export function PayablesPage() {
  const { t } = useTranslation('payables')
  const { t: tc } = useTranslation()
  const { params, update, updateFilters, updateTextFilter, clearFilters } = useListSearchParams(payableListParams)
  const query = useMemo(() => toPayableQuery(params), [params])
  const view = toPayableView(params.view)
  const { data, isPending, isError, isPlaceholderData, refetch } = usePayables(query)
  const { data: suppliers = [] } = useActiveSuppliers()
  const [search, setSearch] = useDebouncedText(params.search, (value) => updateTextFilter({ search: value }))
  const [paying, setPaying] = useState<PayableSummary | null>(null)
  const panelFilters = [params.supplierId, params.dueFrom, params.dueTo].filter((value) => value !== undefined).length

  const newButton = (
    <Button asChild>
      <Link to="/payables/new">
        <RiAddLine data-icon="inline-start" className={ADD_ICON_MOTION} />
        {t('list.new')}
      </Link>
    </Button>
  )

  let body: ReactNode
  if (isError) {
    body = <ListError message={t('list.error')} onRetry={() => void refetch()} />
  } else if (data && data.content.length === 0) {
    body = payableListParams.hasActiveFilters(params) ? (
      <EmptyState
        icon={RiBillLine}
        title={tc('empty.noResultsTitle')}
        description={tc('empty.noResultsDescription')}
        action={
          <Button variant="outline" onClick={clearFilters}>
            {tc('actions.clearFilters')}
          </Button>
        }
      />
    ) : (
      <EmptyState icon={RiBillLine} title={t('list.emptyTitle')} description={t('list.emptyDescription')} action={newButton} />
    )
  } else {
    body = (
      <div className="px-2 py-2 sm:px-3">
        <PayableList payables={data?.content ?? []} loading={isPending} onPay={setPaying} />
      </div>
    )
  }

  const toolbar = (
    <>
      <SegmentedControl<PayableView>
        label={t('list.statusLabel')}
        value={view}
        onChange={(next) => updateFilters({ view: next === 'open' ? undefined : next })}
        options={PAYABLE_VIEWS.map((value) => ({ value, label: t(`list.view.${value}`) }))}
      />
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <SearchInput value={search} onChange={setSearch} label={t('list.search')} />
        <FiltersButton
          activeCount={panelFilters}
          onClear={() => updateFilters({ supplierId: undefined, dueFrom: undefined, dueTo: undefined })}
        >
          <Field>
            <FieldLabel htmlFor="payables-supplier">{t('form.supplier')}</FieldLabel>
            <Select
              value={params.supplierId === undefined ? 'any' : String(params.supplierId)}
              onValueChange={(value) => updateFilters({ supplierId: value === 'any' ? undefined : Number(value) })}
            >
              <SelectTrigger id="payables-supplier" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="any">{t('list.anySupplier')}</SelectItem>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={String(supplier.id)}>
                    {supplier.tradeName || supplier.legalName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="payables-due-from">{t('list.dueFrom')}</FieldLabel>
            <Input
              id="payables-due-from"
              type="date"
              value={params.dueFrom ?? ''}
              onChange={(event) => updateFilters({ dueFrom: event.target.value || undefined })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="payables-due-to">{t('list.dueTo')}</FieldLabel>
            <Input
              id="payables-due-to"
              type="date"
              value={params.dueTo ?? ''}
              onChange={(event) => updateFilters({ dueTo: event.target.value || undefined })}
            />
          </Field>
        </FiltersButton>
      </div>
    </>
  )

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <ExportPayablesButton query={query} />
            {newButton}
          </>
        }
      />
      <ListCard
        toolbar={toolbar}
        refreshing={isPlaceholderData}
        footer={
          !isError && data !== undefined && data.content.length > 0 ? (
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
      <PayDialog payable={paying} onClose={() => setPaying(null)} />
    </>
  )
}
