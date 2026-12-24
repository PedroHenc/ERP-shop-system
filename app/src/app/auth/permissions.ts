import { useAuth } from './AuthProvider'
import type { Role } from './types'

export type Permission =
  | 'products.write'
  | 'brands.write'
  | 'sales.write'
  | 'sales.cancel'
  | 'customers.read'
  | 'customers.create'
  | 'customers.write'
  | 'stock.move'
  | 'reports.read'
  | 'suppliers.read'
  | 'suppliers.write'
  | 'users.manage'
  | 'store.manage'
  | 'purchases.read'
  | 'purchases.write'

/** Mirrors the permission matrix of the API (spec §3). */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: ['sales.write', 'sales.cancel', 'customers.read', 'customers.create', 'customers.write', 'products.write', 'brands.write', 'stock.move', 'reports.read', 'suppliers.read', 'suppliers.write', 'users.manage', 'store.manage', 'purchases.read', 'purchases.write'],
  MANAGER: ['sales.write', 'sales.cancel', 'customers.read', 'customers.create', 'customers.write', 'products.write', 'brands.write', 'stock.move', 'reports.read', 'suppliers.read', 'suppliers.write', 'purchases.read', 'purchases.write'],
  STOCK: ['products.write', 'brands.write', 'stock.move', 'suppliers.read', 'purchases.read'],
  CASHIER: ['sales.write', 'customers.read', 'customers.create'],
}

export function can(role: Role | undefined, permission: Permission): boolean {
  return role !== undefined && ROLE_PERMISSIONS[role].includes(permission)
}

export function useCan(permission: Permission): boolean {
  const { user } = useAuth()
  return can(user?.role, permission)
}
