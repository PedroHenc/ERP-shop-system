import { useTranslation } from 'react-i18next'
import { ExportCsvButton } from '@/shared/export/ExportCsvButton'
import type { CsvColumn } from '@/shared/export/csv'
import { fetchPayables } from './api'
import { fromIsoDate } from './due'
import type { PayableQuery, PayableSummary } from './types'

/** Every bill matching the page's filters, as a spreadsheet. */
export function ExportPayablesButton({ query }: { query: PayableQuery }) {
  const { t, i18n } = useTranslation('payables')
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short' })
  const columns: CsvColumn<PayableSummary>[] = [
    { header: t('form.description'), value: (p) => p.description },
    { header: t('form.supplier'), value: (p) => p.supplierName },
    { header: t('form.dueDate'), value: (p) => date.format(fromIsoDate(p.dueDate)) },
    { header: t('list.statusLabel'), value: (p) => t(`status.${p.status}`) },
    { header: t('pay.paidOn'), value: (p) => (p.paidOn ? date.format(fromIsoDate(p.paidOn)) : null) },
    { header: t('form.amount'), value: (p) => p.amount },
  ]
  return (
    <ExportCsvButton
      filename={t('export.filename')}
      columns={columns}
      fetchPage={(page, size) => fetchPayables({ ...query, page, size })}
      size="default"
    />
  )
}
