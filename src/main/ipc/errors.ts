/**
 * Typed error classes used across Main_Process services.
 *
 * Errors thrown inside services are caught by the IPC router (see
 * `envelope.ts → mapError`) and translated into the `IpcResult` envelope
 * (`{ ok: false, error: { code, message, field? } }`) — see design
 * §Error Handling Strategy. Keeping the error types in one module lets
 * services import them without depending on the router or Electron.
 *
 * Each class carries a discriminating `code` matching the corresponding
 * `ErrorCode` in `src/shared/result.ts`. The constructor signatures keep
 * the `field` parameter optional so it can be set when the error maps to
 * a specific form input (Req 27.6, 27.7, 29.2).
 *
 * @see ../../../shared/result.ts
 * @see ./envelope.ts
 */
import type { ErrorCode } from '@shared/result';

/**
 * Base class for every Main_Process domain error. Concrete subclasses set
 * `code` to the matching `ErrorCode` value. Direct instantiation is
 * supported but discouraged — prefer one of the typed subclasses below.
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  /**
   * Optional form-field hint surfaced to the renderer alongside the error
   * message (used for `VALIDATION` and certain `CONFLICT` cases on a
   * known field such as `username`).
   */
  public readonly field?: string;

  public constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.code = code;
    if (field !== undefined) {
      this.field = field;
    }
    // Restore the prototype chain so `instanceof` still works after
    // transpilation / cross-realm boundaries.
    Object.setPrototypeOf(this, new.target.prototype);
    // Preserve a useful name on the stack for debug output.
    this.name = new.target.name;
  }
}

/**
 * Validation error. Thrown either by the IPC router after a Zod parse
 * failure (Req 29.2) or by a service performing the same checks
 * defensively (Req 29.3, 29.4). `field` is required to make inline
 * "This field is required" / "Invalid" rendering deterministic in the
 * renderer (Req 27.6, 27.7).
 */
export class ValidationError extends AppError {
  public constructor(field: string, message: string) {
    super('VALIDATION', message, field);
  }
}

/**
 * Role guard rejection. Thrown by `guard.ts → requireRole` for
 * `OWNER`-only channels accessed by anonymous or `STAFF` sessions
 * (Req 4.3) and by services that enforce additional role rules
 * (Req 4.5, 4.6, 4.7, 5.x, 14.8, 17.6, 19.6, 20.6, 30.6).
 */
export class PermissionError extends AppError {
  public constructor(message = 'Insufficient permissions') {
    super('PERMISSION', message);
  }
}

/**
 * Targeted entity does not exist. Thrown by services when a request
 * references an `id` (e.g. `order_id`, `expense_id`) that has no row
 * (Req 12.9, 14.7, etc.).
 */
export class NotFoundError extends AppError {
  public constructor(message = 'Resource not found') {
    super('NOT_FOUND', message);
  }
}

/**
 * Unique-constraint or duplicate-name violation. Thrown by services that
 * enforce case-insensitive uniqueness at the application layer (Req 5.2,
 * 6.2) and surfaced from Prisma's unique-constraint failures.
 */
export class ConflictError extends AppError {
  public constructor(message: string, field?: string) {
    super('CONFLICT', message, field);
  }
}

/**
 * Status-machine rejection. Thrown when a status transition is not
 * permitted by the Order status machine (Req 13.3) or when an Order has
 * already reached a terminal status (Req 12.8).
 */
export class InvalidStateError extends AppError {
  public constructor(message: string) {
    super('INVALID_STATE', message);
  }
}

/**
 * File system, printer, or PDF write failure. Thrown by services that
 * perform I/O (Req 6.10, 17.4, 21.10, 23.6, 30.4).
 */
export class IoError extends AppError {
  public constructor(message: string) {
    super('IO', message);
  }
}

/**
 * Bounded I/O operation exceeded its time budget. Thrown by the printer
 * service (Req 22.7, 30s budget) and the backup service (Req 30.1, 30s
 * for ≤100 MB).
 */
export class TimeoutError extends AppError {
  public constructor(message = 'Operation timed out') {
    super('TIMEOUT', message);
  }
}

/**
 * IPC-layer rejection for a channel that is not in `ALLOWED_CHANNELS` or
 * that has no bound handler yet (Req 28.3). The router emits this code
 * directly from `mapError`; services should never throw it.
 */
export class UnknownChannelError extends AppError {
  public constructor(channel: string) {
    super('UNKNOWN_CHANNEL', `Unknown IPC channel: ${channel}`);
  }
}

/**
 * Type guard helpful for the router and tests — narrows an unknown caught
 * value to one of our typed errors for downstream branching.
 */
export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
