/**
 * Unit tests for the NAV_ITEMS source-of-truth helpers.
 *
 * Covers (Req 4.1, 4.2):
 *   - Every Owner-only NAV_ITEM is hidden from Staff.
 *   - The Staff-visible nav set matches Req 4.2's allow-list (POS,
 *     Sales, Shifts, Events) plus any other ALL_ROLES entry.
 *   - `rolesForPath` returns the right list for represented paths and
 *     `null` for unrepresented ones.
 *   - `isOwnerOnlyPath` is consistent with the role assignments.
 */
import { describe, expect, it } from 'vitest';

import { Role } from '@shared';

import {
  isOwnerOnlyPath,
  NAV_ITEMS,
  rolesForPath,
  visibleNavItems,
} from './nav';

describe('NAV_ITEMS', () => {
  it('declares every entry with at least one role', () => {
    for (const item of NAV_ITEMS) {
      expect(item.roles.length).toBeGreaterThan(0);
    }
  });

  it('uses unique paths', () => {
    const paths = NAV_ITEMS.map((item) => item.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('hides Owner-only entries from Staff sessions', () => {
    const staffNav = visibleNavItems(Role.STAFF);
    const staffPaths = staffNav.map((item) => item.path);

    // Req 4.2 allow-list: POS, Sales (My Transactions), Shifts (My Shift),
    // plus Events (Cafe_Event reads are open per Req 19.5; service-level
    // RBAC keeps writes Owner-only).
    expect(staffPaths).toContain('/pos');
    expect(staffPaths).toContain('/sales');
    expect(staffPaths).toContain('/shifts');
    expect(staffPaths).toContain('/events');

    // Owner-only entries must not be visible to Staff (Req 4.1, 4.2).
    expect(staffPaths).not.toContain('/dashboard');
    expect(staffPaths).not.toContain('/menu');
    expect(staffPaths).not.toContain('/categories');
    expect(staffPaths).not.toContain('/expenses');
    expect(staffPaths).not.toContain('/bookkeeping');
    expect(staffPaths).not.toContain('/reports');
    expect(staffPaths).not.toContain('/staff');
    expect(staffPaths).not.toContain('/printer');
    expect(staffPaths).not.toContain('/settings');
    expect(staffPaths).not.toContain('/backup');
  });

  it('shows every entry to Owner sessions', () => {
    const ownerNav = visibleNavItems(Role.OWNER);
    expect(ownerNav.length).toBe(NAV_ITEMS.length);
  });
});

describe('rolesForPath', () => {
  it('returns the configured roles for represented paths', () => {
    const dashboard = rolesForPath('/dashboard');
    expect(dashboard).not.toBeNull();
    expect(dashboard).toEqual([Role.OWNER]);

    const pos = rolesForPath('/pos');
    expect(pos).not.toBeNull();
    expect(pos).toEqual(expect.arrayContaining([Role.OWNER, Role.STAFF]));
  });

  it('returns null for unrepresented paths', () => {
    expect(rolesForPath('/login')).toBeNull();
    expect(rolesForPath('/setup')).toBeNull();
    expect(rolesForPath('/booting')).toBeNull();
    expect(rolesForPath('/db-error')).toBeNull();
    expect(rolesForPath('/unknown-route')).toBeNull();
  });
});

describe('isOwnerOnlyPath', () => {
  it('returns true for Owner-only paths', () => {
    expect(isOwnerOnlyPath('/dashboard')).toBe(true);
    expect(isOwnerOnlyPath('/menu')).toBe(true);
    expect(isOwnerOnlyPath('/staff')).toBe(true);
    expect(isOwnerOnlyPath('/settings')).toBe(true);
  });

  it('returns false for shared paths', () => {
    expect(isOwnerOnlyPath('/pos')).toBe(false);
    expect(isOwnerOnlyPath('/sales')).toBe(false);
    expect(isOwnerOnlyPath('/shifts')).toBe(false);
    expect(isOwnerOnlyPath('/events')).toBe(false);
  });

  it('returns false for unrepresented paths so route gen does not gate them', () => {
    expect(isOwnerOnlyPath('/login')).toBe(false);
    expect(isOwnerOnlyPath('/unknown-route')).toBe(false);
  });
});
