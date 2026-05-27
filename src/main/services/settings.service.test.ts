/**
 * Unit tests for `Settings_Service` printer-related fields
 * (Req 21.2, 21.3, 21.4, 21.5, 21.6, 21.7), the role-based
 * read filter (Req 4.7, 4.8), and the QRIS image upload via
 * `setQrisImage` (Req 23.4, 23.5, 23.6).
 *
 * Drives the service against a fixture PrismaClient so every test
 * runs in milliseconds. Image-upload integration with `pathGuard`
 * is exercised here against a temp `userData` directory; the deeper
 * symlinked-traversal smoke test lives in the property test for
 * Req 23.6 (task 9.2).
 *
 * Focus areas:
 *   - persists `default_printer_name`, `receipt_paper_size`,
 *     `auto_print_after_payment`, `receipt_copy_count`
 *   - rejects out-of-range / wrong-type printer settings without
 *     mutating any row (Req 29.4)
 *   - get() returns full settings for Owner sessions and only the
 *     allow-listed keys for Staff sessions (Req 4.8)
 *   - get() rejects when there is no active session
 *   - setQrisImage() writes JPEG/PNG ≤ 2 MB inside `userData` and
 *     returns the relative path; rejects oversize / non-image bytes
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ReceiptPaperSize, Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { setUserDataOverride } from '../db/paths';
import { PermissionError, ValidationError } from '../ipc/errors';

import {
  COPY_COUNT_MESSAGE,
  QRIS_IMAGE_MESSAGE,
  SettingsService,
} from './settings.service';

/* ------------------------------------------------------------------ */
/* Fixture                                                             */
/* ------------------------------------------------------------------ */

interface SettingsRowFixture {
  id: number;
  cafe_name: string;
  cafe_address: string;
  cafe_phone: string;
  qris_image_path: string | null;
  default_printer_name: string | null;
  receipt_paper_size: string;
  auto_print_after_payment: boolean;
  receipt_copy_count: number;
  enable_interaction_sounds: boolean;
  updated_at: Date;
}

function defaultRow(): SettingsRowFixture {
  return {
    id: 1,
    cafe_name: 'NEFO Cafe',
    cafe_address: '',
    cafe_phone: '',
    qris_image_path: null,
    default_printer_name: null,
    receipt_paper_size: '80mm',
    auto_print_after_payment: true,
    receipt_copy_count: 1,
    enable_interaction_sounds: true,
    updated_at: new Date('2024-01-01T00:00:00.000Z'),
  };
}

interface FixtureClient {
  appSettings: {
    findUnique: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  };
}

function makeClient(initial: SettingsRowFixture | null = defaultRow()): FixtureClient {
  let row: SettingsRowFixture | null = initial ? { ...initial } : null;
  return {
    appSettings: {
      findUnique: vi.fn(async () => (row ? { ...row } : null)),
      upsert: vi.fn(
        async ({
          create,
          update,
        }: {
          where: { id: number };
          create: Partial<SettingsRowFixture> & { id: number };
          update: Partial<SettingsRowFixture>;
        }) => {
          if (row === null) {
            row = { ...defaultRow(), ...create };
          } else {
            row = { ...row, ...update, updated_at: new Date() };
          }
          return { ...row };
        },
      ),
    },
  };
}

const ownerSession: SessionInfo = {
  userId: 'u_owner',
  username: 'owner',
  role: Role.OWNER,
};
const staffSession: SessionInfo = {
  userId: 'u_staff',
  username: 'staff',
  role: Role.STAFF,
};

/* ------------------------------------------------------------------ */
/* update — printer-related fields                                     */
/* ------------------------------------------------------------------ */

describe('SettingsService.update — printer-related fields', () => {
  it('persists default_printer_name (Req 21.2)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { defaultPrinterName: 'EPSON-TM-T82' },
    });
    expect(result.settings.defaultPrinterName).toBe('EPSON-TM-T82');
    expect(db.appSettings.upsert).toHaveBeenCalledTimes(1);
    const call = db.appSettings.upsert.mock.calls[0]?.[0] as {
      update: Record<string, unknown>;
    };
    expect(call.update).toMatchObject({ default_printer_name: 'EPSON-TM-T82' });
  });

  it('clears default_printer_name when set to null (Req 21.2)', async () => {
    const db = makeClient({
      ...defaultRow(),
      default_printer_name: 'EPSON-TM-T82',
    });
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { defaultPrinterName: null },
    });
    expect(result.settings.defaultPrinterName).toBeNull();
  });

  it('persists receipt_paper_size = 58mm (Req 21.3)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { receiptPaperSize: ReceiptPaperSize.MM_58 },
    });
    expect(result.settings.receiptPaperSize).toBe(ReceiptPaperSize.MM_58);
  });

  it('persists receipt_paper_size = 80mm (Req 21.3)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { receiptPaperSize: ReceiptPaperSize.MM_80 },
    });
    expect(result.settings.receiptPaperSize).toBe(ReceiptPaperSize.MM_80);
  });

  it('rejects an unknown receipt_paper_size without mutating the row (Req 21.4, 29.4)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    await expect(
      svc.update({ patch: { receiptPaperSize: 'A4' as never } }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.appSettings.upsert).not.toHaveBeenCalled();
  });

  it('persists auto_print_after_payment toggle (Req 21.5)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { autoPrintAfterPayment: false },
    });
    expect(result.settings.autoPrintAfterPayment).toBe(false);
  });

  it('persists receipt_copy_count in [1, 5] (Req 21.6)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const result = await svc.update({
      patch: { receiptCopyCount: 3 },
    });
    expect(result.settings.receiptCopyCount).toBe(3);
  });

  it('rejects receipt_copy_count = 0 (Req 21.7)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    await expect(
      svc.update({ patch: { receiptCopyCount: 0 } }),
    ).rejects.toMatchObject({ message: COPY_COUNT_MESSAGE });
    expect(db.appSettings.upsert).not.toHaveBeenCalled();
  });

  it('rejects receipt_copy_count = 6 (Req 21.7)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    await expect(
      svc.update({ patch: { receiptCopyCount: 6 } }),
    ).rejects.toMatchObject({ message: COPY_COUNT_MESSAGE });
    expect(db.appSettings.upsert).not.toHaveBeenCalled();
  });

  it('rejects non-integer receipt_copy_count (Req 21.7)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    await expect(
      svc.update({ patch: { receiptCopyCount: 2.5 } }),
    ).rejects.toMatchObject({ message: COPY_COUNT_MESSAGE });
    expect(db.appSettings.upsert).not.toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ */
/* get — role-based read filter                                        */
/* ------------------------------------------------------------------ */

describe('SettingsService.get — role-based read filter', () => {
  it('returns full settings for Owner sessions', async () => {
    const db = makeClient({
      ...defaultRow(),
      default_printer_name: 'EPSON-TM-T82',
      receipt_paper_size: '58mm',
      auto_print_after_payment: false,
      receipt_copy_count: 4,
    });
    const svc = new SettingsService(db as never);
    const result = await svc.get({}, ownerSession);
    expect(result.settings.defaultPrinterName).toBe('EPSON-TM-T82');
    expect(result.settings.receiptPaperSize).toBe(ReceiptPaperSize.MM_58);
    expect(result.settings.autoPrintAfterPayment).toBe(false);
    expect(result.settings.receiptCopyCount).toBe(4);
  });

  it('omits printer-related keys for Staff sessions (Req 4.7, 4.8)', async () => {
    const db = makeClient({
      ...defaultRow(),
      default_printer_name: 'EPSON-TM-T82',
      receipt_paper_size: '58mm',
      auto_print_after_payment: false,
      receipt_copy_count: 4,
    });
    const svc = new SettingsService(db as never);
    const result = await svc.get({}, staffSession);
    expect(result.settings.defaultPrinterName).toBeUndefined();
    expect(result.settings.receiptPaperSize).toBeUndefined();
    expect(result.settings.autoPrintAfterPayment).toBeUndefined();
    expect(result.settings.receiptCopyCount).toBeUndefined();
    // Staff still sees the small allow-list (Req 4.8).
    expect(result.settings.enableInteractionSounds).toBe(true);
    expect(result.settings.cafeName).toBe('NEFO Cafe');
  });

  it('rejects calls with no active session', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    await expect(svc.get({}, null)).rejects.toBeInstanceOf(PermissionError);
  });
});

/* ------------------------------------------------------------------ */
/* setQrisImage — JPEG/PNG sniff, 2 MB cap, pathGuard write            */
/* ------------------------------------------------------------------ */

/** Minimal valid PNG (1x1 black pixel) — passes the magic-number sniff. */
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x00, 0x00, 0x00, 0x00, 0x3a, 0x7e, 0x9b,
  0x55, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

/** Minimal JPEG header — passes the magic-number sniff. */
const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);

describe('SettingsService.setQrisImage (Req 23.4, 23.5, 23.6)', () => {
  let tempDir: string;

  beforeAll(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-settings-qris-'));
    setUserDataOverride(tempDir);
  });

  afterAll(() => {
    setUserDataOverride(undefined);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('persists a PNG inside userData/images/qris and returns the relative path', () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);

    const relative = svc.setQrisImage(PNG_BYTES);

    expect(relative.startsWith('images/qris/')).toBe(true);
    expect(relative.endsWith('.png')).toBe(true);
    expect(relative).not.toContain('..');

    const absolute = path.join(tempDir, relative);
    expect(fs.existsSync(absolute)).toBe(true);
    expect(fs.readFileSync(absolute).length).toBe(PNG_BYTES.byteLength);
  });

  it('persists a JPEG and stores it with a `.jpg` extension', () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);

    const relative = svc.setQrisImage(JPEG_BYTES);

    expect(relative.endsWith('.jpg')).toBe(true);
    const absolute = path.join(tempDir, relative);
    expect(fs.existsSync(absolute)).toBe(true);
  });

  it('rejects bytes whose magic number is not JPEG or PNG (Req 23.5)', () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    const garbage = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]); // GIF89a
    expect(() => svc.setQrisImage(garbage)).toThrow(ValidationError);
    expect(() => svc.setQrisImage(garbage)).toThrowError(
      QRIS_IMAGE_MESSAGE,
    );
  });

  it('rejects bytes larger than 2 MB (Req 23.5)', () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);
    // Build a "PNG" larger than 2 MB. Magic number is correct so
    // only the size guard can fire.
    const oversize = new Uint8Array(2 * 1024 * 1024 + 1);
    oversize.set(PNG_BYTES, 0);
    expect(() => svc.setQrisImage(oversize)).toThrow(ValidationError);
    expect(() => svc.setQrisImage(oversize)).toThrowError(
      QRIS_IMAGE_MESSAGE,
    );
  });

  it('update() with qrisImageBytes persists qris_image_path', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);

    const result = await svc.update({
      patch: {},
      qrisImageBytes: PNG_BYTES,
    });

    expect(result.settings.qrisImagePath).toBeTruthy();
    expect(result.settings.qrisImagePath!.startsWith('images/qris/')).toBe(true);
    expect(db.appSettings.upsert).toHaveBeenCalledTimes(1);
  });

  it('update() rolls back the patch when qrisImageBytes is invalid (Req 23.5)', async () => {
    const db = makeClient();
    const svc = new SettingsService(db as never);

    await expect(
      svc.update({
        patch: { cafeName: 'New Cafe Name' },
        qrisImageBytes: new Uint8Array([0x00, 0x00, 0x00, 0x00]),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    // The upsert never ran — the cafe name change is preserved
    // alongside the QRIS rejection (Req 23.5 / 23.6).
    expect(db.appSettings.upsert).not.toHaveBeenCalled();
  });
});
