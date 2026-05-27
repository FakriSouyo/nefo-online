/**
 * NAV_ITEMS — single source of truth for sidebar visibility AND route guards.
 *
 * Per design §Layout Shell:
 *
 *   "Sidebar items are emitted from a single NAV_ITEMS table with a
 *    `roles` field, which is the same table consulted by `requireOwner` —
 *    so navigation visibility and access control cannot drift apart."
 *
 * Each entry carries the route path, sidebar label, page element, and the
 * roles allowed both to *see* the entry in the sidebar and to *navigate*
 * to it. Two consumers read from this table:
 *
 *   1. `Sidebar.tsx` filters entries by the active session's role to
 *      decide which links to render (Req 4.1, 4.2).
 *   2. `routes.tsx` generates one `RouteObject` per entry and attaches
 *      `requireOwner` (from `guards.ts`) to entries whose `roles` exclude
 *      Staff. This is the "single source of truth" mechanism — adding or
 *      removing a role on a NAV_ITEM automatically adjusts both the
 *      sidebar and the loader without any further wiring.
 *
 * Rationale for the role assignments:
 *
 *   - `OWNER` only (Req 4.6, 4.7, 14.8, 17.6, 19.6, 20.6, 23 etc.):
 *     Dashboard, Menu, Categories, Expenses, Bookkeeping, Reports, Staff,
 *     Printer Settings, Settings, Backup. These are admin-grade features
 *     whose IPC handlers are also `OWNER`-only in `ROLE_MATRIX`.
 *
 *   - All roles (Req 4.4 + service-level scoping):
 *     POS (every cashier needs it), Sales (Sales_History_Service auto-
 *     scopes Staff sessions to their own orders — Req 4.4), Shifts
 *     (Shift_Service applies `scope:'mine'` for Staff — Req 18.8),
 *     Events (Cafe_Event reads are open per Req 19.5; writes remain
 *     Owner-only at the service layer per Req 19.6).
 *
 * @see design.md §Routing, §Layout Shell
 * @see Requirements 4.1, 4.2
 */
import type { JSX } from 'react';

import { Role } from '@shared';

import { BackupPage } from './features/backup/BackupPage';
import { BookkeepingPage } from './features/bookkeeping/BookkeepingPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { EventsPage } from './features/events/EventsPage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { CategoryPage } from './features/menu/CategoryPage';
import { MenuPage } from './features/menu/MenuPage';
import { PosPage } from './features/pos/PosPage';
import { PrinterSettingsPage } from './features/printer/PrinterSettingsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { SalesHistoryPage } from './features/sales/SalesHistoryPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ShiftsPage } from './features/shifts/ShiftsPage';
import { StaffPage } from './features/staff/StaffPage';

/**
 * Single sidebar / route entry. The `roles` array is read at runtime by
 * both the sidebar and the route generator; treating it as a `readonly`
 * tuple keeps callers from mutating the source of truth at the edges.
 */
export interface NavItem {
  /** Route path matching the URL the renderer navigates to. */
  readonly path: string;
  /** Human-readable label shown in the sidebar. */
  readonly label: string;
  /** Element rendered for this route. */
  readonly element: JSX.Element;
  /**
   * Roles permitted to view this nav entry and to navigate to its
   * route. An entry with both `OWNER` and `STAFF` is reachable from any
   * authenticated session; an entry with only `OWNER` triggers
   * `requireOwner` at the route loader and is hidden from Staff in the
   * sidebar.
   */
  readonly roles: readonly Role[];
}

/** Convenience role lists. Frozen so call sites cannot mutate them. */
const ALL_ROLES: readonly Role[] = Object.freeze([Role.OWNER, Role.STAFF]);
const OWNER_ONLY: readonly Role[] = Object.freeze([Role.OWNER]);

/**
 * Authoritative table. Order in this array is the order entries appear
 * in the sidebar. New routes are added by appending here — both the
 * sidebar and the route table pick the change up automatically.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    element: <DashboardPage />,
    roles: OWNER_ONLY,
  },
  { path: '/pos', label: 'POS', element: <PosPage />, roles: ALL_ROLES },
  {
    path: '/menu',
    label: 'Menu',
    element: <MenuPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/categories',
    label: 'Categories',
    element: <CategoryPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/sales',
    label: 'Sales',
    element: <SalesHistoryPage />,
    roles: ALL_ROLES,
  },
  {
    path: '/expenses',
    label: 'Expenses',
    element: <ExpensesPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/bookkeeping',
    label: 'Bookkeeping',
    element: <BookkeepingPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/reports',
    label: 'Reports',
    element: <ReportsPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/shifts',
    label: 'Shifts',
    element: <ShiftsPage />,
    roles: ALL_ROLES,
  },
  {
    path: '/events',
    label: 'Events',
    element: <EventsPage />,
    roles: ALL_ROLES,
  },
  {
    path: '/staff',
    label: 'Staff',
    element: <StaffPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/printer',
    label: 'Printer Settings',
    element: <PrinterSettingsPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/settings',
    label: 'Settings',
    element: <SettingsPage />,
    roles: OWNER_ONLY,
  },
  {
    path: '/backup',
    label: 'Backup',
    element: <BackupPage />,
    roles: OWNER_ONLY,
  },
] as const;

/**
 * Look up the roles permitted for a given path. Returns `null` when the
 * path is not represented in NAV_ITEMS — used by `requireSession` to
 * skip the role check for routes outside the sidebar (e.g., the
 * implicit `/` index redirect).
 */
export function rolesForPath(path: string): readonly Role[] | null {
  const item = NAV_ITEMS.find((n) => n.path === path);
  return item ? item.roles : null;
}

/**
 * Filter NAV_ITEMS to the entries the given role can see. Entries with
 * no role (an empty `roles` array — not currently produced) are
 * defensively excluded so an empty list never silently grants access.
 */
export function visibleNavItems(role: Role): readonly NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

/**
 * Returns true when `path` requires the `OWNER` role — i.e., when its
 * NAV_ITEM excludes `STAFF`. Used by `routes.tsx` to attach
 * `requireOwner` to the right child routes.
 */
export function isOwnerOnlyPath(path: string): boolean {
  const allowed = rolesForPath(path);
  if (allowed === null) return false;
  return !allowed.includes(Role.STAFF);
}
