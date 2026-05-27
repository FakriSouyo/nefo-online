/**
 * Integration test: Staff_Management_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite under
 * a temp directory and the live argon2 hashing module. Covers the
 * cases that the unit tests cannot exercise:
 *
 *   - argon2id is actually invoked on create / resetPassword, and
 *     the persisted hash is NOT the plaintext (Req 3.7)
 *   - case-insensitive uniqueness across the real `findMany` path
 *     (Req 5.2)
 *   - delete with existing transactions surfaces CONFLICT against
 *     a real Order row (Req 5.8)
 *   - delete with zero transactions removes the row (Req 5.9)
 *   - login flow stops working for deactivated users (Req 5.7 round
 *     trip — verified by attempting `Auth_Service.login`)
 *
 * argon2 is slow (~50–100ms per hash with the design parameters); we
 * keep the suite small so the integration project stays under its
 * 60-second budget.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { Role } from '@shared/domain/enums';

import { setUserDataOverride } from '../db/paths';
import { ConflictError, NotFoundError } from '../ipc/errors';
import { clearSession } from '../security/session';

import { AuthService } from './auth.service';
import { DatabaseService } from './database.service';
import { StaffService } from './staff.service';

let tempDir: string;
let dbService: DatabaseService;
let staffSvc: StaffService;
let authSvc: AuthService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-staff-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  staffSvc = new StaffService(dbService.getClient());
  authSvc = new AuthService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  // Wipe the rows the suite touches between tests. Order matters:
  // payments → order_items → orders → users (FKs point upward).
  const db = dbService.getClient();
  await db.payment.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.user.deleteMany({});
  clearSession();
});

afterEach(() => {
  clearSession();
});

/* ------------------------------------------------------------------ */
/* createStaff                                                         */
/* ------------------------------------------------------------------ */

describe('StaffService.createStaff (integration)', () => {
  it('persists a Staff row with a non-plaintext hash (Req 5.1, 3.7)', async () => {
    const result = await staffSvc.createStaff({
      username: '  cashier  ',
      password: 'super-secret-password',
      displayName: 'Cashier #1',
    });

    expect(result.user.role).toBe(Role.STAFF);
    expect(result.user.username).toBe('cashier'); // trimmed
    expect(result.user.active).toBe(true);
    expect(result.user.displayName).toBe('Cashier #1');

    const row = await dbService.getClient().user.findUnique({
      where: { username: 'cashier' },
    });
    expect(row).not.toBeNull();
    expect(row!.role).toBe(Role.STAFF);
    expect(row!.password_hash).not.toBe('super-secret-password');
    expect(row!.password_hash.startsWith('$argon2id$')).toBe(true);
  });

  it('rejects a case-insensitive duplicate against an existing row (Req 5.2)', async () => {
    await staffSvc.createStaff({
      username: 'cashier',
      password: 'super-secret-password',
    });

    await expect(
      staffSvc.createStaff({
        username: 'CASHIER',
        password: 'another-password',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

/* ------------------------------------------------------------------ */
/* resetPassword                                                       */
/* ------------------------------------------------------------------ */

describe('StaffService.resetPassword (integration)', () => {
  it('updates the hash and the new password authenticates (Req 5.6)', async () => {
    const created = await staffSvc.createStaff({
      username: 'cashier',
      password: 'old-password-1',
    });

    await staffSvc.resetPassword({
      id: created.user.id,
      password: 'new-password-2',
    });

    // Old password should no longer authenticate.
    await expect(
      authSvc.login({ username: 'cashier', password: 'old-password-1' }),
    ).rejects.toThrow('Invalid username or password');

    // New password should authenticate.
    const { session } = await authSvc.login({
      username: 'cashier',
      password: 'new-password-2',
    });
    expect(session.username).toBe('cashier');
  });
});

/* ------------------------------------------------------------------ */
/* deactivate                                                          */
/* ------------------------------------------------------------------ */

describe('StaffService.deactivate (integration)', () => {
  it('blocks login after deactivation (Req 5.7)', async () => {
    const created = await staffSvc.createStaff({
      username: 'cashier',
      password: 'super-secret-password',
    });

    await staffSvc.deactivate({ id: created.user.id });

    await expect(
      authSvc.login({
        username: 'cashier',
        password: 'super-secret-password',
      }),
    ).rejects.toThrow('Account is deactivated');
  });
});

/* ------------------------------------------------------------------ */
/* delete                                                              */
/* ------------------------------------------------------------------ */

describe('StaffService.delete (integration)', () => {
  it('removes a Staff with zero transactions (Req 5.9)', async () => {
    const created = await staffSvc.createStaff({
      username: 'cashier',
      password: 'super-secret-password',
    });

    await staffSvc.delete({ id: created.user.id });

    const row = await dbService.getClient().user.findUnique({
      where: { id: created.user.id },
    });
    expect(row).toBeNull();
  });

  it('rejects deletion when the Staff has at least one Order (Req 5.8)', async () => {
    const created = await staffSvc.createStaff({
      username: 'cashier',
      password: 'super-secret-password',
    });

    // Insert an Order with the Staff as cashier so the FK fires.
    const db = dbService.getClient();
    await db.order.create({
      data: {
        order_number: '20240101-0001',
        cashier_id: created.user.id,
        status: 'PAID',
        subtotal: '0',
        discount: '0',
        final_price: '0',
        payment_method: 'CASH',
      },
    });

    await expect(
      staffSvc.delete({ id: created.user.id }),
    ).rejects.toBeInstanceOf(ConflictError);

    // The user row must still exist.
    const stillThere = await db.user.findUnique({
      where: { id: created.user.id },
    });
    expect(stillThere).not.toBeNull();
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(
      staffSvc.delete({ id: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                */
/* ------------------------------------------------------------------ */

describe('StaffService.list (integration)', () => {
  it('returns Staff rows ordered by username (excludes Owners)', async () => {
    // Owner created via Auth_Service so the role machinery is realistic.
    await authSvc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });

    await staffSvc.createStaff({
      username: 'zelda',
      password: 'super-secret-password',
    });
    await staffSvc.createStaff({
      username: 'alice',
      password: 'super-secret-password',
    });
    await staffSvc.createStaff({
      username: 'bob',
      password: 'super-secret-password',
    });

    const { users } = await staffSvc.list({});
    expect(users.map((u) => u.username)).toEqual(['alice', 'bob', 'zelda']);
    expect(users.every((u) => u.role === Role.STAFF)).toBe(true);
  });
});
