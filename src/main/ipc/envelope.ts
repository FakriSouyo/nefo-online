/**
 * IPC envelope helpers.
 *
 * Every channel handler in `router.ts` ultimately returns an
 * `IpcResult<T>` (`{ ok: true, data }` or `{ ok: false, error }`) — the
 * shape from `src/shared/result.ts` and design §Error Handling Strategy.
 * Services are free to throw typed errors (`ValidationError`,
 * `PermissionError`, …) or to allow Prisma / fs / Zod errors to bubble.
 * `mapError` is the single funnel that translates any thrown value into
 * the envelope form so the renderer always receives a consistent
 * structure.
 *
 * Mapping rules (design §Error Handling Strategy → "Mapping Rules"):
 *   - `ZodError`                                  → `VALIDATION`
 *   - `ValidationError`                           → `VALIDATION`
 *   - `PermissionError`                           → `PERMISSION`
 *   - `NotFoundError`                             → `NOT_FOUND`
 *   - `ConflictError`                             → `CONFLICT`
 *   - `InvalidStateError`                         → `INVALID_STATE`
 *   - `IoError`                                   → `IO`
 *   - `TimeoutError`                              → `TIMEOUT`
 *   - `UnknownChannelError`                       → `UNKNOWN_CHANNEL`
 *   - Prisma `PrismaClientKnownRequestError`
 *       - `P2025` (Record not found)              → `NOT_FOUND`
 *       - `P2002` (Unique constraint violation)   → `CONFLICT`
 *   - Anything else                               → `INTERNAL`
 *
 * The Prisma error codes are matched by the `code` string field rather
 * than `instanceof` so this module does not depend on `@prisma/client`
 * at compile time.
 */
import { ZodError } from 'zod';

import { fail, ok, type IpcResult } from '@shared/result';

import {
  ConflictError,
  InvalidStateError,
  IoError,
  NotFoundError,
  PermissionError,
  TimeoutError,
  UnknownChannelError,
  ValidationError,
  isAppError,
} from './errors';

/** Convenience re-export so consumers only need to import from `envelope`. */
export { ok, fail };

/**
 * Pulls a human-readable message and (where available) an offending field
 * name out of a `ZodError`. The path is dotted (`"patch.name"`) to match
 * the form-control naming convention used by the renderer's React Hook
 * Form schemas. Falls back to the first issue's message when no path is
 * present (top-level value).
 */
function describeZodError(err: ZodError): { message: string; field?: string } {
  const issue = err.issues[0];
  if (!issue) return { message: 'Validation failed' };
  const field = issue.path.length > 0 ? issue.path.join('.') : undefined;
  const result: { message: string; field?: string } = { message: issue.message };
  if (field !== undefined) {
    result.field = field;
  }
  return result;
}

/**
 * Returns true when `value` looks like a `PrismaClientKnownRequestError`.
 * Detected by the presence of a string `code` matching `P\d{4}` plus the
 * conventional `clientVersion` and `meta` fields. Avoids importing
 * `@prisma/client` so this module remains usable in test environments
 * that mock Prisma.
 */
function isPrismaKnownError(
  value: unknown,
): value is { code: string; message: string; meta?: Record<string, unknown> } {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { code?: unknown; clientVersion?: unknown };
  return typeof v.code === 'string' && typeof v.clientVersion === 'string'
    ? /^P\d{4}$/.test(v.code)
    : false;
}

/**
 * Translates a thrown value into a non-OK `IpcResult`.
 *
 * Never throws. Designed to be called from inside the router's catch
 * block, so the router itself can always produce a serialisable envelope
 * even for unexpected errors. The original error is logged once so it
 * still lands in the main-process console for diagnosis (Req 28 — bridge
 * never leaks raw errors to the renderer).
 */
export function mapError(error: unknown): IpcResult<never> {
  // 1. Zod schema rejection at the router boundary (Req 29.2).
  if (error instanceof ZodError) {
    const { message, field } = describeZodError(error);
    return fail('VALIDATION', message || 'Validation failed', field);
  }

  // 2. Typed application errors thrown by services.
  if (isAppError(error)) {
    if (error instanceof ValidationError) {
      return fail('VALIDATION', error.message, error.field);
    }
    if (error instanceof PermissionError) {
      return fail('PERMISSION', error.message);
    }
    if (error instanceof NotFoundError) {
      return fail('NOT_FOUND', error.message);
    }
    if (error instanceof ConflictError) {
      return fail('CONFLICT', error.message, error.field);
    }
    if (error instanceof InvalidStateError) {
      return fail('INVALID_STATE', error.message);
    }
    if (error instanceof IoError) {
      return fail('IO', error.message);
    }
    if (error instanceof TimeoutError) {
      return fail('TIMEOUT', error.message);
    }
    if (error instanceof UnknownChannelError) {
      return fail('UNKNOWN_CHANNEL', error.message);
    }
    // Fall through to INTERNAL for any unexpected AppError subclass.
  }

  // 3. Prisma errors mapped by error code.
  if (isPrismaKnownError(error)) {
    if (error.code === 'P2025') {
      // Record not found.
      return fail('NOT_FOUND', error.message || 'Resource not found');
    }
    if (error.code === 'P2002') {
      // Unique constraint failed. `meta.target` is `string[] | string`.
      const target = error.meta?.['target'];
      const field = Array.isArray(target)
        ? (target[0] as string | undefined)
        : typeof target === 'string'
          ? target
          : undefined;
      return fail(
        'CONFLICT',
        error.message || 'Unique constraint violation',
        field,
      );
    }
    // Other known Prisma errors fall through to INTERNAL.
  }

  // 4. Anything else — log and return a generic internal error so we
  //    never leak server internals to the renderer (defence in depth on
  //    top of the IPC boundary, design §Security).
  // eslint-disable-next-line no-console
  console.error('[ipc] unmapped error:', error);
  const message =
    error instanceof Error && error.message
      ? error.message
      : 'Unexpected internal error';
  return fail('INTERNAL', message);
}
