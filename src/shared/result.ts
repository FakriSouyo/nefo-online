/**
 * Shared IPC result envelope and error code union.
 *
 * Every IPC handler in `src/main/ipc/router.ts` returns a `Promise<IpcResult<T>>`.
 * Both renderer and main import this type so success/error handling has the
 * same shape on both sides of the bridge (design §IPC Boundary, Req 29.2).
 *
 * Error semantics:
 *   - VALIDATION       — Zod schema or service-level validation failed (Req 29.2, 29.4).
 *                        `field` carries the offending field for inline form errors
 *                        (design §Renderer-side IPC consumption).
 *   - PERMISSION       — Role guard rejected (Req 4.3, 4.5, 4.6, 4.7, 5.x, 14.8, 17.6,
 *                        20.6, 30.6) or `setup.createOwner` invoked after an Owner
 *                        already exists.
 *   - NOT_FOUND        — Targeted entity does not exist (e.g. order id, menu id).
 *   - CONFLICT         — Unique-constraint or duplicate-name violations
 *                        (case-insensitive username/category-name uniqueness, etc.).
 *   - INVALID_STATE    — Status-machine rejections (Req 12.8, 13.3) such as
 *                        cancelling an already CANCELLED Order.
 *   - IO               — File system, printer, or PDF write failure (Req 6.10, 17.4,
 *                        21.10, 23.6, 30.4).
 *   - TIMEOUT          — A bounded I/O operation exceeded its budget (Req 22.7
 *                        for printing, Req 30.1 for backup).
 *   - UNKNOWN_CHANNEL  — A channel not present in `ALLOWED_CHANNELS` was invoked
 *                        (Req 28.3).
 *   - INTERNAL         — Catch-all for unexpected errors that did not match the
 *                        categories above. Surfaces a generic message to the user.
 */
export type ErrorCode =
  | 'VALIDATION'
  | 'PERMISSION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_STATE'
  | 'IO'
  | 'TIMEOUT'
  | 'UNKNOWN_CHANNEL'
  | 'INTERNAL';

/**
 * Error envelope returned with `ok: false`. `field` is optional and is set
 * only when the error maps to a specific form input so the renderer can
 * surface an inline error under that input (Req 27.6, 27.7).
 */
export interface IpcError {
  code: ErrorCode;
  message: string;
  field?: string;
}

/**
 * Discriminated union returned by every IPC handler. Consumers narrow by
 * `result.ok` to access either `data` or `error`.
 */
export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: IpcError };

/** Constructs a successful `IpcResult`. */
export const ok = <T>(data: T): IpcResult<T> => ({ ok: true, data });

/**
 * Constructs a failed `IpcResult`. `field` is optional and only meaningful
 * when `code === 'VALIDATION'` (or, more rarely, `'CONFLICT'` for unique
 * constraint hits on a known field such as `username`).
 */
export const fail = (
  code: ErrorCode,
  message: string,
  field?: string,
): IpcResult<never> => ({
  ok: false,
  error: field === undefined ? { code, message } : { code, message, field },
});
