/**
 * Unit tests for `Auth_Service` (Req 2, 3).
 *
 * The service orchestrates argon2 hashing, the in-memory session
 * store, and PrismaClient calls. We test it here against a fixture
 * Prisma client so we can verify the *order* and *content* of DB
 * lookups — particularly that empty-credential calls short-circuit
 * before any DB work happens (Req 3.2).
 *
 * The argon2-bound tests live in the integration suite where we can
 * afford the `~64 MiB / 3-iteration` cost. This file focuses on:
 *
 *   - validation totality (empty / too-short / too-long inputs)
 *   - "no DB lookup on empty credentials" (Req 3.2)
 *   - inactive-account branch (Req 3.5)
 *   - generic credentials error wording (Req 3.3, 3.4)
 *   - logout / getSession session-store interaction (Req 3.6, 3.8)
 *   - createInitialOwner enforcement that zero Owners exist (Req 2.1)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Role } from '@shared/domain/enums';

import { PermissionError, ValidationError } from '../ipc/errors';
import * as passwordModule from '../security/password';
import {
  clearSession,
  getSession as readSession,
  setSession,
} from '../security/session';

import { AuthService } from './auth.service';

/* ------------------------------------------------------------------ */
/* Prisma fixture                                                      */
/* ------------------------------------------------------------------ */

type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  role: 'OWNER' | 'STAFF';
  active: boolean;
};

interface FixtureClient {
  user: {
    count: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
}

/**
 * Build an in-memory PrismaClient stand-in. The methods we care about
 * are typed loosely because the service only uses the subset listed
 * here — a real PrismaClient would have hundreds of fields.
 */
function makeClient(initial: UserRow[] = []): FixtureClient {
  const rows: UserRow[] = [...initial];
  const client: FixtureClient = {
    user: {
      count: vi.fn(async ({ where }: { where?: { role?: string } }) => {
        if (where?.role) {
          return rows.filter((r) => r.role === where.role).length;
        }
        return rows.length;
      }),
      create: vi.fn(
        async ({
          data,
          select: _select,
        }: {
          data: Omit<UserRow, 'id'>;
          select?: Record<string, true>;
        }) => {
          const row: UserRow = { id: `u_${rows.length + 1}`, ...data };
          rows.push(row);
          return {
            id: row.id,
            username: row.username,
            role: row.role,
          };
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { username: string } }) => {
        return rows.find((r) => r.username === where.username) ?? null;
      }),
    },
    $transaction: vi.fn(async (cb: (tx: FixtureClient) => Promise<unknown>) => {
      return cb(client);
    }),
  };
  return client;
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  clearSession();
});

afterEach(() => {
  clearSession();
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* createInitialOwner (Req 2)                                          */
/* ------------------------------------------------------------------ */

describe('AuthService.createInitialOwner', () => {
  it('rejects empty username with VALIDATION', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({ username: '', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.count).not.toHaveBeenCalled();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only username with VALIDATION (Req 2.3)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({ username: '   ', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.count).not.toHaveBeenCalled();
  });

  it('rejects username < 3 chars after trim (Req 2.4)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({ username: 'ab', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects username > 32 chars after trim (Req 2.4)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({
        username: 'a'.repeat(33),
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects password < 8 chars (Req 2.5)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({ username: 'owner', password: '1234567' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects password > 128 chars (Req 2.5)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({
        username: 'owner',
        password: 'p'.repeat(129),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects with PERMISSION when an Owner already exists (Req 2.1)', async () => {
    const db = makeClient([
      {
        id: 'u_existing',
        username: 'first-owner',
        password_hash: 'argon2hash',
        role: Role.OWNER,
        active: true,
      },
    ]);
    const svc = new AuthService(db as never);
    await expect(
      svc.createInitialOwner({ username: 'second', password: 'password123' }),
    ).rejects.toBeInstanceOf(PermissionError);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('persists an Owner with a hashed (not plaintext) password (Req 2.2, 3.7)', async () => {
    const hashSpy = vi
      .spyOn(passwordModule, 'hashPassword')
      .mockResolvedValue('$argon2id$v=19$fixture');

    const db = makeClient();
    const svc = new AuthService(db as never);
    const result = await svc.createInitialOwner({
      username: '  owner  ',
      password: 'password123',
    });

    expect(hashSpy).toHaveBeenCalledWith('password123');
    expect(db.user.create).toHaveBeenCalledTimes(1);
    const call = db.user.create.mock.calls[0]?.[0] as {
      data: Omit<UserRow, 'id'>;
    };
    expect(call.data.password_hash).toBe('$argon2id$v=19$fixture');
    expect(call.data.password_hash).not.toBe('password123');
    expect(call.data.role).toBe(Role.OWNER);
    expect(call.data.active).toBe(true);
    expect(call.data.username).toBe('owner'); // trimmed (Req 2.2)
    expect(result.user.username).toBe('owner');
    expect(result.user.role).toBe(Role.OWNER);
  });

  it('does NOT auto-establish a session — login is required (Req 2.7)', async () => {
    vi.spyOn(passwordModule, 'hashPassword').mockResolvedValue('h');
    const db = makeClient();
    const svc = new AuthService(db as never);
    await svc.createInitialOwner({
      username: 'owner',
      password: 'password123',
    });
    expect(readSession()).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* login (Req 3)                                                       */
/* ------------------------------------------------------------------ */

describe('AuthService.login', () => {
  it('short-circuits on empty username without a DB lookup (Req 3.2)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: '', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it('short-circuits on whitespace-only username without a DB lookup', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: '   ', password: 'password123' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it('short-circuits on empty password without a DB lookup or hash compare (Req 3.2)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'owner',
        password_hash: 'h',
        role: Role.OWNER,
        active: true,
      },
    ]);
    const verifySpy = vi.spyOn(passwordModule, 'verifyPassword');
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: 'owner', password: '' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(verifySpy).not.toHaveBeenCalled();
  });

  it('rejects unknown username with the generic credentials error (Req 3.3)', async () => {
    const db = makeClient();
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: 'ghost', password: 'password123' }),
    ).rejects.toThrow('Invalid username or password');
  });

  it('rejects bad password with the same generic error (Req 3.4)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'owner',
        password_hash: '$argon2id$h',
        role: Role.OWNER,
        active: true,
      },
    ]);
    vi.spyOn(passwordModule, 'verifyPassword').mockResolvedValue(false);
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: 'owner', password: 'wrong-pass' }),
    ).rejects.toThrow('Invalid username or password');
  });

  it('rejects inactive accounts with the dedicated message (Req 3.5)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'staff',
        password_hash: '$argon2id$h',
        role: Role.STAFF,
        active: false,
      },
    ]);
    vi.spyOn(passwordModule, 'verifyPassword').mockResolvedValue(true);
    const svc = new AuthService(db as never);
    await expect(
      svc.login({ username: 'staff', password: 'password123' }),
    ).rejects.toThrow('Account is deactivated');
    expect(readSession()).toBeNull();
  });

  it('trims username before DB lookup but leaves password untouched (Req 3.1)', async () => {
    const db = makeClient([
      {
        id: 'u_1',
        username: 'owner',
        password_hash: '$argon2id$h',
        role: Role.OWNER,
        active: true,
      },
    ]);
    const verifySpy = vi
      .spyOn(passwordModule, 'verifyPassword')
      .mockResolvedValue(true);
    const svc = new AuthService(db as never);
    await svc.login({ username: '  owner\t', password: '  pass with spaces  ' });
    expect(db.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { username: 'owner' } }),
    );
    // Password forwarded verbatim — including whitespace.
    expect(verifySpy).toHaveBeenCalledWith(
      '$argon2id$h',
      '  pass with spaces  ',
    );
  });

  it('on success, sets the in-memory session and returns it (Req 3.6)', async () => {
    const db = makeClient([
      {
        id: 'u_42',
        username: 'owner',
        password_hash: '$argon2id$h',
        role: Role.OWNER,
        active: true,
      },
    ]);
    vi.spyOn(passwordModule, 'verifyPassword').mockResolvedValue(true);
    const svc = new AuthService(db as never);
    const { session } = await svc.login({
      username: 'owner',
      password: 'password123',
    });
    expect(session).toEqual({
      userId: 'u_42',
      username: 'owner',
      role: Role.OWNER,
    });
    expect(readSession()).toEqual(session);
  });
});

/* ------------------------------------------------------------------ */
/* logout / getSession                                                 */
/* ------------------------------------------------------------------ */

describe('AuthService.logout / getSession', () => {
  it('logout clears the in-memory session (Req 3.8)', async () => {
    setSession({ userId: 'u_1', username: 'owner', role: Role.OWNER });
    expect(readSession()).not.toBeNull();
    const svc = new AuthService(makeClient() as never);
    await svc.logout({});
    expect(readSession()).toBeNull();
  });

  it('logout is idempotent when no session is active', async () => {
    expect(readSession()).toBeNull();
    const svc = new AuthService(makeClient() as never);
    await expect(svc.logout({})).resolves.toEqual({});
    expect(readSession()).toBeNull();
  });

  it('getSession returns the active session', async () => {
    const session = {
      userId: 'u_1',
      username: 'owner',
      role: Role.OWNER,
    };
    setSession(session);
    const svc = new AuthService(makeClient() as never);
    const result = await svc.getSession({});
    expect(result.session).toEqual(session);
  });

  it('getSession returns null when no session is active', async () => {
    const svc = new AuthService(makeClient() as never);
    const result = await svc.getSession({});
    expect(result.session).toBeNull();
  });
});
