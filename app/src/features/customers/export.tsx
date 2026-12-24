import { useTranslation } from 'react-i18next'
import { ExportCsvButton } from '@/shared/export/ExportCsvButton'
import type { CsvColumn } from '@/shared/export/csv'
import { fetchCustomersPage } from './api'
import type { Customer, CustomerListParams } from './types'

/** Every customer matching the list's filters and sort, as a spreadsheet. */
export function ExportCustomersButton({ params }: { params: CustomerListParams }) {
  const { t } = useTranslation('customers')
  const { t: tc } = useTranslation()
  const columns: CsvColumn<Customer>[] = [
    { header: t('form.fields.name'), value: (c) => c.name },
    { header: t('form.fields.email'), value: (c) => c.email },
    { header: t('form.fields.phone'), value: (c) => c.phone },
    { header: t('columns.status'), value: (c) => (c.active ? tc('status.active') : tc('status.inactive')) },
  ]
  return (
    <ExportCsvButton
      filename={t('export.filename')}
      columns={columns}
      fetchPage={(page, size) => fetchCustomersPage({ ...params, page, size })}
      size="default"
    />
  )
}
