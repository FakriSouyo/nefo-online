/**
 * Integration test: Auth_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite under
 * a temp directory and the live argon2 hashing module. Covers the
 * full Req 2 / Req 3 surface that the unit tests stub out:
 *
 *   - createInitialOwner happy path persists a row whose hash is NOT
 *     plaintext and whose `role`/`active` flags are correct
 *   - second createInitialOwner call against a populated DB rejects
 *     with PERMISSION (Req 2.1)
 *   - login round-trip with a real argon2 verify on the persisted row
 *   - login is whitespace-trim invariant on the username (Req 3.1)
 *   - login rejects inactive accounts after password verification
 *     succeeds (Req 3.5)
 *   - logout clears the in-memory session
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
import { PermissionError, ValidationError } from '../ipc/errors';
import { clearSession, getSession } from '../security/session';

import { AuthService } from './auth.service';
import { DatabaseService } from './database.service';

let tempDir: string;
let dbService: DatabaseService;
let svc: AuthService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-auth-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  svc = new AuthService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  // Wipe users between tests so each scenario starts with a clean slate.
  // Order matters: foreign keys in prisma/schema.prisma point to users,
  // but those tables aren't touched by the auth suite.
  await dbService.getClient().user.deleteMany({});
  clearSession();
});

afterEach(() => {
  clearSession();
});

/* ------------------------------------------------------------------ */
/* createInitialOwner                                                  */
/* ------------------------------------------------------------------ */

describe('AuthService.createInitialOwner (integration)', () => {
  it('persists an Owner row with a non-plaintext hash (Req 2.2, 3.7)', async () => {
    const result = await svc.createInitialOwner({
      username: '  primary  ',
      password: 'super-secret-password',
    });

    expect(result.user.role).toBe(Role.OWNER);
    expect(result.user.username).toBe('primary');

    const row = await dbService.getClient().user.findUnique({
      where: { username: 'primary' },
    });
    expect(row).not.toBeNull();
    expect(row!.role).toBe(Role.OWNER);
    expect(row!.active).toBe(true);
    expect(row!.password_hash).not.toBe('super-secret-password');
    expect(row!.password_hash.startsWith('$argon2id$')).toBe(true);
  });

  it('rejects a second call with PERMISSION (Req 2.1)', async () => {
    await svc.createInitialOwner({
      username: 'primary',
      password: 'super-secret-password',
    });

    await expect(
      svc.createInitialOwner({
        username: 'usurper',
        password: 'another-password',
      }),
    ).rejects.toBeInstanceOf(PermissionError);

    const count = await dbService
      .getClient()
      .user.count({ where: { role: Role.OWNER } });
    expect(count).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* login                                                               */
/* ------------------------------------------------------------------ */

describe('AuthService.login (integration)', () => {
  it('round-trips a real argon2 verify on the persisted row', async () => {
    await svc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });

    const { session } = await svc.login({
      username: 'owner',
      password: 'super-secret-password',
    });
    expect(session.role).toBe(Role.OWNER);
    expect(session.username).toBe('owner');
    expect(getSession()).toEqual(session);
  });

  it('is whitespace-trim invariant on the username (Req 3.1)', async () => {
    await svc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });

    const padded = await svc.login({
      username: '\t  owner \n',
      password: 'super-secret-password',
    });
    expect(padded.session.username).toBe('owner');
  });

  it('rejects bad password with the generic credentials error (Req 3.4)', async () => {
    await svc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });

    await expect(
      svc.login({ username: 'owner', password: 'wrong-password' }),
    ).rejects.toThrow('Invalid username or password');
    expect(getSession()).toBeNull();
  });

  it('rejects inactive accounts even after password verification (Req 3.5)', async () => {
    await svc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });

    // Manually create an inactive STAFF row to exercise the inactive
    // branch — Staff_Management_Service handles deactivation in
    // task 2.9, but the auth path can be exercised here directly.
    await dbService.getClient().user.create({
      data: {
        username: 'former-staff',
        password_hash: (
          await dbService.getClient().user.findUniqueOrThrow({
            where: { username: 'owner' },
          })
        ).password_hash,
        role: Role.STAFF,
        active: false,
      },
    });

    await expect(
      svc.login({ username: 'former-staff', password: 'super-secret-password' }),
    ).rejects.toThrow('Account is deactivated');
    expect(getSession()).toBeNull();
  });

  it('rejects empty credentials without a DB lookup (Req 3.2)', async () => {
    await expect(
      svc.login({ username: '', password: '' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* logout / getSession                                                 */
/* ------------------------------------------------------------------ */

describe('AuthService.logout / getSession (integration)', () => {
  it('logout clears the in-memory session', async () => {
    await svc.createInitialOwner({
      username: 'owner',
      password: 'super-secret-password',
    });
    await svc.login({
      username: 'owner',
      password: 'super-secret-password',
    });
    expect(getSession()).not.toBeNull();

    await svc.logout({});
    expect(getSession()).toBeNull();

    const peek = await svc.getSession({});
    expect(peek.session).toBeNull();
  });
});
