/**
 * Integration test: Event_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers:
 *
 *   - `create` happy path + projection shape (Req 19.1)
 *   - `create` validation (title bounds, IsoDate format, description
 *     bounds) (Req 19.2, 19.3)
 *   - `update` patch semantics (single-field, multi-field, empty
 *     patch, description clearing) (Req 19.5)
 *   - `update` rejects calendar-invalid dates (Req 19.3)
 *   - `delete` happy path + NotFound for unknown id
 *   - `list` ordering by `(date ASC, created_at ASC)` (Req 19.5)
 *   - `list` returns an empty list when no events exist (Req 27.5)
 *
 * Validation totality (Req 29.3 / 29.4) is exercised here too — the
 * service is invoked directly, bypassing the router/Zod path, so any
 * validation failure here is the service's own check.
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

import { NotFoundError, ValidationError } from '../ipc/errors';
import { setUserDataOverride } from '../db/paths';

import { DatabaseService } from './database.service';
import { EventService } from './event.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let svc: EventService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-event-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  svc = new EventService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await dbService.getClient().cafeEvent.deleteMany({});
});

afterEach(async () => {
  // Defensive cleanup if a test leaves rows behind on failure.
  await dbService.getClient().cafeEvent.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* create                                                              */
/* ------------------------------------------------------------------ */

describe('EventService.create', () => {
  it('persists an event and returns the renderer projection', async () => {
    const { event } = await svc.create({
      title: 'Live music night',
      date: '2025-05-10',
      description: 'Acoustic guitar from 8pm',
    });

    expect(event.title).toBe('Live music night');
    expect(event.date).toBe('2025-05-10');
    expect(event.description).toBe('Acoustic guitar from 8pm');
    expect(event.id).toMatch(/^[a-z0-9]{8,}$/i);
    // Date columns survive the IPC bridge as ISO-8601 strings.
    expect(typeof event.createdAt).toBe('string');
    expect(typeof event.updatedAt).toBe('string');
    expect(Number.isNaN(new Date(event.createdAt).getTime())).toBe(false);
  });

  it('trims the title and stores the trimmed value', async () => {
    const { event } = await svc.create({
      title: '  Latte art workshop  ',
      date: '2025-06-01',
    });
    expect(event.title).toBe('Latte art workshop');
  });

  it('treats a missing description as null', async () => {
    const { event } = await svc.create({
      title: 'Trivia night',
      date: '2025-07-04',
    });
    expect(event.description).toBeNull();
  });

  it('treats an explicit null description as null', async () => {
    const { event } = await svc.create({
      title: 'Open mic',
      date: '2025-08-15',
      description: null,
    });
    expect(event.description).toBeNull();
  });

  it('treats a whitespace-only description as null', async () => {
    const { event } = await svc.create({
      title: 'Tasting',
      date: '2025-09-01',
      description: '   ',
    });
    expect(event.description).toBeNull();
  });

  it('rejects an empty / whitespace-only title with VALIDATION', async () => {
    await expect(
      svc.create({ title: '', date: '2025-05-10' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({ title: '   ', date: '2025-05-10' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a title longer than 100 characters after trim', async () => {
    await expect(
      svc.create({ title: 'x'.repeat(101), date: '2025-05-10' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a malformed date with VALIDATION', async () => {
    await expect(
      svc.create({ title: 'a', date: 'not-a-date' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({ title: 'a', date: '2025-5-1' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({ title: 'a', date: '' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a calendar-invalid date such as 2025-02-30', async () => {
    await expect(
      svc.create({ title: 'a', date: '2025-02-30' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({ title: 'a', date: '2025-13-01' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a description longer than 500 characters with VALIDATION', async () => {
    await expect(
      svc.create({
        title: 'a',
        date: '2025-05-10',
        description: 'x'.repeat(501),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* update                                                              */
/* ------------------------------------------------------------------ */

describe('EventService.update', () => {
  it('updates a single field when only one is patched', async () => {
    const created = await svc.create({
      title: 'Trivia night',
      date: '2025-05-10',
      description: 'Round 1',
    });

    const { event } = await svc.update({
      id: created.event.id,
      patch: { title: 'Trivia evening' },
    });

    expect(event.id).toBe(created.event.id);
    expect(event.title).toBe('Trivia evening');
    expect(event.date).toBe('2025-05-10');
    expect(event.description).toBe('Round 1');
  });

  it('updates multiple fields atomically', async () => {
    const created = await svc.create({
      title: 'Live music',
      date: '2025-05-10',
    });

    const { event } = await svc.update({
      id: created.event.id,
      patch: {
        title: 'Live jazz',
        date: '2025-06-15',
        description: 'Rooftop set',
      },
    });

    expect(event.title).toBe('Live jazz');
    expect(event.date).toBe('2025-06-15');
    expect(event.description).toBe('Rooftop set');
  });

  it('clears the description when patch.description is null', async () => {
    const created = await svc.create({
      title: 'Open mic',
      date: '2025-08-15',
      description: 'Bring your guitar',
    });

    const { event } = await svc.update({
      id: created.event.id,
      patch: { description: null },
    });

    expect(event.description).toBeNull();
  });

  it('returns the row unchanged when patch is empty', async () => {
    const created = await svc.create({
      title: 'Trivia',
      date: '2025-05-10',
      description: 'Round 1',
    });

    const { event } = await svc.update({
      id: created.event.id,
      patch: {},
    });

    expect(event.title).toBe('Trivia');
    expect(event.date).toBe('2025-05-10');
    expect(event.description).toBe('Round 1');
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(
      svc.update({ id: 'does-not-exist', patch: { title: 'x' } }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects an empty new title with VALIDATION', async () => {
    const created = await svc.create({
      title: 'Live music',
      date: '2025-05-10',
    });
    await expect(
      svc.update({ id: created.event.id, patch: { title: '   ' } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a calendar-invalid date in patch with VALIDATION', async () => {
    const created = await svc.create({
      title: 'Live music',
      date: '2025-05-10',
    });
    await expect(
      svc.update({ id: created.event.id, patch: { date: '2025-02-30' } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* delete                                                              */
/* ------------------------------------------------------------------ */

describe('EventService.delete', () => {
  it('removes the row and returns the id', async () => {
    const created = await svc.create({
      title: 'Trivia',
      date: '2025-05-10',
    });

    const result = await svc.delete({ id: created.event.id });
    expect(result.id).toBe(created.event.id);

    const { events } = await svc.list({});
    expect(events).toEqual([]);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(svc.delete({ id: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('rejects a missing id with VALIDATION', async () => {
    await expect(
      svc.delete({ id: '' as unknown as string }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                */
/* ------------------------------------------------------------------ */

describe('EventService.list', () => {
  it('returns an empty list when no events exist', async () => {
    const { events } = await svc.list({});
    expect(events).toEqual([]);
  });

  it('orders by (date ASC, created_at ASC)', async () => {
    // Create events out of date order; created_at is set to "now"
    // monotonically by Prisma so the tie-breaker is deterministic.
    const a = await svc.create({ title: 'A', date: '2025-06-01' });
    // Small delay to ensure a strict created_at ordering on filesystems
    // with millisecond timestamp precision.
    await new Promise((r) => setTimeout(r, 5));
    const b = await svc.create({ title: 'B', date: '2025-05-01' });
    await new Promise((r) => setTimeout(r, 5));
    const c = await svc.create({ title: 'C', date: '2025-05-01' });
    await new Promise((r) => setTimeout(r, 5));
    const d = await svc.create({ title: 'D', date: '2025-07-01' });

    const { events } = await svc.list({});

    // Expected order:
    //   2025-05-01 (B, created first among ties)
    //   2025-05-01 (C)
    //   2025-06-01 (A)
    //   2025-07-01 (D)
    expect(events.map((e) => e.id)).toEqual([
      b.event.id,
      c.event.id,
      a.event.id,
      d.event.id,
    ]);
  });
});
