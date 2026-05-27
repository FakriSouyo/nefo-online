/**
 * Settings_Service — singleton app settings (Req 4.7, 4.8, 21.2-21.7,
 * 23, 31.1-31.3).
 *
 * One row in `app_settings` (id = 1) carries every persisted preference
 * for the running cafe: cafe identity (Req 23.1), the QRIS image path
 * (Req 23.4), printer preferences (Req 21.2-21.7), and the interaction
 * sound toggle (Req 24, Sound_Setting). The service exposes:
 *
 *   - `get(input, session)`  → role-filtered read (Req 4.7, 4.8)
 *   - `update(input)`        → Owner-only write of any field
 *                              (Req 4.7, 23.1, 23.7); when the patch
 *                              carries `qrisImageBytes`, delegates to
 *                              `setQrisImage`
 *   - `setQrisImage(bytes)`  → validates JPEG/PNG ≤ 2 MB, writes the
 *                              file inside `userData` via `pathGuard`
 *                              and returns the relative path persisted
 *                              in `qris_image_path` (Req 23.4-23.6,
 *                              design §Property 25)
 *
 * Owner-only enforcement happens at the IPC boundary (`ROLE_MATRIX` in
 * `guard.ts`) — the service does not re-check the role on `update`.
 * The `get` method takes a `SessionInfo | null` argument so it can
 * filter the response per Req 4.7 and 4.8 (Staff sessions only see the
 * `enable_interaction_sounds` and `cafe_name` keys).
 *
 * @see design.md §Service Catalogue (Settings_Service)
 * @see design.md §Property 25 — Path-Traversal Protection
 * @see Requirements 4.7, 4.8, 21.2-21.7, 23.1-23.7
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@prisma/client';

import { ReceiptPaperSize, RECEIPT_PAPER_SIZE_VALUES, Role } from '@shared/domain/enums';
import type { AppSettings, SessionInfo } from '@shared/domain/types';
import type { IpcRequest, IpcResponse, SettingsKey } from '@shared/ipc/contracts';

import { getUserDataDir } from '../db/paths';
import { IoError, PermissionError, ValidationError } from '../ipc/errors';
import {
  ensureInsideRoot,
  extensionForMimeType,
  sniffImageMimeType,
} from '../security/pathGuard';

/* ------------------------------------------------------------------ */
/* Validation messages                                                 */
/* ------------------------------------------------------------------ */

export const CAFE_NAME_MESSAGE = 'Cafe name must be 1 to 80 characters';
export const CAFE_ADDRESS_MESSAGE = 'Cafe address must be at most 200 characters';
export const CAFE_PHONE_MESSAGE = 'Cafe phone must be at most 32 characters';
export const COPY_COUNT_MESSAGE = 'Copy count must be an integer between 1 and 5';
export const QRIS_IMAGE_MESSAGE = 'Invalid QRIS image format or size';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Singleton row id — `app_settings` has exactly one row (Req 23). */
const SETTINGS_ID = 1;

/** Maximum QRIS image upload size (Req 23.4, 23.5). */
const QRIS_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Subdirectory under `userData` used for QRIS image uploads. */
const QRIS_IMAGE_DIR = path.join('images', 'qris');

const DEFAULT_SETTINGS: AppSettings = {
  cafeName: 'NEFO Cafe',
  cafeAddress: '',
  cafePhone: '',
  qrisImagePath: null,
  defaultPrinterName: null,
  receiptPaperSize: ReceiptPaperSize.MM_80,
  autoPrintAfterPayment: true,
  receiptCopyCount: 1,
  enableInteractionSounds: true,
  updatedAt: new Date(0).toISOString(),
};

/**
 * Settings keys readable by Staff sessions (Req 4.8). Owner sessions
 * see every key. The renderer's `useAppSound` hook reads
 * `enableInteractionSounds`, and reprint flows need `cafeName` for the
 * receipt header — hence both are on the allow-list (design §IPC
 * Channel Contracts footnote on `settings.get`).
 */
const STAFF_READABLE_KEYS = new Set<SettingsKey>([
  'cafeName',
  'enableInteractionSounds',
]);

/* ------------------------------------------------------------------ */
/* Row mapping                                                         */
/* ------------------------------------------------------------------ */

interface SettingsRow {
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

function mapSettings(row: SettingsRow | null): AppSettings {
  if (!row) return DEFAULT_SETTINGS;
  const paperSize = RECEIPT_PAPER_SIZE_VALUES.includes(
    row.receipt_paper_size as ReceiptPaperSize,
  )
    ? (row.receipt_paper_size as ReceiptPaperSize)
    : ReceiptPaperSize.MM_80;

  return {
    cafeName: row.cafe_name,
    cafeAddress: row.cafe_address,
    cafePhone: row.cafe_phone,
    qrisImagePath: row.qris_image_path,
    defaultPrinterName: row.default_printer_name,
    receiptPaperSize: paperSize,
    autoPrintAfterPayment: row.auto_print_after_payment,
    receiptCopyCount: row.receipt_copy_count,
    enableInteractionSounds: row.enable_interaction_sounds,
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * Filter the persisted `AppSettings` to the keys the active session
 * is allowed to read (Req 4.7, 4.8). Owner sessions get every key;
 * Staff sessions get only `STAFF_READABLE_KEYS`. An anonymous caller
 * (no session) is rejected with `PermissionError` — `settings.get`
 * always requires authentication even though it has the `ANY` role
 * tag at the IPC layer.
 */
function pickSettings(
  settings: AppSettings,
  keys: readonly SettingsKey[] | undefined,
  session: SessionInfo | null,
): Partial<AppSettings> {
  if (!session) throw new PermissionError();
  const allowed = session.role === Role.OWNER ? null : STAFF_READABLE_KEYS;
  const requested = keys ?? (Object.keys(settings) as SettingsKey[]);
  const out: Partial<AppSettings> = {};
  for (const key of requested) {
    if (allowed !== null && !allowed.has(key)) continue;
    out[key] = settings[key] as never;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Field validators                                                    */
/* ------------------------------------------------------------------ */

function validateCafeName(input: unknown): string {
  if (typeof input !== 'string') throw new ValidationError('cafeName', CAFE_NAME_MESSAGE);
  const trimmed = input.trim();
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ValidationError('cafeName', CAFE_NAME_MESSAGE);
  }
  return trimmed;
}

function validateCafeAddress(input: unknown): string {
  if (typeof input !== 'string') throw new ValidationError('cafeAddress', CAFE_ADDRESS_MESSAGE);
  const trimmed = input.trim();
  if (trimmed.length > 200) throw new ValidationError('cafeAddress', CAFE_ADDRESS_MESSAGE);
  return trimmed;
}

function validateCafePhone(input: unknown): string {
  if (typeof input !== 'string') throw new ValidationError('cafePhone', CAFE_PHONE_MESSAGE);
  const trimmed = input.trim();
  if (trimmed.length > 32) throw new ValidationError('cafePhone', CAFE_PHONE_MESSAGE);
  return trimmed;
}

function validateDefaultPrinterName(input: unknown): string | null {
  if (input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError('defaultPrinterName', 'Printer name must be text');
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > 200) {
    throw new ValidationError('defaultPrinterName', 'Printer name must be at most 200 characters');
  }
  return trimmed;
}

function validateReceiptPaperSize(input: unknown): ReceiptPaperSize {
  if (!RECEIPT_PAPER_SIZE_VALUES.includes(input as ReceiptPaperSize)) {
    throw new ValidationError('receiptPaperSize', 'Receipt paper size must be 58mm or 80mm');
  }
  return input as ReceiptPaperSize;
}

function validateCopyCount(input: unknown): number {
  if (typeof input !== 'number' || !Number.isInteger(input) || input < 1 || input > 5) {
    throw new ValidationError('receiptCopyCount', COPY_COUNT_MESSAGE);
  }
  return input;
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

export class SettingsService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Read the persisted settings, role-filtered against the active
   * session (Req 4.7, 4.8). Anonymous callers are rejected with
   * `PermissionError`. Returns the default settings shape when no
   * row has been written yet, so the renderer never has to special-
   * case "first run".
   */
  public async get(
    input: IpcRequest<'settings.get'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'settings.get'>> {
    const row = await this.db.appSettings.findUnique({ where: { id: SETTINGS_ID } });
    const settings = mapSettings(row as unknown as SettingsRow | null);
    return { settings: pickSettings(settings, input.keys, session) };
  }

  /**
   * Apply a partial update to `app_settings`. Validation happens
   * before any DB write so a single invalid field rejects the whole
   * patch and the existing row is preserved (Req 23.2, 23.3, 23.5,
   * 23.6, 29.4).
   *
   * QRIS image upload semantics:
   *   - `qrisImageBytes` is delegated to `setQrisImage`, which writes
   *     the file inside `userData/images/qris` via `pathGuard` and
   *     returns the relative path. The path is stored in
   *     `qris_image_path` in the same upsert as the rest of the
   *     patch so a single transactional write commits both
   *     (Req 23.4, 23.7).
   *   - The previous `qris_image_path` (if any) is left in place on
   *     disk; the database always points at the new file. Stale
   *     files are tolerable because they live inside `userData` and
   *     will be cleaned up by a future maintenance pass.
   */
  public async update(
    input: IpcRequest<'settings.update'>,
  ): Promise<IpcResponse<'settings.update'>> {
    const data: Record<string, unknown> = {};
    const patch = input.patch;

    if (patch.cafeName !== undefined) data['cafe_name'] = validateCafeName(patch.cafeName);
    if (patch.cafeAddress !== undefined) data['cafe_address'] = validateCafeAddress(patch.cafeAddress);
    if (patch.cafePhone !== undefined) data['cafe_phone'] = validateCafePhone(patch.cafePhone);
    if (patch.defaultPrinterName !== undefined) {
      data['default_printer_name'] = validateDefaultPrinterName(patch.defaultPrinterName);
    }
    if (patch.receiptPaperSize !== undefined) {
      data['receipt_paper_size'] = validateReceiptPaperSize(patch.receiptPaperSize);
    }
    if (patch.autoPrintAfterPayment !== undefined) {
      data['auto_print_after_payment'] = patch.autoPrintAfterPayment;
    }
    if (patch.receiptCopyCount !== undefined) {
      data['receipt_copy_count'] = validateCopyCount(patch.receiptCopyCount);
    }
    if (patch.enableInteractionSounds !== undefined) {
      data['enable_interaction_sounds'] = patch.enableInteractionSounds;
    }
    if (input.qrisImageBytes !== undefined) {
      data['qris_image_path'] = this.setQrisImage(input.qrisImageBytes);
    }

    const row = await this.db.appSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...data },
      update: data,
    });

    return { settings: mapSettings(row as unknown as SettingsRow) };
  }

  /**
   * Validate and persist a QRIS image, returning the relative path
   * suitable for storage in `app_settings.qris_image_path` (Req
   * 23.4-23.6, design §Property 25 — Path-Traversal Protection).
   *
   * Validation order:
   *   1. Bytes ≤ 2 MB — exceeds → `ValidationError('qrisImageBytes',
   *      'Invalid QRIS image format or size')` (Req 23.5).
   *   2. Magic-number sniff is JPEG (`FF D8 FF`) or PNG
   *      (`89 50 4E 47 0D 0A 1A 0A`); anything else → same error
   *      message (Req 23.5). The service does not trust a
   *      caller-declared MIME type — only the bytes themselves
   *      decide.
   *
   * Persistence:
   *   - Generates a random `<uuid>.<ext>` filename so concurrent
   *     uploads cannot collide and so the previous file (if any) is
   *     not overwritten in place.
   *   - Writes the file inside `userData/images/qris` and runs the
   *     resulting absolute path through `ensureInsideRoot` (the
   *     `pathGuard` helper) to defend against rogue path injection
   *     and symlinked directories that would resolve outside
   *     `userData` (Req 23.6).
   *   - Returns the forward-slash relative path under `userData`,
   *     which is what the database stores and the renderer reads.
   *
   * Errors propagate as `ValidationError` (bad bytes / size) or
   * `IoError` (`pathGuard` rejection / disk write failure). The
   * surrounding `update` keeps the rest of the patch intact only
   * when this method throws — `update` re-raises before the upsert
   * runs, so `app_settings` is never partially modified (Req 23.6).
   */
  public setQrisImage(bytes: Uint8Array): string {
    if (!(bytes instanceof Uint8Array)) {
      throw new ValidationError('qrisImageBytes', QRIS_IMAGE_MESSAGE);
    }
    if (bytes.byteLength > QRIS_IMAGE_MAX_BYTES) {
      throw new ValidationError('qrisImageBytes', QRIS_IMAGE_MESSAGE);
    }
    const sniffed = sniffImageMimeType(bytes);
    if (sniffed === undefined) {
      throw new ValidationError('qrisImageBytes', QRIS_IMAGE_MESSAGE);
    }

    const root = getUserDataDir();
    const dir = path.join(root, QRIS_IMAGE_DIR);
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, `${randomUUID()}${extensionForMimeType(sniffed)}`);
    // `ensureInsideRoot` is the canonical path-traversal guard
    // (design §Property 25). It rejects any candidate that resolves
    // — after symlink resolution on the closest existing ancestor —
    // outside `userData`, so a symlinked `images/qris` pointing at
    // `/etc` cannot be exploited (Req 23.6).
    const guarded = ensureInsideRoot(root, target);

    try {
      fs.writeFileSync(guarded.absolutePath, bytes);
    } catch (err) {
      throw new IoError(
        `Failed to write QRIS image: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return guarded.relativePath;
  }
}
