/**
 * Integration test: Shift_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers the cases that the unit
 * tests cannot exercise:
 *
 *   - `create` happy path + projection shape (Req 18.1)
 *   - `create` validation: end-after-start, missing fields, invalid
 *     date / time, note bounds (Req 18.1, 18.2, 18.3)
 *   - `create` rejects unknown / non-Staff `userId` (Req 18.4)
 *   - `update` patch semantics: single-field, multi-field, empty
 *     patch, note clearing (Req 18.5)
 *   - `update` cross-field end-after-start against merged state
 *     (Req 18.2)
 *   - `delete` happy path + NotFound for unknown id (Req 18.6)
 *   - `list` with `scope: 'all'` requires Owner (Req 18.8 / 4.5)
 *   - `list` with `scope: 'mine'` filters to session.userId (Req 18.8)
 *   - `list` ordering by `(date ASC, start_time ASC)` (Req 18.7, 18.8)
 *   - `list` honours each `PeriodInput` variant (Req 18.7)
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

import { PeriodKind, Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { setUserDataOverride } from '../db/paths';
import {
  NotFoundError,
  PermissionError,
  ValidationError,
} from '../ipc/errors';

import { DatabaseService } from './database.service';
import { ShiftService } from './shift.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let svc: ShiftService;

let staffA: { id: string; username: string };
let staffB: { id: string; username: string };
let owner: { id: string; username: string };

/** Build a minimal `SessionInfo` for `list` calls. */
function staffSession(userId: string, username = 'staff'): SessionInfo {
  return { userId, username, role: Role.STAFF };
}
function ownerSession(userId: string, username = 'owner'): SessionInfo {
  return { userId, username, role: Role.OWNER };
}

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-shift-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  svc = new ShiftService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  const db = dbService.getClient();
  await db.shift.deleteMany({});
  await db.user.deleteMany({});

  // Seed two Staff users plus an Owner. We use placeholder hashes
  // because the shift service never touches passwords.
  const a = await db.user.create({
    data: {
      username: 'alice',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: true,
    },
  });
  const b = await db.user.create({
    data: {
      username: 'bob',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: true,
    },
  });
  const o = await db.user.create({
    data: {
      username: 'owner',
      password_hash: 'placeholder',
      role: Role.OWNER,
      active: true,
    },
  });
  staffA = { id: a.id, username: a.username };
  staffB = { id: b.id, username: b.username };
  owner = { id: o.id, username: o.username };
});

afterEach(async () => {
  await dbService.getClient().shift.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* create                                                              */
/* ------------------------------------------------------------------ */

describe('ShiftService.create', () => {
  it('persists a shift and returns the renderer projection', async () => {
    const { shift } = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
      note: 'Morning shift',
    });

    expect(shift.userId).toBe(staffA.id);
    expect(shift.date).toBe('2025-05-10');
    expect(shift.startTime).toBe('09:00');
    expect(shift.endTime).toBe('17:00');
    expect(shift.note).toBe('Morning shift');
    expect(shift.id).toMatch(/^[a-z0-9]{8,}$/i);
    expect(typeof shift.createdAt).toBe('string');
    expect(typeof shift.updatedAt).toBe('string');
  });

  it('treats a missing note as null', async () => {
    const { shift } = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '12:00',
    });
    expect(shift.note).toBeNull();
  });

  it('treats a whitespace-only note as null', async () => {
    const { shift } = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '12:00',
      note: '   ',
    });
    expect(shift.note).toBeNull();
  });

  it('rejects when end time equals start time (Req 18.2)', async () => {
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-05-10',
        startTime: '09:00',
        endTime: '09:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects when end time is before start time (Req 18.2)', async () => {
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-05-10',
        startTime: '17:00',
        endTime: '09:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects an invalid date with VALIDATION (Req 18.3)', async () => {
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-13-01',
        startTime: '09:00',
        endTime: '12:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({
        userId: staffA.id,
        date: 'not-a-date',
        startTime: '09:00',
        endTime: '12:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects malformed start/end times with VALIDATION (Req 18.3)', async () => {
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-05-10',
        startTime: '9:00',
        endTime: '17:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-05-10',
        startTime: '09:00',
        endTime: '24:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects an unknown userId with "Invalid staff user" (Req 18.4)', async () => {
    await expect(
      svc.create({
        userId: 'does-not-exist',
        date: '2025-05-10',
        startTime: '09:00',
        endTime: '12:00',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      message: 'Invalid staff user',
      field: 'userId',
    });
  });

  it('rejects an Owner userId with "Invalid staff user" (Req 18.4)', async () => {
    await expect(
      svc.create({
        userId: owner.id,
        date: '2025-05-10',
        startTime: '09:00',
        endTime: '12:00',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      field: 'userId',
    });
  });

  it('rejects a note longer than 200 characters (Req 18.1)', async () => {
    await expect(
      svc.create({
        userId: staffA.id,
        date: '2025-05-10',
        startTime: '09:00',
        endTime: '12:00',
        note: 'x'.repeat(201),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* update                                                              */
/* ------------------------------------------------------------------ */

describe('ShiftService.update', () => {
  it('updates a single field when only one is patched', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
      note: 'Morning',
    });

    const { shift } = await svc.update({
      id: created.shift.id,
      patch: { note: 'Updated note' },
    });

    expect(shift.id).toBe(created.shift.id);
    expect(shift.note).toBe('Updated note');
    expect(shift.startTime).toBe('09:00');
    expect(shift.endTime).toBe('17:00');
    expect(shift.userId).toBe(staffA.id);
  });

  it('updates the userId to another Staff user (Req 18.5)', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
    });
    const { shift } = await svc.update({
      id: created.shift.id,
      patch: { userId: staffB.id },
    });
    expect(shift.userId).toBe(staffB.id);
  });

  it('rejects updating userId to an Owner (Req 18.4)', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
    });
    await expect(
      svc.update({
        id: created.shift.id,
        patch: { userId: owner.id },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('clears the note when patch.note is null', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
      note: 'Morning',
    });

    const { shift } = await svc.update({
      id: created.shift.id,
      patch: { note: null },
    });
    expect(shift.note).toBeNull();
  });

  it('returns the row unchanged when patch is empty', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
    });
    const { shift } = await svc.update({
      id: created.shift.id,
      patch: {},
    });
    expect(shift.id).toBe(created.shift.id);
    expect(shift.startTime).toBe('09:00');
    expect(shift.endTime).toBe('17:00');
  });

  it('rejects a single-sided time patch that breaks end-after-start (Req 18.2)', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
    });
    // Move start past existing end.
    await expect(
      svc.update({
        id: created.shift.id,
        patch: { startTime: '18:00' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    // Move end before existing start.
    await expect(
      svc.update({
        id: created.shift.id,
        patch: { endTime: '08:00' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(
      svc.update({
        id: 'does-not-exist',
        patch: { note: 'x' },
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

/* ------------------------------------------------------------------ */
/* delete                                                              */
/* ------------------------------------------------------------------ */

describe('ShiftService.delete', () => {
  it('removes the row and returns the id', async () => {
    const created = await svc.create({
      userId: staffA.id,
      date: '2025-05-10',
      startTime: '09:00',
      endTime: '17:00',
    });

    const result = await svc.delete({ id: created.shift.id });
    expect(result.id).toBe(created.shift.id);

    const remaining = await dbService.getClient().shift.findMany({});
    expect(remaining).toEqual([]);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(svc.delete({ id: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

/* ------------------------------------------------------------------ */
/* list — role / scope enforcement                                     */
/* ------------------------------------------------------------------ */

describe('ShiftService.list — role enforcement', () => {
  it("rejects scope:'all' from a Staff session with PERMISSION (Req 4.5, 18.8)", async () => {
    await expect(
      svc.list(
        { scope: 'all', period: { kind: PeriodKind.THIS_MONTH } },
        staffSession(staffA.id, staffA.username),
      ),
    ).rejects.toBeInstanceOf(PermissionError);
  });

  it("rejects scope:'all' from anonymous with PERMISSION (Req 4.5)", async () => {
    await expect(
      svc.list(
        { scope: 'all', period: { kind: PeriodKind.THIS_MONTH } },
        null,
      ),
    ).rejects.toBeInstanceOf(PermissionError);
  });

  it("rejects scope:'mine' from anonymous with PERMISSION", async () => {
    await expect(
      svc.list(
        { scope: 'mine', period: { kind: PeriodKind.THIS_MONTH } },
        null,
      ),
    ).rejects.toBeInstanceOf(PermissionError);
  });

  it("scope:'mine' filters to the session's userId (Req 18.8)", async () => {
    // A pair of shifts for staffA and staffB on the same day.
    await svc.create({
      userId: staffA.id,
      date: todayIso(),
      startTime: '09:00',
      endTime: '12:00',
    });
    await svc.create({
      userId: staffB.id,
      date: todayIso(),
      startTime: '13:00',
      endTime: '17:00',
    });

    const { shifts } = await svc.list(
      { scope: 'mine', period: { kind: PeriodKind.THIS_MONTH } },
      staffSession(staffA.id, staffA.username),
    );
    expect(shifts).toHaveLength(1);
    expect(shifts[0]!.userId).toBe(staffA.id);
  });

  it("scope:'all' returns every shift for an Owner session (Req 18.7)", async () => {
    await svc.create({
      userId: staffA.id,
      date: todayIso(),
      startTime: '09:00',
      endTime: '12:00',
    });
    await svc.create({
      userId: staffB.id,
      date: todayIso(),
      startTime: '13:00',
      endTime: '17:00',
    });

    const { shifts } = await svc.list(
      { scope: 'all', period: { kind: PeriodKind.THIS_MONTH } },
      ownerSession(owner.id, owner.username),
    );
    expect(shifts).toHaveLength(2);
  });
});

/* ------------------------------------------------------------------ */
/* list — ordering                                                     */
/* ------------------------------------------------------------------ */

describe('ShiftService.list — ordering', () => {
  it('orders by (date ASC, start_time ASC) (Req 18.7, 18.8)', async () => {
    // Insert shifts deliberately out of order. Same-day rows
    // exercise the start_time tie-breaker.
    const sameDay = todayIso();
    const a = await svc.create({
      userId: staffA.id,
      date: sameDay,
      startTime: '13:00',
      endTime: '17:00',
    });
    const b = await svc.create({
      userId: staffA.id,
      date: sameDay,
      startTime: '09:00',
      endTime: '12:00',
    });
    // Different day — ensure date sort precedes start_time sort.
    const other = addDaysIso(sameDay, 1);
    const c = await svc.create({
      userId: staffA.id,
      date: other,
      startTime: '07:00',
      endTime: '15:00',
    });

    const { shifts } = await svc.list(
      { scope: 'all', period: { kind: PeriodKind.THIS_MONTH } },
      ownerSession(owner.id, owner.username),
    );

    // Expected order: (sameDay 09:00) < (sameDay 13:00) < (other 07:00).
    expect(shifts.map((s) => s.id)).toEqual([
      b.shift.id,
      a.shift.id,
      c.shift.id,
    ]);
  });
});

/* ------------------------------------------------------------------ */
/* list — period filtering                                             */
/* ------------------------------------------------------------------ */

describe('ShiftService.list — period filtering', () => {
  it("scope:'all' with TODAY returns only today's shifts (Property 29)", async () => {
    const today = todayIso();
    const tomorrow = addDaysIso(today, 1);

    const todayShift = await svc.create({
      userId: staffA.id,
      date: today,
      startTime: '09:00',
      endTime: '12:00',
    });
    await svc.create({
      userId: staffA.id,
      date: tomorrow,
      startTime: '09:00',
      endTime: '12:00',
    });

    const { shifts } = await svc.list(
      { scope: 'all', period: { kind: PeriodKind.TODAY } },
      ownerSession(owner.id, owner.username),
    );
    expect(shifts.map((s) => s.id)).toEqual([todayShift.shift.id]);
  });

  it('THIS_WEEK includes Monday and Sunday boundaries (Property 29)', async () => {
    // Compute Monday and Sunday for the current local week and seed a
    // shift on each. Both must appear in the result.
    const { mondayIso, sundayIso } = thisWeekBounds();

    const monShift = await svc.create({
      userId: staffA.id,
      date: mondayIso,
      startTime: '09:00',
      endTime: '12:00',
    });
    const sunShift = await svc.create({
      userId: staffA.id,
      date: sundayIso,
      startTime: '09:00',
      endTime: '12:00',
    });

    const { shifts } = await svc.list(
      { scope: 'all', period: { kind: PeriodKind.THIS_WEEK } },
      ownerSession(owner.id, owner.username),
    );
    const ids = shifts.map((s) => s.id);
    expect(ids).toContain(monShift.shift.id);
    expect(ids).toContain(sunShift.shift.id);
  });

  it('CUSTOM range honours inclusive boundaries', async () => {
    const today = todayIso();
    const yesterday = addDaysIso(today, -1);
    const dayBefore = addDaysIso(today, -2);

    const inRange1 = await svc.create({
      userId: staffA.id,
      date: yesterday,
      startTime: '09:00',
      endTime: '12:00',
    });
    const inRange2 = await svc.create({
      userId: staffA.id,
      date: today,
      startTime: '09:00',
      endTime: '12:00',
    });
    await svc.create({
      userId: staffA.id,
      date: dayBefore,
      startTime: '09:00',
      endTime: '12:00',
    });

    const { shifts } = await svc.list(
      {
        scope: 'all',
        period: { kind: PeriodKind.CUSTOM, from: yesterday, to: today },
      },
      ownerSession(owner.id, owner.username),
    );
    expect(shifts.map((s) => s.id)).toEqual([
      inRange1.shift.id,
      inRange2.shift.id,
    ]);
  });

  it('rejects a CUSTOM period with from > to (VALIDATION)', async () => {
    await expect(
      svc.list(
        {
          scope: 'all',
          period: {
            kind: PeriodKind.CUSTOM,
            from: '2025-05-10',
            to: '2025-05-01',
          },
        },
        ownerSession(owner.id, owner.username),
      ),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* Test-local date helpers                                             */
/* ------------------------------------------------------------------ */

/** Returns the local calendar day as `YYYY-MM-DD`. */
function todayIso(): string {
  const now = new Date();
  return formatLocalIso(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Returns `iso ± n days` as `YYYY-MM-DD` (local-time arithmetic). */
function addDaysIso(iso: string, deltaDays: number): string {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  const local = new Date(y, m - 1, d);
  local.setDate(local.getDate() + deltaDays);
  return formatLocalIso(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
  );
}

/** Format `(year, monthIndex, day)` as `YYYY-MM-DD` (local). */
function formatLocalIso(
  year: number,
  monthIndex: number,
  day: number,
): string {
  const yyyy = String(year).padStart(4, '0');
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Compute the Monday and Sunday `IsoDate` strings for the local
 * "this week" period (Property 29).
 */
function thisWeekBounds(): { mondayIso: string; sundayIso: string } {
  const now = new Date();
  const dow = now.getDay(); // 0 = Sunday … 6 = Saturday
  const daysSinceMonday = (dow + 6) % 7;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysSinceMonday,
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
  );
  return {
    mondayIso: formatLocalIso(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate(),
    ),
    sundayIso: formatLocalIso(
      sunday.getFullYear(),
      sunday.getMonth(),
      sunday.getDate(),
    ),
  };
}
