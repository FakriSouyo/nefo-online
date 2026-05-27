/**
 * Unit tests for `Staff_Management_Service` (Req 5.1–5.9).
 *
 * Drives the service against a fixture PrismaClient so every test
 * runs in milliseconds, regardless of argon2 cost. The argon2-bound
 * tests (real hashing, real DB) live in the integration suite.
 *
 * Focus areas:
 *   - validation totality (empty / too-short / too-long / wrong type)
 *   - case-insensitive uniqueness on create + update (Req 5.2)
 *   - "no DB write on validation failure" (Req 29.4)
 *   - update preserves id and unchanged fields (Req 5.5)
 *   - resetPassword updates only the hash (Req 5.6)
 *   - delete rejects when the user has Orders (Req 5.8)
 *   - delete succeeds for users with zero Orders (Req 5.9)
 *   - list returns Staff rows only, ordered by username
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Role } from '@shared/domain/enums';

import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../ipc/errors';
import * as passwordModule from '../security/password';

import { StaffService } from './staff.service';

/* ------------------------------------------------------------------ */
/* Fixture types                                                       */
/* ------------------------------------------------------------------ */

type UserRow = {
  id: string;
  username: string;
  display_name: string | null;
  password_hash: string;
  role: 'OWNER' | 'STAFF';
  active: boolean;
  created_at: Date;
  updated_at: Date;
};

interface FixtureClient {
  user: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  order: {
    count: ReturnType<typeof vi.fn>;
  };
}

/**
 * Build an in-memory PrismaClient stand-in. Only the methods used by
 * `StaffService` are implemented; the rest are missing on purpose so
 * unintended calls fail loudly.
 */
function makeClient(
  initialUsers: UserRow[] = [],
  ordersByCashier: Record<string, number> = {},
): FixtureClient {
  const rows: UserRow[] = [...initialUsers];

  const client: FixtureClient = {
    user: {
      findMany: vi.fn(
        async ({
          where,
          orderBy: _orderBy,
          select: _select,
        }: {
          where?: { role?: string };
          orderBy?: unknown;
          select?: Record<string, true>;
        }) => {
          const filtered = where?.role
            ? rows.filter((r) => r.role === where.role)
            : rows;
          // Return only the requested columns to mirror Prisma's
          // `select` behaviour. The service requests several shapes;
          // we always return the full row and let the service ignore
          // the extras — this is fine for unit tests.
          return filtered.map((r) => ({ ...r }));
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
        if (where.id !== undefined) {
          return rows.find((r) => r.id === where.id) ?? null;
        }
        return null;
      }),
      create: vi.fn(
        async ({
          data,
          select: _select,
        }: {
          data: Omit<UserRow, 'id' | 'created_at' | 'updated_at'>;
          select?: Record<string, true>;
        }) => {
          const now = new Date('2024-01-01T00:00:00Z');
          const row: UserRow = {
            id: `u_${rows.length + 1}`,
            ...data,
            created_at: now,
            updated_at: now,
          };
          rows.push(row);
          return { ...row };
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
          select: _select,
        }: {
          where: { id: string };
          data: Partial<UserRow>;
          select?: Record<string, true>;
        }) => {
          const idx = rows.findIndex((r) => r.id === where.id);
          if (idx < 0) {
            const err = new Error('Record to update not found');
            (err as { code?: string }).code = 'P2025';
            throw err;
          }
          const updated = { ...rows[idx]!, ...data, updated_at: new Date() };
          rows[idx] = updated;
          return { ...updated };
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = rows.findIndex((r) => r.id === where.id);
        if (idx < 0) {
          const err = new Error('Record to delete not found');
          (err as { code?: string }).code = 'P2025';
          throw err;
        }
        const [removed] = rows.splice(idx, 1);
        return removed;
      }),
    },
    order: {
      count: vi.fn(async ({ where }: { where?: { cashier_id?: string } }) => {
        if (where?.cashier_id !== undefined) {
          return ordersByCashier[where.cashier_id] ?? 0;
        }
        return Object.values(ordersByCashier).reduce((a, b) => a + b, 0);
      }),
    },
  };
  return client;
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  vi.spyOn(passwordModule, 'hashPassword').mockResolvedValue(
    '$argon2id$v=19$fixture',
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* createStaff (Req 5.1, 5.2, 5.3, 5.4)                                */
/* ------------------------------------------------------------------ */

describe('StaffService.createStaff', () => {
  it('rejects empty username with VALIDATION', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({ username: '', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only username', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({ username: '   ', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('rejects username < 3 chars after trim (Req 5.3)', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({ username: 'ab', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects username > 32 chars after trim (Req 5.3)', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({
        username: 'a'.repeat(33),
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects password < 8 chars (Req 5.4)', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({ username: 'staff1', password: '1234567' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects password > 128 chars (Req 5.4)', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({
        username: 'staff1',
        password: 'p'.repeat(129),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a case-insensitive duplicate username with CONFLICT (Req 5.2)', async () => {
    const db = makeClient([
      {
        id: 'u_existing',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({ username: 'CASHIER', password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate against a trimmed input (Req 5.2)', async () => {
    const db = makeClient([
      {
        id: 'u_existing',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({
        username: '  Cashier  ',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('persists a Staff with a hashed password and active=true (Req 5.1, 3.7)', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    const result = await svc.createStaff({
      username: '  staff1  ',
      password: 'password123',
      displayName: 'Cashier #1',
    });

    expect(db.user.create).toHaveBeenCalledTimes(1);
    const call = db.user.create.mock.calls[0]?.[0] as {
      data: Omit<UserRow, 'id' | 'created_at' | 'updated_at'>;
    };
    expect(call.data.username).toBe('staff1'); // trimmed
    expect(call.data.password_hash).not.toBe('password123');
    expect(call.data.password_hash).toBe('$argon2id$v=19$fixture');
    expect(call.data.role).toBe(Role.STAFF);
    expect(call.data.active).toBe(true);
    expect(call.data.display_name).toBe('Cashier #1');

    expect(result.user.username).toBe('staff1');
    expect(result.user.role).toBe(Role.STAFF);
    expect(result.user.active).toBe(true);
    expect(result.user.displayName).toBe('Cashier #1');
  });

  it('treats empty/whitespace displayName as null', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await svc.createStaff({
      username: 'staff1',
      password: 'password123',
      displayName: '   ',
    });
    const call = db.user.create.mock.calls[0]?.[0] as {
      data: Omit<UserRow, 'id' | 'created_at' | 'updated_at'>;
    };
    expect(call.data.display_name).toBeNull();
  });

  it('rejects displayName longer than 64 characters', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.createStaff({
        username: 'staff1',
        password: 'password123',
        displayName: 'x'.repeat(65),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* updateStaff (Req 5.5)                                               */
/* ------------------------------------------------------------------ */

describe('StaffService.updateStaff', () => {
  it('throws NotFoundError for an unknown id', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.updateStaff({ id: 'missing', patch: { username: 'staff1' } }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('updates the username and preserves the id (Req 5.5)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'old-name',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    const { user } = await svc.updateStaff({
      id: 'u_1',
      patch: { username: 'new-name' },
    });
    expect(user.id).toBe('u_1');
    expect(user.username).toBe('new-name');
  });

  it('allows changing only the casing of the same row without conflict', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    const { user } = await svc.updateStaff({
      id: 'u_1',
      patch: { username: 'CASHIER' },
    });
    expect(user.username).toBe('CASHIER');
  });

  it('rejects a case-insensitive duplicate against another row (Req 5.2)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 'u_2',
        username: 'manager',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await expect(
      svc.updateStaff({ id: 'u_2', patch: { username: 'CASHIER' } }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('returns the row unchanged for an empty patch', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: 'C One',
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    const { user } = await svc.updateStaff({ id: 'u_1', patch: {} });
    expect(user.username).toBe('cashier');
    expect(user.displayName).toBe('C One');
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('clears displayName when patch.displayName is null', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: 'C One',
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    const { user } = await svc.updateStaff({
      id: 'u_1',
      patch: { displayName: null },
    });
    expect(user.displayName).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* resetPassword (Req 5.6)                                             */
/* ------------------------------------------------------------------ */

describe('StaffService.resetPassword', () => {
  it('throws NotFoundError for an unknown id', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.resetPassword({ id: 'missing', password: 'password123' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects password < 8 chars (Req 5.4)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await expect(
      svc.resetPassword({ id: 'u_1', password: 'short' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('updates only the password_hash (Req 5.6)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: 'C One',
        password_hash: 'old-hash',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await svc.resetPassword({ id: 'u_1', password: 'new-password-123' });

    expect(db.user.update).toHaveBeenCalledTimes(1);
    const call = db.user.update.mock.calls[0]?.[0] as {
      where: { id: string };
      data: Partial<UserRow>;
    };
    expect(call.where).toEqual({ id: 'u_1' });
    expect(call.data).toEqual({ password_hash: '$argon2id$v=19$fixture' });
    // Critically, the data payload contains ONLY password_hash —
    // username, display_name, role, active are not touched.
    expect(Object.keys(call.data)).toEqual(['password_hash']);
  });
});

/* ------------------------------------------------------------------ */
/* deactivate (Req 5.7)                                                */
/* ------------------------------------------------------------------ */

describe('StaffService.deactivate', () => {
  it('throws NotFoundError for an unknown id', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(
      svc.deactivate({ id: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('sets active=false (Req 5.7)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await svc.deactivate({ id: 'u_1' });

    expect(db.user.update).toHaveBeenCalledTimes(1);
    const call = db.user.update.mock.calls[0]?.[0] as {
      data: Partial<UserRow>;
    };
    expect(call.data).toEqual({ active: false });
  });

  it('is idempotent on an already-inactive user', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: false,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await expect(svc.deactivate({ id: 'u_1' })).resolves.toEqual({});
  });
});

/* ------------------------------------------------------------------ */
/* delete (Req 5.8, 5.9)                                               */
/* ------------------------------------------------------------------ */

describe('StaffService.delete', () => {
  it('throws NotFoundError for an unknown id', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    await expect(svc.delete({ id: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('rejects with CONFLICT when the user has Orders (Req 5.8)', async () => {
    const db = makeClient(
      [
        {
          id: 'u_1',
          username: 'cashier',
          display_name: null,
          password_hash: 'h',
          role: Role.STAFF,
          active: true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ],
      { u_1: 3 },
    );
    const svc = new StaffService(db as never);
    await expect(svc.delete({ id: 'u_1' })).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(db.user.delete).not.toHaveBeenCalled();
  });

  it('removes the row when the user has zero Orders (Req 5.9)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    await svc.delete({ id: 'u_1' });
    expect(db.user.delete).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                */
/* ------------------------------------------------------------------ */

describe('StaffService.list', () => {
  it('returns Staff rows only (excludes Owners)', async () => {
    const db = makeClient([
      {
        id: 'u_owner',
        username: 'owner',
        display_name: null,
        password_hash: 'h',
        role: Role.OWNER,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 'u_1',
        username: 'cashier',
        display_name: null,
        password_hash: 'h',
        role: Role.STAFF,
        active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const svc = new StaffService(db as never);
    const { users } = await svc.list({});
    expect(users.map((u) => u.username)).toEqual(['cashier']);
  });

  it('returns an empty list when no Staff exist', async () => {
    const db = makeClient();
    const svc = new StaffService(db as never);
    const { users } = await svc.list({});
    expect(users).toEqual([]);
  });
});
