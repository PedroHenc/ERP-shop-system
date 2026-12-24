import { RiAddLine, RiArrowDownSLine, RiCloseLine, RiUserLine } from '@remixicon/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCan } from '@/app/auth/permissions'
import { Button } from '@/components/ui/button'
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useCustomerSearch } from '../queries'
import type { Customer } from '../types'
import { QuickCustomerDialog } from './QuickCustomerDialog'

const DEBOUNCE_MS = 200
const NEW = '__new__'

interface CustomerPickerProps {
  value: Customer | null
  onChange: (customer: Customer | null) => void
}

/** The optional customer of a sale: search by name, phone or email, or register someone without leaving the sale. */
export function CustomerPicker({ value, onChange }: CustomerPickerProps) {
  const { t } = useTranslation('customers')
  const canCreate = useCan('customers.create')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [term, setTerm] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [term])
  const { data, isError, isPending, isPlaceholderData } = useCustomerSearch(debounced, open)
  const customers = data?.content ?? []
  // Results of an earlier term cannot be picked: Enter right after typing would take the wrong person.
  const stale = isPending || isPlaceholderData || term.trim() !== debounced
  // Enter takes the first customer found; "New customer" only when nobody was.
  const [highlighted, setHighlighted] = useState('')
  const [results, setResults] = useState(data)
  if (data !== results) {
    setResults(data)
    setHighlighted(customers.length > 0 ? String(customers[0].id) : NEW)
  }

  function pick(customer: Customer) {
    onChange(customer)
    setOpen(false)
    setTerm('')
  }

  return (
    <div className="flex items-center gap-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={value ? t('picker.selected', { name: value.name }) : t('picker.label')}
            className="min-w-0 flex-1 justify-between rounded-full font-normal"
          >
            <span className="flex min-w-0 items-center gap-2">
              <RiUserLine className="text-muted-foreground" />
              <span className={cn('truncate', value ? 'font-semibold' : 'text-muted-foreground')}>
                {value ? value.name : t('picker.label')}
              </span>
            </span>
            <RiArrowDownSLine className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
          {/* The API searches (phones match by digits), so the list must not filter again. */}
          <Command shouldFilter={false} value={highlighted} onValueChange={setHighlighted}>
            <CommandInput placeholder={t('picker.search')} aria-label={t('picker.search')} value={term} onValueChange={setTerm} />
            <CommandList>
              {isError || (!stale && customers.length === 0) ? (
                <p role="status" className="text-muted-foreground px-4 py-5 text-center text-sm">
                  {isError ? t('list.error') : t('picker.empty')}
                </p>
              ) : null}
              {customers.length > 0 ? (
                <CommandGroup>
                  {customers.map((customer) => (
                    <CommandItem key={customer.id} value={String(customer.id)} disabled={stale} onSelect={() => pick(customer)}>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{customer.name}</span>
                        {customer.phone || customer.email ? (
                          <span className="text-muted-foreground truncate text-xs">{customer.phone ?? customer.email}</span>
                        ) : null}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : null}
              {canCreate ? (
                <CommandGroup>
                  <CommandItem
                    value={NEW}
                    disabled={stale}
                    onSelect={() => {
                      setOpen(false)
                      setCreating(true)
                    }}
                  >
                    <RiAddLine />
                    {t('list.newCustomer')}
                  </CommandItem>
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value ? (
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t('picker.remove')} onClick={() => onChange(null)}>
          <RiCloseLine />
        </Button>
      ) : null}
      {creating ? <QuickCustomerDialog initialText={term.trim()} onCreated={pick} onClose={() => setCreating(false)} /> : null}
    </div>
  )
}
