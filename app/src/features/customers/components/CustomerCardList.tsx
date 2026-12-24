import { motion } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import type { Customer } from '@/features/customers/types'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { useRowMotion } from '@/shared/list/useRowMotion'
import { type CustomerActions, CustomerRowActions } from './CustomerTable'
import { placeholderKeys } from '@/shared/list/placeholder-keys'

interface CustomerCardListProps extends CustomerActions {
  customers: Customer[]
  /** True on the first load, before any data exists. */
  loading: boolean
}

const SKELETON_CARDS = 6

/** Compact (phone) rendering of the customer list: legal name, phone and status on each card. */
export function CustomerCardList({ customers, loading, onDeactivate, onActivate }: CustomerCardListProps) {
  const cards = useRowMotion('customers-cards', !loading && customers.length > 0, customers.length)
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="flex flex-col divide-y" aria-hidden="true">
        {placeholderKeys(SKELETON_CARDS).map((key) => (
          <div key={key} className="flex flex-col gap-2 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-1/4" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <ul className="flex flex-col divide-y">
      {customers.map((customer, index) => (
        <motion.li
          {...cards.rowProps(index, String(customer.id))}
          key={customer.id}
          className="flex flex-col gap-2 cursor-pointer p-4 transition-colors hover:bg-muted/40"
          onClick={() => void navigate(`/customers/${customer.id}`)}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <Link
                to={`/customers/${customer.id}`}
                className="truncate font-medium hover:underline"
                onClick={(event) => event.stopPropagation()}
              >
                {customer.name}
              </Link>
              {customer.phone ? <span className="text-xs text-muted-foreground">{customer.phone}</span> : null}
            </div>
            <CustomerRowActions customer={customer} onDeactivate={onDeactivate} onActivate={onActivate} />
          </div>
          <div>
            <StatusBadge active={customer.active} />
          </div>
        </motion.li>
      ))}
    </ul>
  )
}
