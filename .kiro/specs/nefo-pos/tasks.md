# Implementation Plan: NEFO POS

## Overview

This plan converts the NEFO POS design into incremental, code-only tasks grouped by the ten development phases from the original prompt. The implementation language is TypeScript (Electron + React + Vite + Prisma) as established by the design. Each leaf task references the requirements clauses it satisfies and, where relevant, the correctness properties from the design's "Correctness Properties" section. Property tests use fast-check with a minimum of 100 iterations and the tag header

```
// Feature: nefo-pos, Property {number}: {property_text}
```

Refer to `design.md` for architecture, folder layout, IPC contracts, Prisma schema, receipt format, PDF templates, and full property statements. Tasks intentionally do not duplicate that content.

## Phase Dependency Graph

```mermaid
flowchart TD
    P1[Phase 1<br/>Project setup &amp; IPC scaffolding]
    P2[Phase 2<br/>Auth &amp; roles]
    P3[Phase 3<br/>Menu &amp; categories]
    P4[Phase 4<br/>POS core &amp; payments]
    P5[Phase 5<br/>Printer &amp; receipts]
    P6[Phase 6<br/>Sales history, expenses, bookkeeping]
    P7[Phase 7<br/>PDF reports]
    P8[Phase 8<br/>Shifts &amp; events]
    P9[Phase 9<br/>Sensory UI, dashboard, polish]
    P10[Phase 10<br/>Backup/restore &amp; packaging]
    R[Final review<br/>Lint + tests + production build]

    P1 --> P2
    P1 --> P3
    P2 --> P4
    P3 --> P4
    P4 --> P5
    P4 --> P6
    P6 --> P7
    P2 --> P8
    P4 --> P9
    P6 --> P9
    P8 --> P9
    P5 --> P10
    P7 --> P10
    P9 --> P10
    P10 --> R
```

## Tasks

- [x] 1. Phase 1 — Project setup, IPC scaffolding, and shared contracts
  - [x] 1.1 Bootstrap the workspace with Electron, React, TypeScript, and Vite
    - Create `package.json` with Electron, React, TS, Vite, Tailwind, daisyUI, Prisma, Zustand, TanStack Query, React Router, fast-check, Vitest, ESLint, Prettier
    - Configure `tsconfig.json` with project references for `main`, `preload`, `renderer`, `shared`
    - Add `vite.config.ts` targeting `electron-renderer` with `base: './'`
    - Add esbuild scripts for `src/main/index.ts` and `src/preload/index.ts`
    - Wire ESLint `no-restricted-imports` so `renderer` cannot import `main`/`preload`
    - _Requirements: 1.1, 1.10_

  - [x] 1.2 Configure Tailwind and the daisyUI `nefo` theme
    - Add `src/renderer/styles/tailwind.css` and `src/renderer/styles/nefo-theme.ts`
    - Register the daisyUI plugin with the `nefo` theme palette from design §Build and Packaging
    - Add a stylelint/ESLint rule rejecting inline hex/rgb/hsl/named colors in component code
    - _Requirements: 25.1, 25.2_

  - [x] 1.3 Define the shared IPC contract and result envelope
    - Create `src/shared/ipc/channels.ts` exporting `ALLOWED_CHANNELS` (the 45-channel allow-list from design)
    - Create `src/shared/ipc/contracts.ts` with request/response types per channel
    - Create `src/shared/result.ts` with `IpcResult<T>` and `ErrorCode` union
    - Create `src/shared/domain/enums.ts`, `money.ts`, and `types.ts` (Role, OrderStatus, PaymentMethod, ExpenseCategory, CartEntry, CartSnapshot, SessionInfo)
    - _Requirements: 28.2, 29.2_

  - [x] 1.4 Build the preload bridge with allow-list enforcement
    - Implement `src/preload/index.ts` that iterates `ALLOWED_CHANNELS` and exposes them through `contextBridge.exposeInMainWorld('nefo', frozenApi)`
    - Ensure no `ipcRenderer.send`/`on`, `require`, `process`, or `fs` is exposed
    - _Requirements: 28.1, 28.2, 28.4, 28.5_

  - [x] 1.5 Property test for the IPC channel allow-list
    - **Property 20: IPC channel allow-list**
    - Generate arbitrary strings; assert that only those in `ALLOWED_CHANNELS` are reachable on `window.nefo` and unknown names yield `UNKNOWN_CHANNEL`
    - _Requirements: 28.2, 28.3_

  - [x] 1.6 Implement the IPC router with Zod validation, role guard, and error mapping
    - Create `src/main/ipc/router.ts` that registers `ipcMain.handle` for each `ALLOWED_CHANNELS` entry
    - Create `src/main/ipc/schemas.ts` with one Zod schema slot per channel (real schemas added in their phase)
    - Create `src/main/ipc/guard.ts` with the static `RoleMatrix` and `requireRole`
    - Create `src/main/ipc/envelope.ts` with `mapError` (ValidationError, PermissionError, NotFoundError, ConflictError, InvalidStateError, IoError, TimeoutError → IpcResult)
    - Reject any unregistered channel with `UNKNOWN_CHANNEL`
    - _Requirements: 28.3, 29.1, 29.2_

  - [x] 1.7 Implement Prisma schema, migration generation, and Database_Service init
    - Create `prisma/schema.prisma` exactly as defined in design §Data Models (all enums, models, indexes, audit fields, snapshot columns)
    - Generate the initial migration
    - Implement `src/main/db/client.ts` (PrismaClient singleton), `src/main/db/paths.ts` (resolves `userData/nefo.db`), and `src/main/db/migrate.ts` (programmatic `prisma migrate deploy` + `PRAGMA integrity_check`)
    - Implement `Database_Service.init()` that creates the file if missing, runs migrations, and runs the integrity check
    - _Requirements: 1.2, 1.3, 1.4_

  - [x] 1.8 Bootstrap Electron Main with hardened BrowserWindow and DB-error routing
    - Implement `src/main/index.ts` to create the BrowserWindow with `contextIsolation:true`, `nodeIntegration:false`, `sandbox:true`, the preload script, and CSP headers
    - On `app.whenReady`, route to `/booting` until `Database_Service.init()` resolves, then to `/login` or `/setup` (per Owner existence check)
    - On DB init failure, route to `/db-error` with `{reason, retry, quit}` channels (`app.dbError.retry`, `app.dbError.quit`)
    - Block all IPC channels until `Database_Service.init()` succeeds
    - _Requirements: 1.1, 1.5, 1.6, 1.7, 1.8, 1.9, 28.1_

  - [x] 1.9 Set up the Renderer shell — Router, layouts, Zustand stores, Query client
    - Create `src/renderer/main.tsx`, `App.tsx`, `routes.tsx` with the route table from design §Renderer Architecture
    - Create `AppLayout`, `AuthLayout`, `ErrorLayout`, and stub feature pages (`BootingScreen`, `DbErrorScreen`)
    - Create `session.store.ts`, `cart.store.ts`, `audio.store.ts`
    - Create `useIpc` hook wrapping `window.nefo.*` with typed inference and Toast surfacing for non-OK results
    - Wire TanStack `QueryClientProvider`
    - _Requirements: 1.5, 1.8, 1.9_

  - [x] 1.10 Set up Vitest, fast-check, and shared test arbitraries scaffolding
    - Add `vitest.config.ts` with separate `unit`, `property`, and `integration` projects
    - Create `src/test/arbs.ts` with starter arbitraries for usernames, passwords, decimals (incl. boundary 999_999_999.99), MenuItem, CartEntry, Order, Expense
    - Add the property-test header lint rule that requires `// Feature: nefo-pos, Property {n}:` on every property file
    - _Requirements: 29.1, 29.3_

  - [x] 1.11 Phase 1 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 2. Phase 2 — Auth and role-based access control
  - [x] 2.1 Implement password hashing and in-memory session store
    - Implement `src/main/security/password.ts` wrapping `argon2id` (`memoryCost=2^16, timeCost=3, parallelism=1`)
    - Implement `src/main/security/session.ts` (in-memory `SessionInfo`, set/get/clear)
    - _Requirements: 3.6, 3.7_

  - [x] 2.2 Property test for password hashing invariant
    - **Property 24: Password hashing invariant**
    - For any password `p`: persisted hash ≠ `p`, length ≥ 32 bytes, `verify(hash, p) = true`
    - _Requirements: 3.7_

  - [x] 2.3 Implement Auth_Service (initial owner, login, logout, session)
    - Implement `src/main/services/auth.service.ts` with `createInitialOwner`, `login`, `logout`, `getSession`
    - Trim username, leave password untouched, reject empty values without DB lookup, reject inactive users
    - Wire Zod schemas for `setup.createOwner`, `auth.login`, `auth.logout`, `auth.getSession` and register them in the IPC router
    - Enforce that `setup.createOwner` only succeeds when zero Owners exist
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 2.4 Property test for username/password validation totality
    - **Property 22: Username/password validation totality**
    - Generate arbitrary strings; assert validation outcomes match the trimmed-length and length rules and never create or modify a user row on rejection
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 5.1, 5.3, 5.4_

  - [x] 2.5 Property test for whitespace-trim login invariance
    - **Property 23: Login is whitespace-trim invariant**
    - For any user `u` and whitespace strings `s1`, `s2`: `login(s1+u.username+s2, pw)` outcomes match `login(u.username, pw)`
    - _Requirements: 3.1_

  - [x] 2.6 Implement renderer Initial_Setup_Flow and Login pages
    - Build `features/setup/InitialSetupPage.tsx` with username/password form, inline errors, focus-on-first-error behavior
    - Build `features/auth/LoginPage.tsx` with the same validation surface
    - Implement `useAuth` hook (`session`, `login`, `logout`, `isOwner`, `isStaff`)
    - On logout, clear cart store and navigate to `/login`
    - _Requirements: 2.1, 2.7, 3.1, 3.8, 27.6, 27.7_

  - [x] 2.7 Implement role-based route guards and sidebar visibility
    - Implement `requireSession`, `requireOwner`, `requireNoOwner` loaders
    - Implement `Sidebar.tsx` reading from a single `NAV_ITEMS` table whose `roles` field also drives the loaders (single source of truth)
    - Redirect any unauthorized direct navigation to `/pos`
    - Wire the `RoleMatrix` for every channel registered so far
    - _Requirements: 4.1, 4.2_

  - [x] 2.8 Property test for universal RBAC enforcement on Owner-only channels
    - **Property 18: Universal RBAC enforcement on Owner-only channels**
    - Drive arbitrary payloads against every Owner-only channel from anonymous and Staff sessions; assert `PERMISSION` and zero row mutation
    - _Requirements: 4.3, 4.5, 4.6, 4.7, 14.8, 17.6, 19.6, 20.6, 30.6_

  - [x] 2.9 Implement Staff_Management_Service and the Staff page
    - Implement `staff.service.ts` (`createStaff`, `updateStaff`, `resetPassword`, `deactivate`, `delete`, `list`) with case-insensitive username uniqueness and "cannot delete with existing transactions" guard
    - Wire Zod schemas and `staff.*` IPC channels (Owner-only)
    - Build `features/staff/StaffPage.tsx` with create/edit/reset-password/deactivate/delete flows
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_

  - [x] 2.10 Phase 2 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Phase 3 — Menu and category management
  - [x] 3.1 Implement Category_Service with case-insensitive uniqueness
    - Implement `category.service.ts` (`create`, `update`, `delete`, `list`)
    - Use `findFirst({ where: { name: { equals, mode: 'insensitive' } } })` to enforce case-insensitive uniqueness at the application layer
    - Wire Zod schemas and `category.*` IPC channels
    - _Requirements: 6.1, 6.2_

  - [x] 3.2 Implement Menu_Service with snapshot-safe deletion and image storage
    - Implement `menu.service.ts` (`createMenu`, `updateMenu`, `deactivateMenu`, `deleteMenu`, `listMenus`)
    - Reject hard-delete when at least one Order_Item references the menu; allow deactivate at any time
    - Validate JPEG/PNG and ≤5 MB; write inside `userData` via `pathGuard`; store relative path
    - Wire Zod schemas and `menu.*` IPC channels
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11_

  - [x] 3.3 Property test for Order_Item snapshot immutability
    - **Property 6: Order_Item snapshot immutability**
    - Persist Orders, then mutate or delete the referenced MenuItems; assert `menu_name_snapshot` and `price_snapshot` remain unchanged
    - _Requirements: 9.5_

  - [x] 3.4 Build Category and Menu management pages
    - Build `features/menu/MenuPage.tsx` with create/edit/deactivate/delete and image upload
    - Build `features/menu/CategoryPage.tsx` with create/edit/delete and sort order
    - Render the role-aware empty state ("No menu yet" with Owner CTA / Staff message)
    - _Requirements: 6.1, 6.3, 6.6, 27.1_

  - [x] 3.5 Phase 3 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Phase 4 — POS core: cart, menu grid, payments, transactional order creation
  - [x] 4.1 Implement the cart Zustand store with snapshot-safe entries
    - Implement `cart.store.ts` with `add`, `inc`, `dec`, `remove`, `setNote`, `setDiscount`, `clear`, derived `subtotal()`, `finalPrice()`
    - Snapshot `unitPrice` and `menuName` at add-time; reject inc beyond 999; reject negative discount and discount > subtotal
    - Compute `finalPrice = max(subtotal - discount, 0)` defensively
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 8.1, 8.2, 8.3, 8.4, 8.5_

  - [x] 4.2 Property test for cart Final_Price formula
    - **Property 1: Cart Final_Price formula**
    - _Requirements: 8.2, 8.3_

  - [x] 4.3 Property test for cart Final_Price non-negativity
    - **Property 2: Cart Final_Price non-negativity**
    - _Requirements: 8.4_

  - [x] 4.4 Property test for cart entry unit_price snapshot immutability
    - **Property 3: Cart entry unit_price snapshot immutability**
    - _Requirements: 7.1, 8.1_

  - [x] 4.5 Property test for cart command sequence invariants
    - **Property 4: Cart command sequence invariants**
    - Generate arbitrary command sequences; assert quantity, note length, discount, subtotal, finalPrice invariants hold post-state
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 8.5_

  - [x] 4.6 Build the POS page: menu grid, cart panel, item-level notes, discount input
    - Build `features/pos/PosPage.tsx` with category filter and case-insensitive menu search
    - Disable Checkout when cart is empty
    - _Requirements: 6.11, 7.1–7.11, 7.12, 8.5_

  - [x] 4.7 Define PaymentMethod interface, registry, and built-in handlers
    - Create `services/payment/PaymentMethod.ts`, `registry.ts`
    - Implement `cash.handler.ts` (validates `cash_received in [0, 999_999_999.99]`, computes change)
    - Implement `qris.handler.ts` (validates `qrisReferenceNote` length ≤ 200; treats empty string as no note)
    - Register both handlers at startup
    - _Requirements: 10.1, 10.3, 10.4, 11.3, 11.4, 31.1_

  - [x] 4.8 Implement POS_Service.createOrderWithPayment as the single transactional entry point
    - Implement `pos.service.ts.createOrderWithPayment` that opens one Prisma `$transaction` covering Order, OrderItems, and Payment
    - Re-validate cart math (subtotal, finalPrice match recomputation); reject `VALIDATION` on mismatch
    - Use `allocateOrderNumber` (`YYYYMMDD-NNNN`) with collision retry capped at 5
    - Assert post-transaction invariant `Final_Price = sum(price_snapshot * quantity) - discount`
    - Wire `payment.confirmCash`, `payment.confirmQris`, and `order.create` (rejected with `PERMISSION` in v1)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.5, 10.6, 11.3, 11.5, 11.6, 11.7, 31.1_

  - [x] 4.9 Property test for Order Final_Price equation post-persist
    - **Property 5: Order Final_Price equation (post-persist)**
    - _Requirements: 9.3_

  - [x] 4.10 Property test for Order atomicity
    - **Property 7: Order atomicity**
    - Use a fault-injecting Prisma stub to fail at each step (Order/OrderItem/Payment); assert zero rows persist
    - _Requirements: 9.6, 10.6, 11.5_

  - [x] 4.11 Property test for order_number uniqueness
    - **Property 8: order_number uniqueness**
    - _Requirements: 9.4_

  - [x] 4.12 Property test for cash payment validity and change calculation
    - **Property 9: Cash payment validity and change calculation**
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [x] 4.13 Property test for change_amount non-negativity
    - **Property 10: change_amount non-negativity**
    - _Requirements: 10.7_

  - [x] 4.14 Property test for QRIS reference note bound
    - **Property 11: QRIS reference note bound**
    - _Requirements: 11.4_

  - [x] 4.15 Build the cash and QRIS payment screens
    - Build cash modal with cash_received input, live change calculation, validation errors
    - Build QRIS modal that reads `app_settings.qris_image_path`, blocks confirmation when image is missing/unreadable, and accepts an optional reference note
    - On success, clear cart and navigate to a confirmation state
    - _Requirements: 10.1, 10.2, 10.5, 11.1, 11.2, 11.3, 11.7_

  - [x] 4.16 Phase 4 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Phase 5 — Printer settings, ESC/POS receipts, auto-print, reprint
  - [x] 5.1 Define PrinterBackend interface and built-in backends
    - Create `services/printer/PrinterBackend.ts`
    - Implement `escpos.backend.ts` (raw bytes via `node-thermal-printer`), `electronPosPrinter.backend.ts`, `webcontents.backend.ts`
    - _Requirements: 31.3_

  - [x] 5.2 Implement the receipt formatter for 58mm and 80mm
    - Implement `services/printer/receipt.formatter.ts` emitting layout primitives (header, kv, divider, item, total, payment block, footer)
    - Render lines with width 32 chars (58mm) or 48 chars (80mm); produce ESC/POS bytes per design §Receipt Format Spec
    - _Requirements: 22.2, 22.6_

  - [x] 5.3 Property test for receipt line-width bound
    - **Property 26: Receipt line-width bound**
    - For arbitrary persisted Orders and paper sizes, every formatted line length ≤ width
    - _Requirements: 22.6_

  - [x] 5.4 Property test for receipt content completeness
    - **Property 27: Receipt content completeness**
    - Assert every required field appears in the formatted receipt for both CASH and QRIS branches
    - _Requirements: 22.2_

  - [x] 5.5 Implement Printer_Service (list, test, printReceipt) and auto-print hook
    - Implement `printer.service.ts.list`, `.test`, `.printReceipt(orderId, copies?)` with a 30-second timeout per print operation
    - On payment success, when `app_settings.auto_print_after_payment === true`, call `printReceipt` with `receipt_copy_count`; on reprint from Sales History, always print exactly 1 copy
    - Wire `printer.list`, `printer.test`, `printer.printReceipt` IPC channels
    - _Requirements: 21.1, 21.8, 21.9, 21.10, 22.1, 22.3, 22.4, 22.5, 22.7_

  - [x] 5.6 Property test for receipt copy count fidelity
    - **Property 28: Receipt copy count fidelity**
    - Stub `PrinterBackend.print` and assert call count equals `receipt_copy_count` for auto-print and equals 1 for reprint
    - _Requirements: 22.3, 22.4_

  - [x] 5.7 Implement Settings_Service printer-related fields and Printer Settings page
    - Persist `default_printer_name`, `receipt_paper_size`, `auto_print_after_payment`, `receipt_copy_count` (1–5)
    - Build `features/printer/PrinterSettingsPage.tsx` with printer dropdown, paper-size toggle, auto-print toggle, copy-count input, and "Test print" button
    - _Requirements: 21.2, 21.3, 21.4, 21.5, 21.6, 21.7_

  - [x] 5.8 Phase 5 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Phase 6 — Sales history, expenses, bookkeeping
  - [x] 6.1 Implement Sales_History_Service (list, detail, cancel, refund)
    - Implement `sales.service.ts.list` with filters (date range inclusive boundaries, payment method, cashier id, case-insensitive `order_number` search) combined with AND semantics
    - Order by `(created_at DESC, order_number ASC)`
    - For Staff sessions, force `cashier_id = session.userId`
    - Implement `detail`, `cancel`, `refund` recording `cancelled_by/at` and `refunded_by/at`; reject any transition other than `PAID → CANCELLED|REFUNDED`
    - Wire `sales.*` IPC channels with appropriate roles
    - _Requirements: 4.4, 12.1, 12.2, 12.3, 12.4, 12.6, 12.7, 12.8, 12.9, 12.10, 13.1, 13.2, 13.3_

  - [x] 6.2 Property test for order status transition machine
    - **Property 12: Order status transition machine**
    - _Requirements: 13.2, 13.3, 12.8_

  - [x] 6.3 Property test for cancel/refund audit fields and income exclusion
    - **Property 13: Cancel/refund audit fields and income exclusion**
    - _Requirements: 12.6, 12.7, 15.5_

  - [x] 6.4 Property test for staff sales scoping
    - **Property 19: Staff sales scoping**
    - _Requirements: 4.4_

  - [x] 6.5 Property test for sales-list ordering invariant
    - **Property 30: Sales-list ordering invariant**
    - _Requirements: 12.1_

  - [x] 6.6 Property test for sales-list filter AND-semantics
    - **Property 31: Filter AND-semantics**
    - _Requirements: 12.2, 12.3_

  - [x] 6.7 Build Sales History pages (list, detail, reprint, cancel/refund)
    - Build `features/sales/SalesHistoryPage.tsx` with filters and search
    - Build the order detail view with reprint, cancel (Owner), refund (Owner) actions
    - Render "No transactions found" empty state and a distinct error state with retry on fetch failure
    - _Requirements: 12.5, 27.2, 27.8_

  - [x] 6.8 Implement Expense_Service and Expenses page
    - Implement `expense.service.ts` (`create`, `update`, `delete`, `list`) with category enum check, amount in `(0, 999_999_999.99]`, note ≤ 500 chars
    - Wire `expense.*` IPC channels (Owner-only)
    - Build `features/expenses/ExpensesPage.tsx` with date-range/category filter, ordered by date desc, plus role-aware empty state
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 27.3_

  - [x] 6.9 Implement Bookkeeping_Service period aggregation
    - Implement `bookkeeping.service.ts.aggregate(period)` returning total/cash/qris income, expenses, net profit, expenses by category, sales by `menu_name_snapshot`
    - Implement `Today`, `This Week`, `This Month`, `Custom Range` boundaries per design §Property 29
    - Exclude `CANCELLED`/`REFUNDED` Orders from income
    - Wire `bookkeeping.get` IPC channel (Owner-only)
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_

  - [x] 6.10 Property test for income split invariant
    - **Property 14: Income split invariant**
    - _Requirements: 15.4_

  - [x] 6.11 Property test for income totals correctness
    - **Property 15: Income totals correctness**
    - _Requirements: 15.1, 15.2, 15.3_

  - [x] 6.12 Property test for net profit equation
    - **Property 16: Net profit equation**
    - _Requirements: 16.5_

  - [x] 6.13 Property test for bookkeeping period boundaries
    - **Property 29: Bookkeeping period boundaries**
    - _Requirements: 16.2, 16.3_

  - [x] 6.14 Build Bookkeeping page
    - Build `features/bookkeeping/BookkeepingPage.tsx` with period selector defaulting to `Today` and custom-range validation
    - _Requirements: 16.1, 16.3, 16.4_

  - [x] 6.15 Phase 6 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Phase 7 — PDF report generation (7 report types)
  - [x] 7.1 Implement the shared PDF header and pdf-lib service wrapper
    - Implement `pdf/pdf.service.ts` wrapping `pdf-lib`
    - Implement `pdf/templates/_header.ts` rendering the shared band (cafe name/address/phone, report type, period, generated-at timestamp)
    - _Requirements: 17.1_

  - [x] 7.2 Implement the seven report templates
    - Implement `daily.template.ts`, `weekly.template.ts`, `monthly.template.ts`, `sales.template.ts`, `expense.template.ts`, `profitLoss.template.ts`, `shift.template.ts`
    - All numeric totals come from `Bookkeeping_Service.aggregate(period)` — no duplicated math
    - Empty datasets still produce a valid file with `0` totals and `— No data —` rows
    - _Requirements: 17.2, 17.5, 17.8_

  - [x] 7.3 Implement Report_Generator and `report.generatePdf` channel
    - Implement `report.service.ts.generatePdf(reportType, period, savePath)` (Owner-only)
    - Validate that `savePath` is writable; on write failure leave no partial file at the chosen path
    - Reject invalid date ranges with `VALIDATION`
    - _Requirements: 17.1, 17.3, 17.4, 17.6, 17.7_

  - [x] 7.4 Property test for PDF report consistency with Bookkeeping
    - **Property 17: PDF report consistency with Bookkeeping**
    - For matching periods, totals embedded in the PDF equal `Bookkeeping_Service.aggregate(period)` outputs
    - _Requirements: 17.5_

  - [x] 7.5 Build Reports page (report type + period + save dialog)
    - Build `features/reports/ReportsPage.tsx` with report-type selector, period selector, and "Generate PDF" save flow
    - _Requirements: 17.1, 17.2, 17.3_

  - [x] 7.6 Phase 7 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Phase 8 — Shifts and cafe events
  - [x] 8.1 Implement Shift_Service with role-aware listing
    - Implement `shift.service.ts` (`create`, `update`, `delete`, `list({scope, period})`) with end-after-start, valid Staff `user_id`, optional note ≤ 200 chars
    - For `scope:'mine'` return only `user_id = session.userId`; for `scope:'all'` require Owner
    - Order by `(date ASC, start_time ASC)`
    - Wire `shift.*` IPC channels
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8_

  - [x] 8.2 Build Shifts page (Owner) and My Shift view (Staff)
    - Build `features/shifts/ShiftsPage.tsx` with period filter and CRUD (Owner)
    - Build the My Shift list (Staff) that reuses the same component with `scope:'mine'`
    - Render "No shifts scheduled" empty state
    - _Requirements: 18.7, 18.8, 27.4_

  - [x] 8.3 Implement Event_Service with read-for-all, write-for-Owner
    - Implement `event.service.ts` (`create`, `update`, `delete`, `list`) with title 1–100 chars trimmed, optional description ≤ 500 chars
    - Wire `event.*` IPC channels (writes Owner-only, list ANY)
    - _Requirements: 19.1, 19.2, 19.3, 19.5, 19.6_

  - [x] 8.4 Implement Dashboard_Service (Owner-only) including upcoming events
    - Implement `dashboard.service.ts.get` returning today/month metrics, best-selling menu by `menu_name_snapshot`, active staff count, next 5 upcoming events, and chart data (30-day, 12-week, 12-month, top 5 menu, expenses-by-category)
    - Exclude `CANCELLED`/`REFUNDED` Orders from every aggregate
    - Return null for today's best-seller when there are no PAID Orders today
    - _Requirements: 19.4, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_

  - [x] 8.5 Build Events and Dashboard pages
    - Build `features/events/EventsPage.tsx` with create/edit/delete (Owner) and ordering by `(date ASC, created_at ASC)`
    - Build `features/dashboard/DashboardPage.tsx` rendering the metrics and charts; show "No upcoming events" empty state
    - _Requirements: 19.4, 19.5, 20.1, 20.3, 27.5_

  - [x] 8.6 Phase 8 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Phase 9 — Sensory UI, polish, animations, reduced-motion handling
  - [x] 9.1 Implement Settings_Service (cafe identity, QRIS image, sound setting) and the Settings page
    - Implement `settings.service.ts.get`/`.update`/`.setQrisImage` with the `pathGuard` helper
    - Persist `cafe_name`, `cafe_address`, `cafe_phone`, `qris_image_path`, `enable_interaction_sounds`
    - `settings.get` returns only allowed keys to Staff sessions (`enable_interaction_sounds`, `cafe_name`)
    - Build `features/settings/SettingsPage.tsx`
    - _Requirements: 4.7, 4.8, 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7_

  - [x] 9.2 Property test for path-traversal protection
    - **Property 25: Path-traversal protection**
    - _Requirements: 23.6_

  - [x] 9.3 Property test for IPC and service-level validation parity
    - **Property 21: IPC and service-level validation parity**
    - _Requirements: 29.1, 29.2, 29.3, 29.4_

  - [x] 9.4 Implement `useAppSound` hook around Sensory UI
    - Implement `hooks/useAppSound.ts` exposing `playTap`, `playConfirm`, `playSuccess`, `playError`, `playOpen`, `playClose`
    - Read `enable_interaction_sounds` via `useSettingsQuery`; suppress all playback when false; silently fail on load/play errors
    - Trigger only on the six events from Req 24.2 (cart add/remove, payment confirm, success, error, modal open/close)
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.6, 24.7_

  - [x] 9.5 Implement the animation system and reduced-motion handling
    - Create `utils/motion.ts` with 150–300ms presets, ease-out (entrance) / ease-in (exit), 0.98 press-scale, 1–50ms stagger, 50% modal overlay
    - Wrap animations in a `prefers-reduced-motion` guard that swaps to instantaneous state changes
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6_

  - [x] 9.6 Wire visual feedback within 100ms for every audio-bound action
    - For each of the six events in Req 24.2, dispatch a synchronous visual state change (button press, modal animation, status indicator) alongside the `playX()` call so visuals fire even when sound is disabled
    - _Requirements: 24.5, 24.7_

  - [x] 9.7 Implement empty/error state components and form-error UX
    - Build a reusable `<EmptyState/>` and `<ErrorState/>` in `components/ui`
    - Apply them to Menu, Sales, Expenses, Shifts, Events
    - Implement the universal "This field is required" inline error behavior with focus-on-first-error and live clearing
    - _Requirements: 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8_

  - [x] 9.8 Apply visual identity rules across all pages
    - Audit components so destructive actions use `btn-error`, primary actions `btn-primary`, secondary `btn-outline`/`btn-ghost`
    - Verify form labels are programmatically associated with inputs and focus indicators are visible
    - _Requirements: 25.3, 25.5, 25.6, 25.7_

  - [x] 9.9 Phase 9 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Phase 10 — Backup/restore and packaging
  - [x] 10.1 Implement Database_Service backup with timestamped file naming
    - Implement `Database_Service.backup(targetDir)` writing `nefo-YYYYMMDD-HHMMSS.db` and a 30-second timeout for ≤100 MB
    - On failure (unwritable target, low disk, interrupted copy) abort and leave the active DB unchanged
    - Wire `database.backup` IPC channel (Owner-only)
    - _Requirements: 30.1, 30.2, 30.6_

  - [x] 10.2 Property test for backup file name format
    - **Property 32: Backup file name format**
    - _Requirements: 30.1_

  - [x] 10.3 Implement Database_Service restore with safety-copy rollback
    - Implement `Database_Service.restore(srcPath)` which validates the SQLite file (magic bytes + `PRAGMA integrity_check`), takes a `nefo-pre-restore-YYYYMMDD-HHMMSS.db` safety copy, replaces the active DB, re-runs migrations, and prompts for restart
    - On migration failure after replacement, roll back to the safety copy and surface the rollback error
    - Wire `database.restore` IPC channel (Owner-only)
    - _Requirements: 30.3, 30.4, 30.5, 30.6_

  - [x] 10.4 Property test for restore migration-failure rollback
    - **Property 33: Restore migration-failure rollback**
    - Inject a migration failure after restore; assert the active DB equals the safety copy
    - _Requirements: 30.4_

  - [x] 10.5 Build Backup/Restore page
    - Build `features/backup/BackupPage.tsx` with backup target picker, restore source picker, destructive-replace confirmation, and post-restore restart prompt
    - _Requirements: 30.1, 30.3_

  - [x] 10.6 Configure electron-builder and `asarUnpack` for Prisma engines
    - Create `electron-builder.yml` per design §Build and Packaging (Win NSIS, macOS DMG, Linux AppImage)
    - Set `asarUnpack` for `@prisma/engines` and `.prisma/client/*.node`
    - Bundle migrations and the generated Prisma client
    - _Requirements: 1.10_

  - [x] 10.7 Wire programmatic `prisma migrate deploy` for production
    - In production builds, invoke migrations via `@prisma/internals` (`createMigrate({...}).applyMigrations()`) using the bundled migration engine
    - Set `process.env.DATABASE_URL` to `file:<userData>/nefo.db` before opening Prisma
    - Run `PRAGMA integrity_check` after migrations and route to the DB error screen on failure
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.10_

  - [x] 10.8 Bundle sound assets and configure CSP headers
    - Add `extraResources` for `assets/sounds`
    - Set CSP to `default-src 'self'; img-src 'self' data: file:; media-src 'self' file:; script-src 'self'; style-src 'self' 'unsafe-inline'`
    - _Requirements: 24.2, 28.4, 28.5_

  - [x] 10.9 Phase 10 checkpoint
    - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Final review — full test suite, lint, and packaged production build
  - [x] 11.1 Run lint, type-check, and the full test suite (unit + property + integration)
    - Execute `npm run lint`, `npm run typecheck`, and `npm run test -- --run`
    - Fix any failure before continuing
    - _Requirements: 29.1, 29.3_

  - [x] 11.2 Run `electron-builder` to produce a packaged production build
    - Build for the host platform; verify the resulting binary launches, applies migrations, and routes through `/booting → /setup` or `/login`
    - Confirm Prisma engines are unpacked and the bundled migrations apply on a fresh `userData` directory
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.10_

  - [x] 11.3 Final checkpoint
    - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional sub-tasks (property and integration tests). Core implementation tasks are never marked optional.
- Each leaf task references the requirements clauses it satisfies. Property-test sub-tasks additionally reference their property number from the design's "Correctness Properties" section.
- All property tests use fast-check, run a minimum of 100 iterations, and carry the tag header `// Feature: nefo-pos, Property {n}: {property_text}`.
- Checkpoints exist at the end of each phase; treat them as natural pause points.
- The design document is the authoritative source for folder structure, IPC contracts, Prisma schema, receipt format, PDF templates, and property statements — tasks do not duplicate that content.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4", "1.6", "1.7", "1.10"] },
    { "id": 3, "tasks": ["1.5", "1.8", "1.9"] },
    { "id": 4, "tasks": ["2.1", "3.1"] },
    { "id": 5, "tasks": ["2.2", "2.3", "3.2"] },
    { "id": 6, "tasks": ["2.4", "2.5", "2.6", "2.7", "3.3", "3.4"] },
    { "id": 7, "tasks": ["2.8", "2.9"] },
    { "id": 8, "tasks": ["4.1", "8.3"] },
    { "id": 9, "tasks": ["4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "8.1"] },
    { "id": 10, "tasks": ["4.8", "8.2"] },
    { "id": 11, "tasks": ["4.9", "4.10", "4.11", "4.12", "4.13", "4.14", "4.15"] },
    { "id": 12, "tasks": ["5.1", "5.2", "6.1", "6.8", "8.4"] },
    { "id": 13, "tasks": ["5.3", "5.4", "5.5", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.9", "8.5"] },
    { "id": 14, "tasks": ["5.6", "5.7", "6.10", "6.11", "6.12", "6.13", "6.14"] },
    { "id": 15, "tasks": ["7.1"] },
    { "id": 16, "tasks": ["7.2"] },
    { "id": 17, "tasks": ["7.3"] },
    { "id": 18, "tasks": ["7.4", "7.5"] },
    { "id": 19, "tasks": ["9.1", "9.4", "9.5"] },
    { "id": 20, "tasks": ["9.2", "9.3", "9.6", "9.7", "9.8"] },
    { "id": 21, "tasks": ["10.1", "10.3", "10.6", "10.7", "10.8"] },
    { "id": 22, "tasks": ["10.2", "10.4", "10.5"] },
    { "id": 23, "tasks": ["11.1"] },
    { "id": 24, "tasks": ["11.2"] }
  ]
}
```
