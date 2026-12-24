import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SaleDetailDialog } from '@/features/sales/components/SaleDetailDialog'
import { SaleList } from '@/features/sales/components/SaleList'
import { useSalesPage } from '@/features/sales/queries'
import { DataTablePagination } from '@/shared/components/DataTablePagination'
import { Panel } from '@/shared/components/Panel'
import { ListError } from '@/shared/list/ListError'
import { PAGE_SIZES } from '../list-params'

/** Everything the customer bought, newest first; each sale opens its detail. */
export function CustomerPurchases({ customerId }: { customerId: number }) {
  const { t } = useTranslation('customers')
  const [page, setPage] = useState(0)
  const [size, setSize] = useState<number>(10)
  const [openSale, setOpenSale] = useState<number | null>(null)
  const { data, isPending, isError, refetch } = useSalesPage({ customerId, page, size })

  return (
    <Panel title={t('purchases.title')} description={t('purchases.description')} padding="flush">
      {isError ? (
        <ListError message={t('purchases.error')} onRetry={() => void refetch()} />
      ) : data?.totalElements === 0 ? (
        <p className="text-muted-foreground px-3 pb-2 text-sm">{t('purchases.empty')}</p>
      ) : (
        <>
          <SaleList sales={data?.content ?? []} loading={isPending} showCustomer={false} onOpen={(sale) => setOpenSale(sale.id)} />
          {data ? (
            <DataTablePagination
              page={page}
              size={size}
              sizes={PAGE_SIZES}
              totalElements={data.totalElements}
              totalPages={data.totalPages}
              onPageChange={setPage}
              onSizeChange={(next) => {
                setSize(next)
                setPage(0)
              }}
            />
          ) : null}
        </>
      )}
      <SaleDetailDialog saleId={openSale} onOpenChange={(open) => !open && setOpenSale(null)} />
    </Panel>
  )
}
