/**
 * Shared module barrel.
 *
 * Both Main_Process and Renderer_Process import from `src/shared` only.
 * This file re-exports every public symbol so consumers can import from
 * the package root rather than reaching into individual files.
 *
 * Layout:
 *   - `result`          — `IpcResult<T>`, `ErrorCode`, `ok`, `fail`
 *   - `ipc/channels`    — `ALLOWED_CHANNELS`, `IpcChannel`, bootstrap channels
 *   - `ipc/contracts`   — `IpcContract`, request/response/payload types
 *   - `domain/enums`    — `Role`, `OrderStatus`, `PaymentMethod`,
 *                         `ExpenseCategory`, `ReceiptPaperSize`, `ReportType`,
 *                         `PeriodKind`
 *   - `domain/money`    — `MoneyString`, `parseMoneyString`, `compareMoney`,
 *                         `MAX_MONEY_STRING`
 *   - `domain/types`    — `SessionInfo`, `CartEntry`, `CartSnapshot`,
 *                         `Order`, `OrderItem`, `Payment`, `MenuItem`,
 *                         `MenuCategory`, `Expense`, `Shift`, `CafeEvent`,
 *                         `AppSettings`, `PublicUser`
 */
export * from './result';
export * from './ipc/channels';
export * from './ipc/contracts';
export * from './ipc/bridge';
export * from './domain/enums';
export * from './domain/money';
export * from './domain/types';
