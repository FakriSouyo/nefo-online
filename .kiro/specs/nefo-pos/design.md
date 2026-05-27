# Design Document

## Overview

NEFO POS is a single-binary, offline-first Electron desktop application. Two processes cooperate behind a strict IPC boundary:

- **Main_Process** owns all I/O: SQLite via Prisma, the file system (image uploads, backups, PDF output), the printer subsystem, and authentication. It is the only process that can mutate persisted data.
- **Renderer_Process** is a React + TypeScript SPA built with Vite. It runs with `contextIsolation: true` and `nodeIntegration: false` (Req 28.1), and reaches the Main_Process exclusively through a typed, allow-listed `contextBridge` API exposed by a preload script (Req 28.2, 28.4, 28.5).

Every business operation that touches persisted data is implemented as a Main_Process **service**. Services are pure TypeScript classes wired together at startup; the IPC layer is a thin façade that validates payloads with Zod, looks up the active session, performs role checks, and delegates to a service method. Order creation and payment confirmation run inside a single Prisma `$transaction` per request (Req 9.6, 10.6, 11.5) so partial state never persists.

The Renderer is organized by feature folder, uses React Router for navigation, Zustand for client state (cart, session, audio), TanStack Query for server-state caching of IPC calls, and Tailwind + daisyUI with a custom `nefo` theme (Req 25). Audio feedback is a thin wrapper around Sensory UI exposed via the `useAppSound` hook (Req 24).

The design satisfies the v1 scope while leaving three extension points (payment methods, printer backends, database sync) explicitly defined for v2 (Req 31).

## Architecture

### Process Topology

```mermaid
flowchart LR
    subgraph Main["Main Process (Node.js)"]
      direction TB
      Boot[App Bootstrap<br/>app.whenReady] --> DBSvc[Database_Service<br/>Prisma + migrations]
      Boot --> IPCRouter[IPC Router<br/>Zod validation<br/>session + role guard]
      IPCRouter --> AuthSvc[Auth_Service]
      IPCRouter --> MenuSvc[Menu_Service]
      IPCRouter --> POSSvc[POS_Service]
      IPCRouter --> SalesSvc[Sales_History_Service]
      IPCRouter --> ExpenseSvc[Expense_Service]
      IPCRouter --> BookSvc[Bookkeeping_Service]
      IPCRouter --> ReportSvc[Report_Generator]
      IPCRouter --> ShiftSvc[Shift_Service]
      IPCRouter --> EventSvc[Event_Service]
      IPCRouter --> StaffSvc[Staff_Management_Service]
      IPCRouter --> PrinterSvc[Printer_Service]
      IPCRouter --> SettingsSvc[Settings_Service]
      IPCRouter --> DashSvc[Dashboard_Service]
      POSSvc -. uses .-> Cash[Cash_Payment_Handler]
      POSSvc -. uses .-> Qris[QRIS_Payment_Handler]
      AuthSvc --> DBSvc
      MenuSvc --> DBSvc
      POSSvc --> DBSvc
      SalesSvc --> DBSvc
      ExpenseSvc --> DBSvc
      BookSvc --> DBSvc
      ReportSvc --> BookSvc
      ShiftSvc --> DBSvc
      EventSvc --> DBSvc
      StaffSvc --> DBSvc
      SettingsSvc --> DBSvc
      DashSvc --> DBSvc
      PrinterSvc --> SettingsSvc
    end

    subgraph Preload["Preload (isolated world)"]
      Bridge[contextBridge.exposeInMainWorld&#40;'nefo', api&#41;<br/>allow-listed channels]
    end

    subgraph Renderer["Renderer Process (Chromium)"]
      direction TB
      Router[React Router]
      Pages[Feature Pages]
      Stores[Zustand stores<br/>session, cart, audio]
      Query[TanStack Query]
      Audio[useAppSound &rarr; Sensory UI]
      Router --> Pages
      Pages --> Stores
      Pages --> Query
      Pages --> Audio
    end

    Renderer -- "window.nefo.*" --> Bridge
    Bridge -- "ipcRenderer.invoke / on" --> IPCRouter
```

Key invariants from this topology:

- The Renderer cannot reach Prisma, `fs`, or the printer (Req 28.4, 28.5, 31.4). Every dotted-line dependency in the diagram crosses through `IPC Router`.
- `contextBridge` is the only thing the Renderer sees on `window`. The preload validates that the channel name is in a static allow-list before forwarding (Req 28.2, 28.3).
- Database, printer, and payment-method dependencies are injected into services through interfaces. Replacing the implementation of any of them does not touch the Renderer (Req 31.1, 31.2, 31.3).

### Startup Sequence

```mermaid
sequenceDiagram
    participant OS
    participant Main
    participant DB as Database_Service
    participant Win as BrowserWindow
    participant R as Renderer

    OS->>Main: launch
    Main->>Win: create with show:false, contextIsolation:true, nodeIntegration:false
    Main->>R: load #/booting (loading screen)
    Main->>DB: open(appDataPath/nefo.db)
    alt file missing
        DB->>DB: create empty file
    end
    DB->>DB: prisma migrate deploy
    alt migration ok
        DB-->>Main: ready
        Main->>R: ipc 'app.ready' -> route to /login or /setup
    else migration fails
        DB-->>Main: error
        Main->>R: route to /db-error with {reason, retry, quit}
    end
    Win->>Win: show()
```

This sequence satisfies Req 1.1–1.9: no outbound network call, the loading indicator is rendered from the bundled JS without any IPC, and `app.ready` is only emitted after migrations complete.

## Folder Structure

```
nefo-pos/
├── electron-builder.yml
├── package.json
├── tsconfig.json
├── vite.config.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
└── src/
    ├── main/                    # Main_Process
    │   ├── index.ts             # app bootstrap, BrowserWindow, ready gating
    │   ├── ipc/
    │   │   ├── router.ts        # central registry of channels -> handlers
    │   │   ├── guard.ts         # role + session checks
    │   │   ├── envelope.ts      # IpcResult<T> wrapping
    │   │   └── schemas.ts       # Zod schemas keyed by channel
    │   ├── db/
    │   │   ├── client.ts        # PrismaClient singleton
    │   │   ├── migrate.ts       # prisma migrate deploy + integrity check
    │   │   └── paths.ts         # appData paths for db, images, backups
    │   ├── services/
    │   │   ├── auth.service.ts
    │   │   ├── menu.service.ts
    │   │   ├── category.service.ts
    │   │   ├── pos.service.ts
    │   │   ├── payment/
    │   │   │   ├── PaymentMethod.ts        # interface (Req 31.1)
    │   │   │   ├── cash.handler.ts
    │   │   │   ├── qris.handler.ts
    │   │   │   └── registry.ts             # method registry
    │   │   ├── sales.service.ts
    │   │   ├── expense.service.ts
    │   │   ├── bookkeeping.service.ts
    │   │   ├── report.service.ts
    │   │   ├── shift.service.ts
    │   │   ├── event.service.ts
    │   │   ├── staff.service.ts
    │   │   ├── settings.service.ts
    │   │   ├── dashboard.service.ts
    │   │   └── printer/
    │   │       ├── PrinterBackend.ts       # interface (Req 31.3)
    │   │       ├── escpos.backend.ts
    │   │       ├── electronPosPrinter.backend.ts
    │   │       ├── webcontents.backend.ts
    │   │       ├── receipt.formatter.ts    # 32/48-char layouts
    │   │       └── printer.service.ts
    │   ├── pdf/
    │   │   ├── pdf.service.ts              # wraps pdf-lib
    │   │   └── templates/
    │   │       ├── daily.template.ts
    │   │       ├── weekly.template.ts
    │   │       ├── monthly.template.ts
    │   │       ├── sales.template.ts
    │   │       ├── expense.template.ts
    │   │       ├── profitLoss.template.ts
    │   │       └── shift.template.ts
    │   ├── security/
    │   │   ├── password.ts                 # argon2 wrappers
    │   │   ├── session.ts                  # in-memory session
    │   │   └── pathGuard.ts                # path-traversal protection (Req 23.6)
    │   └── extensibility/
    │       └── DatabaseSyncAdapter.ts      # placeholder (Req 31.2)
    │
    ├── preload/
    │   └── index.ts             # contextBridge exposure (Req 28.1)
    │
    ├── renderer/                # Renderer_Process (React)
    │   ├── index.html
    │   ├── main.tsx             # React root + Router + QueryClient
    │   ├── App.tsx
    │   ├── routes.tsx
    │   ├── layouts/
    │   │   ├── AppLayout.tsx    # sidebar + topbar shell
    │   │   ├── AuthLayout.tsx
    │   │   └── ErrorLayout.tsx
    │   ├── components/
    │   │   ├── ui/              # daisyUI wrappers (Button, Modal, EmptyState)
    │   │   ├── Sidebar.tsx
    │   │   ├── Topbar.tsx
    │   │   └── ConfirmDialog.tsx
    │   ├── features/
    │   │   ├── setup/           # Initial_Setup_Flow page (Req 2)
    │   │   ├── auth/            # Login page (Req 3)
    │   │   ├── dashboard/       # Dashboard page (Req 20)
    │   │   ├── pos/             # POS page + cart (Req 7, 8, 10, 11)
    │   │   ├── menu/            # Menu + Category management (Req 6)
    │   │   ├── sales/           # Sales history + detail (Req 12)
    │   │   ├── expenses/        # Expenses (Req 14)
    │   │   ├── bookkeeping/     # Bookkeeping (Req 16)
    │   │   ├── reports/         # PDF report dialog (Req 17)
    │   │   ├── shifts/          # Shifts + My Shift (Req 18)
    │   │   ├── events/          # Events (Req 19)
    │   │   ├── staff/           # Staff management (Req 5)
    │   │   ├── printer/         # Printer settings (Req 21)
    │   │   ├── settings/        # App settings (Req 23)
    │   │   └── backup/          # Backup/Restore (Req 30)
    │   ├── hooks/
    │   │   ├── useAuth.ts
    │   │   ├── useCart.ts
    │   │   ├── useIpc.ts        # typed wrapper around window.nefo.*
    │   │   └── useAppSound.ts   # Sensory UI wrapper (Req 24)
    │   ├── store/
    │   │   ├── session.store.ts
    │   │   ├── cart.store.ts
    │   │   └── audio.store.ts
    │   ├── styles/
    │   │   ├── tailwind.css
    │   │   └── nefo-theme.ts    # daisyUI plugin theme (Req 25.1)
    │   └── utils/
    │       ├── format.ts        # currency, date formatters
    │       └── motion.ts        # 150-300ms spring presets (Req 26)
    │
    └── shared/                  # contracts shared by main + renderer
        ├── ipc/
        │   ├── channels.ts      # const tuple of allow-listed channel names
        │   └── contracts.ts     # request/response types per channel
        ├── domain/
        │   ├── enums.ts         # Role, OrderStatus, PaymentMethod, ExpenseCategory
        │   ├── money.ts         # Decimal helpers
        │   └── types.ts         # Order, OrderItem, Payment, etc.
        └── result.ts            # IpcResult<T>
```

The Renderer never imports from `src/main` or `src/preload`. The Main never imports from `src/renderer`. Both sides import freely from `src/shared`. This is enforced with TypeScript project references and an ESLint `no-restricted-imports` rule.

## Components and Interfaces

### IPC Boundary (Req 28)

The preload script builds a single object on `window.nefo` whose keys are the allow-listed channels (Req 28.2). Each call returns `Promise<IpcResult<T>>`:

```ts
// src/shared/result.ts
export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; field?: string } };

export type ErrorCode =
  | 'VALIDATION'        // Req 29.2, 29.4
  | 'PERMISSION'        // Req 4.3, 5.x, 14.8, 17.6, 20.6, 30.6
  | 'NOT_FOUND'
  | 'CONFLICT'          // unique constraint, dup username, etc.
  | 'INVALID_STATE'     // Req 13.3, 12.8
  | 'IO'                // disk, printer, file
  | 'TIMEOUT'           // Req 22.7, 30.1
  | 'UNKNOWN_CHANNEL'   // Req 28.3
  | 'INTERNAL';
```

```ts
// src/preload/index.ts (sketch)
import { contextBridge, ipcRenderer } from 'electron';
import { ALLOWED_CHANNELS } from '../shared/ipc/channels';

const api: Record<string, (payload: unknown) => Promise<unknown>> = {};
for (const ch of ALLOWED_CHANNELS) {
  api[ch] = (payload) => ipcRenderer.invoke(ch, payload);
}
contextBridge.exposeInMainWorld('nefo', Object.freeze(api));
```

In the Main process, `ipc/router.ts` registers exactly the same channel names with `ipcMain.handle`. Any name not in `ALLOWED_CHANNELS` is rejected with `UNKNOWN_CHANNEL` (Req 28.3). For each call the router:

1. Looks up the Zod schema in `schemas.ts` and parses the payload (Req 29.1, 29.2).
2. Resolves the active session from `security/session.ts`.
3. Applies the channel's role guard from a static `RoleMatrix` (Req 4.1, 4.2, 4.3).
4. Delegates to the bound service method, which re-validates with the same Zod schema (Req 29.3, 29.4).
5. Wraps the return value in `IpcResult<T>` and serializes it.

### Service Catalogue

Every service is a class with a private `db: PrismaClient` and a private `now()` clock (so tests can inject a fixed time).

| Service | Responsibility | Key methods | Tx boundary |
|---|---|---|---|
| **Database_Service** | Open/create SQLite, run migrations, perform backup/restore (Req 1, 30) | `init()`, `backup(targetPath)`, `restore(srcPath)`, `integrityCheck()` | Restore wraps copy + migrate; rolls back to safety copy on failure (Req 30.4) |
| **Auth_Service** | Initial owner creation, login, logout, session lookup (Req 2, 3) | `createInitialOwner`, `login`, `logout`, `getSession` | Single insert |
| **Staff_Management_Service** | Owner-only staff CRUD + reset password + deactivate (Req 5) | `createStaff`, `updateStaff`, `resetPassword`, `deactivate`, `delete`, `list` | Per-mutation |
| **Menu_Service** + **Category_Service** | Menu and Category CRUD with snapshot-safety (Req 6) | `createCategory`/`updateCategory`/`deleteCategory`/`listCategories`, `createMenu`/`updateMenu`/`deactivateMenu`/`deleteMenu`/`listMenus` | Per-mutation; image write + DB row in same tx |
| **POS_Service** | `createOrderWithPayment` — single transactional entry point used by both payment handlers (Req 9, 10.6, 11.5) | `createOrderWithPayment(input, paymentMethod)` | One `$transaction` covering Order, OrderItems, Payment |
| **Cash_Payment_Handler** | Validates cash, computes change, calls POS_Service (Req 10) | `confirm(cart, cashReceived)` | Delegates to POS_Service tx |
| **QRIS_Payment_Handler** | Validates note, displays image, calls POS_Service (Req 11) | `confirm(cart, qrisReferenceNote)` | Delegates to POS_Service tx |
| **Sales_History_Service** | List, detail, cancel, refund, status transitions (Req 12, 13) | `list(filters)`, `detail(id)`, `cancel(id)`, `refund(id)` | Per status change |
| **Expense_Service** | Owner-only expense CRUD (Req 14) | `create`, `update`, `delete`, `list` | Per-mutation |
| **Bookkeeping_Service** | Period aggregation, the canonical math (Req 15, 16) | `aggregate(period)` | Read-only |
| **Report_Generator** | Owner-only PDF rendering using Bookkeeping math (Req 17) | `generatePdf(reportType, period, savePath)` | Read aggregates, write file |
| **Shift_Service** | Shift CRUD with role-aware listing (Req 18) | `create`, `update`, `delete`, `list(filters, session)` | Per-mutation |
| **Event_Service** | Event CRUD; staff read-only (Req 19) | `create`, `update`, `delete`, `list` | Per-mutation |
| **Settings_Service** | Read/write `app_settings`, image upload, path-traversal guard (Req 21, 23) | `get`, `update`, `setQrisImage`, `getSoundSetting` | Per-mutation |
| **Dashboard_Service** | Owner-only metrics + chart data (Req 20) | `get()` | Read-only |
| **Printer_Service** | List printers, format receipt, send to backend, test print (Req 21, 22) | `list`, `test`, `printReceipt(orderId, copies?)` | n/a |
| **PrinterBackend** (interface, Req 31.3) | Physical print abstraction | `printRaw(bytes, printerName, paperSize)` | n/a |
| **PaymentMethod** (interface, Req 31.1) | Future-proof payment registration | `id`, `validate(input)`, `buildPaymentRecord(orderId, input)` | n/a |
| **DatabaseSyncAdapter** (placeholder, Req 31.2) | Future remote sync | `syncOutbound`, `syncInbound` | n/a |

## Data Models

### Prisma Schema (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL") // resolved at runtime to file:<appDataPath>/nefo.db
}

enum Role {
  OWNER
  STAFF
}

enum OrderStatus {
  PAID
  CANCELLED
  REFUNDED
}

enum PaymentMethod {
  CASH
  QRIS
}

enum ExpenseCategory {
  SALARY
  INGREDIENTS
  MAINTENANCE
  ELECTRICITY
  WATER
  RENT
  EVENT
  OTHER
}

model User {
  id            String    @id @default(cuid())
  username      String    @unique
  display_name  String?
  password_hash String
  role          Role
  active        Boolean   @default(true)
  created_at    DateTime  @default(now())
  updated_at    DateTime  @updatedAt

  orders        Order[]   @relation("CashierOrders")
  shifts        Shift[]
  cancelledOrders Order[] @relation("CancelledByUser")
  refundedOrders  Order[] @relation("RefundedByUser")
  confirmedPayments Payment[] @relation("ConfirmedByUser")

  @@index([username])
  @@map("users")
}

model MenuCategory {
  id         String     @id @default(cuid())
  name       String     @unique
  sort_order Int        @default(0)
  created_at DateTime   @default(now())
  updated_at DateTime   @updatedAt

  items      MenuItem[]

  @@map("menu_categories")
}

model MenuItem {
  id           String       @id @default(cuid())
  name         String
  price        Decimal      // 12,2 — enforced by app validation 0..999_999_999.99
  category_id  String
  image_path   String?      // relative to appData
  active       Boolean      @default(true)
  created_at   DateTime     @default(now())
  updated_at   DateTime     @updatedAt

  category     MenuCategory @relation(fields: [category_id], references: [id])
  order_items  OrderItem[]

  @@index([category_id])
  @@index([name])
  @@map("menu_items")
}

model Order {
  id              String       @id @default(cuid())
  order_number    String       @unique
  cashier_id      String
  status          OrderStatus  @default(PAID)
  subtotal        Decimal
  discount        Decimal      @default(0)
  final_price     Decimal
  payment_method  PaymentMethod
  created_at      DateTime     @default(now())

  // audit fields for cancel / refund (extensions over the original prompt)
  cancelled_by    String?
  cancelled_at    DateTime?
  refunded_by     String?
  refunded_at     DateTime?

  cashier         User         @relation("CashierOrders", fields: [cashier_id], references: [id])
  cancelledByUser User?        @relation("CancelledByUser", fields: [cancelled_by], references: [id])
  refundedByUser  User?        @relation("RefundedByUser", fields: [refunded_by], references: [id])

  items           OrderItem[]
  payment         Payment?

  @@index([created_at])
  @@index([cashier_id])
  @@index([status])
  @@map("orders")
}

model OrderItem {
  id                  String  @id @default(cuid())
  order_id            String
  menu_item_id        String
  menu_name_snapshot  String   // Req 9.2 — frozen at sale time
  price_snapshot      Decimal  // Req 9.2 — frozen at sale time
  quantity            Int
  note                String?  // up to 200 chars (Req 7.7)

  order               Order    @relation(fields: [order_id], references: [id], onDelete: Cascade)
  menu_item           MenuItem @relation(fields: [menu_item_id], references: [id])

  @@index([order_id])
  @@index([menu_item_id])
  @@map("order_items")
}

model Payment {
  id                  String        @id @default(cuid())
  order_id            String        @unique
  method              PaymentMethod
  cash_received       Decimal?
  change_amount       Decimal?
  qris_reference_note String?
  confirmed_by        String
  confirmed_at        DateTime      @default(now())

  order        Order @relation(fields: [order_id], references: [id], onDelete: Cascade)
  confirmedBy  User  @relation("ConfirmedByUser", fields: [confirmed_by], references: [id])

  @@map("payments")
}

model Expense {
  id          String          @id @default(cuid())
  category    ExpenseCategory
  amount      Decimal
  date        DateTime
  note        String?
  created_at  DateTime        @default(now())
  updated_at  DateTime        @updatedAt

  @@index([date])
  @@index([category])
  @@map("expenses")
}

model Shift {
  id         String   @id @default(cuid())
  user_id    String
  date       DateTime
  start_time String   // "HH:mm"
  end_time   String   // "HH:mm"
  note       String?
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  user       User     @relation(fields: [user_id], references: [id])

  @@index([user_id, date])
  @@map("shifts")
}

model CafeEvent {
  id          String   @id @default(cuid())
  title       String
  date        DateTime
  description String?
  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  @@index([date])
  @@map("cafe_events")
}

model AppSettings {
  id                       Int     @id @default(1) // singleton row
  cafe_name                String  @default("NEFO Cafe")
  cafe_address             String  @default("")
  cafe_phone               String  @default("")
  qris_image_path          String?
  default_printer_name     String?
  receipt_paper_size       String  @default("80mm") // "58mm" | "80mm"
  auto_print_after_payment Boolean @default(true)
  receipt_copy_count       Int     @default(1)
  enable_interaction_sounds Boolean @default(true)  // Req 24, Sound_Setting
  updated_at               DateTime @updatedAt

  @@map("app_settings")
}
```

Notes on the schema:

- `orders.cancelled_by/at` and `refunded_by/at` provide an audit trail required by Req 12.6 and 12.7. They are nullable because most Orders never transition out of `PAID`.
- `app_settings.enable_interaction_sounds` is the on-disk home of `Sound_Setting` (Req 24). It is readable by any session (Req 4.8) and writable by Owner only (Req 4.7).
- `OrderItem.menu_name_snapshot` and `price_snapshot` are required (non-null) — without them Req 9.5 cannot be guaranteed.
- All money uses Prisma `Decimal` so we never carry binary-float drift across totals.
- `MenuItem.name` is intentionally not unique — a deactivated item can coexist with a new active one of the same name.
- `MenuCategory.name` is unique case-insensitive at the application layer (Req 6.2); Prisma's SQLite provider handles `@unique` case-insensitively only with collation, so the service performs a `findFirst({ where: { name: { equals: ..., mode: 'insensitive' } } })` check before insert.

### Domain Types in `src/shared/domain/types.ts`

```ts
export type SessionInfo = { userId: string; username: string; role: 'OWNER' | 'STAFF' };

export type CartEntry = {
  menuItemId: string;
  menuName: string;        // copied at add-time, used for display
  unitPrice: string;       // Decimal as string — frozen at add-time (Req 8.1)
  quantity: number;        // 1..999 (Req 7.11)
  note?: string;           // up to 200 chars (Req 7.7)
};

export type CartSnapshot = {
  entries: CartEntry[];
  discount: string;        // Decimal as string, default "0"
  subtotal: string;        // derived
  finalPrice: string;      // derived, >= 0 (Req 8.4)
};
```



## IPC Channel Contracts

All channels are listed in Req 28.2. Each is registered with a Zod schema (validation, Req 29) and a role guard (`OWNER`, `STAFF`, `ANY`, `OWNER_OR_SETUP`). The table below captures the full surface; types are in `src/shared/ipc/contracts.ts`.

| Channel | Role | Service.method | Request | Response (data) |
|---|---|---|---|---|
| `setup.createOwner` | OWNER_OR_SETUP* | Auth_Service.createInitialOwner | `{ username: string, password: string }` | `{ user: SessionInfo }` |
| `auth.login` | ANY | Auth_Service.login | `{ username: string, password: string }` | `{ session: SessionInfo }` |
| `auth.logout` | ANY | Auth_Service.logout | `{}` | `{}` |
| `auth.getSession` | ANY | Auth_Service.getSession | `{}` | `{ session: SessionInfo \| null }` |
| `menu.create` | OWNER | Menu_Service.createMenu | `{ name, price, categoryId, imagePath? }` | `{ menu: MenuItem }` |
| `menu.update` | OWNER | Menu_Service.updateMenu | `{ id, patch: Partial<MenuItem> }` | `{ menu: MenuItem }` |
| `menu.delete` | OWNER | Menu_Service.deleteMenu | `{ id, mode: 'deactivate' \| 'hardDelete' }` | `{ id }` |
| `menu.list` | ANY | Menu_Service.listMenus | `{ categoryId?, search?, includeInactive? }` | `{ menus: MenuItem[] }` |
| `category.create` | OWNER | Category_Service.create | `{ name, sortOrder? }` | `{ category }` |
| `category.update` | OWNER | Category_Service.update | `{ id, patch }` | `{ category }` |
| `category.delete` | OWNER | Category_Service.delete | `{ id }` | `{ id }` |
| `category.list` | ANY | Category_Service.list | `{}` | `{ categories: MenuCategory[] }` |
| `order.create` | ANY | POS_Service.createOrderWithPayment | `{ cart: CartSnapshot, payment: PaymentInput }` | `{ order, orderItems, payment }` |
| `payment.confirmCash` | ANY | Cash_Payment_Handler.confirm | `{ cart: CartSnapshot, cashReceived: string }` | `{ order, orderItems, payment }` |
| `payment.confirmQris` | ANY | QRIS_Payment_Handler.confirm | `{ cart: CartSnapshot, qrisReferenceNote?: string }` | `{ order, orderItems, payment }` |
| `report.generatePdf` | OWNER | Report_Generator.generatePdf | `{ reportType, period, savePath }` | `{ filePath }` |
| `printer.list` | OWNER | Printer_Service.list | `{}` | `{ printers: { name: string, isDefault: boolean }[] }` |
| `printer.test` | OWNER | Printer_Service.test | `{}` | `{}` |
| `printer.printReceipt` | ANY | Printer_Service.printReceipt | `{ orderId, copies?: number }` | `{}` |
| `expense.create` | OWNER | Expense_Service.create | `{ category, amount, date, note? }` | `{ expense }` |
| `expense.update` | OWNER | Expense_Service.update | `{ id, patch }` | `{ expense }` |
| `expense.delete` | OWNER | Expense_Service.delete | `{ id }` | `{ id }` |
| `expense.list` | OWNER | Expense_Service.list | `{ from?, to?, category? }` | `{ expenses: Expense[] }` |
| `shift.create` | OWNER | Shift_Service.create | `{ userId, date, startTime, endTime, note? }` | `{ shift }` |
| `shift.update` | OWNER | Shift_Service.update | `{ id, patch }` | `{ shift }` |
| `shift.delete` | OWNER | Shift_Service.delete | `{ id }` | `{ id }` |
| `shift.list` | ANY | Shift_Service.list | `{ scope: 'mine' \| 'all', period }` | `{ shifts: Shift[] }` |
| `event.create` | OWNER | Event_Service.create | `{ title, date, description? }` | `{ event }` |
| `event.update` | OWNER | Event_Service.update | `{ id, patch }` | `{ event }` |
| `event.delete` | OWNER | Event_Service.delete | `{ id }` | `{ id }` |
| `event.list` | ANY | Event_Service.list | `{}` | `{ events: CafeEvent[] }` |
| `staff.create` | OWNER | Staff_Management_Service.createStaff | `{ username, password, displayName? }` | `{ user: PublicUser }` |
| `staff.update` | OWNER | Staff_Management_Service.updateStaff | `{ id, patch: { username?, displayName? } }` | `{ user }` |
| `staff.resetPassword` | OWNER | Staff_Management_Service.resetPassword | `{ id, password }` | `{}` |
| `staff.deactivate` | OWNER | Staff_Management_Service.deactivate | `{ id }` | `{}` |
| `staff.list` | OWNER | Staff_Management_Service.list | `{}` | `{ users: PublicUser[] }` |
| `settings.get` | ANY** | Settings_Service.get | `{ keys?: SettingsKey[] }` | `{ settings: Partial<AppSettings> }` |
| `settings.update` | OWNER | Settings_Service.update | `{ patch: Partial<AppSettings>, qrisImageBytes?: Uint8Array }` | `{ settings }` |
| `dashboard.get` | OWNER | Dashboard_Service.get | `{}` | `{ metrics, charts }` |
| `bookkeeping.get` | OWNER | Bookkeeping_Service.aggregate | `{ period }` | `{ totals, byCategory, byMenu }` |
| `sales.list` | ANY | Sales_History_Service.list | `{ from?, to?, paymentMethod?, cashierId?, search? }` | `{ orders: OrderListItem[] }` |
| `sales.detail` | ANY | Sales_History_Service.detail | `{ id }` | `{ order, items, payment }` |
| `sales.cancel` | OWNER | Sales_History_Service.cancel | `{ id }` | `{ order }` |
| `sales.refund` | OWNER | Sales_History_Service.refund | `{ id }` | `{ order }` |
| `database.backup` | OWNER | Database_Service.backup | `{ targetDir }` | `{ filePath }` |
| `database.restore` | OWNER | Database_Service.restore | `{ srcPath }` | `{ requiresRestart: true }` |

\* `setup.createOwner` is allowed only when zero Owners exist (Req 2.1). After the first Owner is created, subsequent calls return a `PERMISSION` error.

\** `settings.get` allows `ANY` because Audio_Service must read `enable_interaction_sounds` for Staff sessions (Req 4.8). The service filters the response to only return keys the caller is allowed to read; Staff sessions get only `{ enable_interaction_sounds, cafe_name }` (cafe name needed for receipts they trigger via reprint).

## Order Creation and Payment Flow

The original prompt left ambiguity over whether order creation and payment confirmation are separate IPC roundtrips. **Resolution**: the renderer never calls a bare `order.create`. Both `payment.confirmCash` and `payment.confirmQris` route into a single `POS_Service.createOrderWithPayment(cart, paymentInput)` which is the only place that opens a Prisma transaction touching `Order`, `OrderItem`, and `Payment`. This makes Req 9.6 + 10.6 + 11.5 (atomicity across all three rows) a single code path with one set of tests.

The `order.create` channel is kept in the allow-list for the future case where a payment method delegates persistence (e.g., a streaming gateway with async confirmation), but in v1 it returns a `PERMISSION` error if invoked directly.

```mermaid
sequenceDiagram
    participant UI as POS Page
    participant IPC as IPC Router
    participant Cash as Cash_Payment_Handler
    participant POS as POS_Service
    participant DB as Prisma ($transaction)
    participant Print as Printer_Service

    UI->>IPC: payment.confirmCash {cart, cashReceived}
    IPC->>IPC: zod validate + role guard (ANY)
    IPC->>Cash: confirm(cart, cashReceived, session)
    Cash->>Cash: re-validate cashReceived, compute change
    alt cashReceived < final_price
      Cash-->>UI: {ok:false, code:'VALIDATION', field:'cashReceived'}
    else valid
      Cash->>POS: createOrderWithPayment({cart, session, paymentMethod:CASH, cashReceived, change})
      POS->>DB: $transaction begin
      POS->>DB: insert Order (status=PAID)
      POS->>DB: insert OrderItem[] with snapshots
      POS->>DB: insert Payment(method=CASH, change_amount)
      DB-->>POS: commit
      POS-->>Cash: {order, items, payment}
      Cash-->>UI: {ok:true, data}
      opt auto_print_after_payment == true
        UI->>IPC: printer.printReceipt {orderId}
        IPC->>Print: printReceipt
        Print-->>UI: ok / error
      end
    end
```

QRIS follows the identical shape — `QRIS_Payment_Handler.confirm` validates `qrisReferenceNote` length, ensures `qris_image_path` is readable (Req 11.2 is enforced before the confirm screen renders), then calls the same `POS_Service.createOrderWithPayment` with `paymentMethod: 'QRIS'`. There is exactly one transactional method for order persistence, parameterized by a `PaymentMethod` strategy (Req 31.1).

`POS_Service.createOrderWithPayment` (sketch):

```ts
async createOrderWithPayment(input: CreateOrderInput): Promise<CreateOrderResult> {
  // 1. Re-validate cart math (Req 29.3): subtotal, finalPrice, snapshot prices
  this.assertCartConsistent(input.cart);

  // 2. Resolve payment strategy from registry (Req 31.1)
  const strategy = this.payments.get(input.paymentMethod);
  strategy.validate(input);

  // 3. Single transaction (Req 9.6, 10.6, 11.5)
  return this.db.$transaction(async (tx) => {
    const orderNumber = await this.allocateOrderNumber(tx); // unique (Req 9.4)
    const order = await tx.order.create({
      data: {
        order_number: orderNumber,
        cashier_id: input.session.userId,
        status: 'PAID',
        subtotal: input.cart.subtotal,
        discount: input.cart.discount,
        final_price: input.cart.finalPrice,
        payment_method: input.paymentMethod,
      },
    });
    const items = await Promise.all(
      input.cart.entries.map((e) =>
        tx.orderItem.create({
          data: {
            order_id: order.id,
            menu_item_id: e.menuItemId,
            menu_name_snapshot: e.menuName,   // Req 9.2
            price_snapshot: e.unitPrice,      // Req 9.2
            quantity: e.quantity,
            note: e.note ?? null,
          },
        })
      )
    );
    const payment = await tx.payment.create({
      data: strategy.buildPaymentRecord(order.id, input),
    });

    // 4. Post-tx invariant assertion (defense in depth, Req 9.3)
    this.assertOrderInvariant(order, items);
    return { order, items, payment };
  });
}
```

`allocateOrderNumber` uses a format of `YYYYMMDD-NNNN` where `NNNN` is a counter scoped to the date, computed inside the transaction with a row-level lock simulated by `SELECT ... ORDER BY created_at DESC LIMIT 1` followed by an `INSERT` collision retry capped at 5 attempts. SQLite serializes writes, so this is safe in single-process Electron.

## Renderer Architecture

### Routing

```ts
// src/renderer/routes.tsx
const routes = createBrowserRouter([
  { path: '/booting', element: <BootingScreen /> },
  { path: '/db-error', element: <DbErrorScreen /> },
  { path: '/setup', element: <InitialSetupPage />, loader: requireNoOwner },
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppLayout />,                    // sidebar + topbar shell
    loader: requireSession,
    children: [
      { path: '/', element: <Navigate to="/pos" /> },
      { path: '/dashboard', element: <DashboardPage />, loader: requireOwner },
      { path: '/pos', element: <PosPage /> },                    // ANY
      { path: '/menu', element: <MenuPage />, loader: requireOwner },
      { path: '/categories', element: <CategoryPage />, loader: requireOwner },
      { path: '/sales', element: <SalesHistoryPage /> },         // role-aware filter
      { path: '/expenses', element: <ExpensesPage />, loader: requireOwner },
      { path: '/bookkeeping', element: <BookkeepingPage />, loader: requireOwner },
      { path: '/reports', element: <ReportsPage />, loader: requireOwner },
      { path: '/shifts', element: <ShiftsPage /> },              // role-aware
      { path: '/events', element: <EventsPage /> },
      { path: '/staff', element: <StaffPage />, loader: requireOwner },
      { path: '/printer', element: <PrinterSettingsPage />, loader: requireOwner },
      { path: '/settings', element: <SettingsPage />, loader: requireOwner },
      { path: '/backup', element: <BackupPage />, loader: requireOwner },
    ],
  },
  { path: '*', element: <Navigate to="/pos" /> },                // Req 4.2 redirect
]);
```

`requireOwner` reads `session.role` from the Zustand `session.store`; if it is `STAFF`, it redirects to `/pos`. The Sidebar component reads the same store and hides Owner-only entries (Req 4.1, 4.2).

### Layout Shell

`AppLayout` renders a left sidebar (logo, role-filtered nav links, logout) and a top bar (cafe name, current user, sound toggle for the active session if Owner). The main pane is the routed outlet. Sidebar items are emitted from a single `NAV_ITEMS` table with a `roles` field, which is the same table consulted by `requireOwner` — so navigation visibility and access control cannot drift apart.

### State Management

Zustand for client-only state (cart, session, audio enabled flag, modal stack). TanStack Query for server-state caching. This split avoids two parallel sources of truth: anything that lives in the database is fetched and cached by Query; anything ephemeral lives in a Zustand store.

```ts
// src/renderer/store/cart.store.ts
type CartState = {
  entries: CartEntry[];
  discount: string;
  add: (m: MenuItem) => void;
  inc: (menuItemId: string) => void;
  dec: (menuItemId: string) => void;
  remove: (menuItemId: string) => void;
  setNote: (menuItemId: string, note: string) => void;
  setDiscount: (discount: string) => Result<void>;
  clear: () => void;
  // derived:
  subtotal: () => string;
  finalPrice: () => string;
};
```

The cart store is the single source of truth for the in-memory Cart described in the requirements glossary. Its mutators are pure functions of (current state, command) — making the cart command-sequence property tests trivial to author.

### Hooks

- `useAuth()` — exposes `session`, `login`, `logout`, `isOwner`, `isStaff`. Wraps `auth.login`/`auth.logout`/`auth.getSession`.
- `useCart()` — selector hook over the cart store.
- `useIpc()` — typed wrapper that calls `window.nefo[channel](payload)` with full request/response inference; throws toasts on `IpcResult.ok === false` unless the caller passes `{ swallow: true }`.
- `useAppSound()` — Sensory UI wrapper described under "Audio Service Architecture" below.

## POS Cart State Model

Per Req 8.1, the cart entry's `unitPrice` is a **frozen snapshot** of the menu item price at the moment the entry was added; it is never re-read from the menu source.

```ts
// shared/domain/types.ts (full)
export type CartEntry = {
  menuItemId: string;
  menuName: string;        // copied for display only
  unitPrice: string;       // Decimal string, frozen at add-time (Req 8.1)
  quantity: number;        // 1..999 (Req 7.11)
  note?: string;           // up to 200 chars (Req 7.7)
};

export type Cart = {
  entries: CartEntry[];
  discount: string;        // Decimal string, default "0"
};
```

Behavioral rules:

- `add(menuItem)` looks for an existing entry by `menuItemId`. If found, increment quantity (Req 7.2). If not, push a fresh entry with `unitPrice = menuItem.price` snapshotted at this instant (Req 7.1, 8.1).
- `inc/dec` mutate quantity by ±1; `dec` to 0 removes (Req 7.4, 7.5). `inc` past 999 is rejected (Req 7.11).
- `setDiscount(d)` validates `0 <= d <= subtotal` (Req 7.8–7.10). On rejection, the previous discount value is preserved.
- `subtotal = sum(entry.qty * entry.unitPrice)` (Req 8.2).
- `finalPrice = max(subtotal - discount, 0)` (Req 8.3, 8.4); the `max` is defensive — service-layer validation already guarantees `discount <= subtotal`, but the cart never returns a negative finalPrice even mid-edit.
- All derivations are computed eagerly inside the Zustand reducer so the next render sees consistent values (Req 8.5).

When the cashier confirms checkout, the renderer sends a `CartSnapshot = { entries, discount, subtotal, finalPrice }` over IPC. The Main process re-validates the snapshot — recomputes subtotal/finalPrice from `entries + discount` and rejects with `VALIDATION` if they don't match — preventing a tampered renderer from forcing a bad total.

## Receipt Format Spec

Two paper sizes. Width is the maximum number of monospaced characters per line (Req 22.6).

| Paper | Chars/line | Use |
|---|---|---|
| 58mm | 32 | Compact thermal printers |
| 80mm | 48 | Standard thermal printers |

The receipt formatter emits a sequence of layout primitives (line, kv, divider, item, total, qr-text). Each primitive is rendered into a fixed-width string, then the whole receipt is converted to ESC/POS bytes in `escpos.backend.ts` or to plain text + HTML for `webContents.print` and `electron-pos-printer`.

### Layout (80mm shown; 58mm uses the same template, narrower)

```
        NEFO Cafe                      <- centered, bold, double-height
   Jl. Contoh No. 1, Kota                <- centered
        +62 812 0000 0000               <- centered
================================================
Order #  20251020-0042
Cashier  rina
Date     20 Oct 2025 14:32
================================================
Espresso              x2
                       25,000  50,000
Croissant             x1
  *no butter*
                       18,000  18,000
------------------------------------------------
Subtotal                       68,000
Discount                       -5,000
TOTAL                          63,000
================================================
Payment    CASH
Cash         70,000
Change         7,000
================================================
        Terima kasih, sampai jumpa!
```

For QRIS payments the Payment block becomes:

```
Payment    QRIS
Status     Confirmed
Note       trx-ref-1234              <- if provided, otherwise omitted
```

### ESC/POS Command Structure

The `escpos.backend.ts` builds a byte buffer with the standard ESC/POS commands:

| Purpose | Bytes |
|---|---|
| Initialize | `ESC @` (0x1b 0x40) |
| Centered text | `ESC a 0x01` |
| Left aligned | `ESC a 0x00` |
| Bold on / off | `ESC E 0x01` / `ESC E 0x00` |
| Double height + width | `GS ! 0x11` then `GS ! 0x00` to reset |
| Line feed | `LF` (0x0a) |
| Cut paper | `GS V 0x42 0x00` |

The formatter emits a single `Uint8Array` and the backend writes it to the configured printer via `node-thermal-printer` (its USB/network backend) or `electron-pos-printer` for printers that expose a CUPS / Windows spooler driver. The backend is selected via `PrinterBackend` (Req 31.3) — defaulting to `escpos.backend.ts` for raw thermal devices and falling back to `webContents.print` when the user picks a non-thermal printer.

## PDF Report Layouts

All reports share a header band built once by `pdf/templates/_header.ts`:

```
[Logo] NEFO POS — {report_type}                    Generated: 20 Oct 2025 14:32
       {cafe_name}
       {cafe_address}
       {cafe_phone}
       Period: {period_label} ({start_date} – {end_date})
```

`pdf-lib` is the chosen library (small footprint, no native deps, embeddable). All numeric totals on every report are computed by **`Bookkeeping_Service.aggregate(period)`** — the Report_Generator does not duplicate math (Req 17.5).

| Report | Body sections |
|---|---|
| **Daily** | Totals (orders, total income, cash income, qris income, total expenses, net profit) · Top 5 menu items (name, qty, total) · Expenses by category · Hourly sales bar (text-rendered) |
| **Weekly** | Totals · Daily breakdown (7 rows) · Top 5 menu items · Expenses by category |
| **Monthly** | Totals · Weekly breakdown (4–5 rows) · Daily sales chart (rendered as bar) · Top 10 menu items · Expenses by category |
| **Sales** | Filter summary · Order list (order#, datetime, cashier, method, final_price, status) · Totals (count, sum, by-method) |
| **Expense** | Filter summary · Expense list (date, category, amount, note) · Totals by category · Grand total |
| **Profit_Loss** | Income side (cash, qris, total) · Expenses by category · Net profit · Comparison to previous period (delta in IDR and %) |
| **Shift** | Date range · Shift list (date, staff, start, end, hours) · Per-staff totals · Total scheduled hours |

When the dataset for a period is empty (Req 17.8), every numeric line renders as `0` and every breakdown table renders an explicit `— No data —` row. The header band still renders so the file is a valid archive.

## Audio Service Architecture

`Audio_Service` is renderer-only and wraps Sensory UI. Only the six events from Req 24.4 trigger sound. Hover/scroll/focus/keystroke events never play sound (Req 24.3).

```ts
// src/renderer/hooks/useAppSound.ts
import { useSensorySound } from 'sensory-ui';
import { useSettingsQuery } from '@/features/settings/queries';

const SOUND_MAP = {
  tap: 'tap-soft.mp3',
  confirm: 'confirm-bell.mp3',
  success: 'success-chime.mp3',
  error: 'error-buzz.mp3',
  open: 'modal-open.mp3',
  close: 'modal-close.mp3',
} as const;

export function useAppSound() {
  const { data: settings } = useSettingsQuery(['enable_interaction_sounds']);
  const enabled = settings?.enable_interaction_sounds ?? false;
  const sensory = useSensorySound({ baseUrl: '/sounds', map: SOUND_MAP, latencyTargetMs: 150 });

  const wrap = (key: keyof typeof SOUND_MAP) => () => {
    if (!enabled) return;       // Req 24.1
    try { sensory.play(key); }  // Req 24.6: Sensory UI handles <150ms target
    catch { /* Req 24.7: silent failure */ }
  };

  return {
    playTap: wrap('tap'),
    playConfirm: wrap('confirm'),
    playSuccess: wrap('success'),
    playError: wrap('error'),
    playOpen: wrap('open'),
    playClose: wrap('close'),
  };
}
```

The audio file load happens on first render; subsequent plays use the cached buffer to meet the 150ms playback start target (Req 24.6). All visual state changes (button press scale, modal animation) are dispatched synchronously alongside the `playX()` call so they fire even when sound is disabled (Req 24.5, 24.7).

`useSettingsQuery` invalidates whenever `settings.update` is called, so toggling `enable_interaction_sounds` takes effect on the next user-initiated event (Req 23.7).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The following properties are universally quantified statements that NEFO POS must satisfy. Each property maps back to one or more acceptance criteria; together they cover the system's correctness invariants. Each will be implemented as a single fast-check property test of at least 100 iterations, tagged with the design property number.

### Property 1: Cart Final_Price formula

*For any* cart with entries `e[1..n]` (each with a frozen `unit_price` and `quantity`) and any non-negative discount `d <= subtotal`, the cart's `finalPrice` SHALL equal `sum(e[i].unit_price * e[i].quantity) - d`.

**Validates: Requirements 8.2, 8.3**

### Property 2: Cart Final_Price non-negativity

*For any* valid cart state, `finalPrice >= 0`.

**Validates: Requirements 8.4**

### Property 3: Cart entry unit_price snapshot immutability

*For any* cart entry created from a menu item at time `t`, and *for any* subsequent menu mutation (price change, name change, deactivation), the cart entry's `unitPrice` and `menuName` SHALL remain equal to the values captured at time `t`.

**Validates: Requirements 7.1, 8.1**

### Property 4: Cart command sequence invariants

*For any* sequence of cart commands (add, increment, decrement, remove, setNote, setDiscount), starting from an empty cart, the resulting cart SHALL satisfy: every entry has `1 <= quantity <= 999`, every note has length `<= 200`, the discount is `0 <= discount <= subtotal`, and the recomputed subtotal/finalPrice match the post-state derivations.

**Validates: Requirements 7.1–7.11, 8.5**

### Property 5: Order Final_Price equation (post-persist)

*For any* persisted Order `o` with order items `oi[1..n]`, `o.final_price = sum(oi[i].price_snapshot * oi[i].quantity) - o.discount`.

**Validates: Requirements 9.3**

### Property 6: Order_Item snapshot immutability

*For any* persisted Order_Item, and *for any* subsequent edit, deactivation, or deletion of the referenced MenuItem, the `menu_name_snapshot` and `price_snapshot` of the Order_Item SHALL remain unchanged.

**Validates: Requirements 9.5**

### Property 7: Order atomicity

*For any* `createOrderWithPayment` invocation that fails at any step (Order insert, OrderItem insert, Payment insert), zero rows SHALL persist for that operation. The set of Order, OrderItem, and Payment rows attributable to the failed call SHALL be empty.

**Validates: Requirements 9.6, 10.6, 11.5**

### Property 8: order_number uniqueness

*For any* sequence of `N` successful `createOrderWithPayment` invocations, the set of generated `order_number` values has cardinality `N`.

**Validates: Requirements 9.4**

### Property 9: Cash payment validity and change calculation

*For any* cart with `final_price = F` and any `cash_received = C`, the cash payment confirmation SHALL succeed iff `C` is a number in `[F, 999_999_999.99]`; on success, the persisted `change_amount = C - F`; on failure, no Order, OrderItem, or Payment is persisted and the cart is preserved.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4**

### Property 10: change_amount non-negativity

*For any* persisted Payment with `method = CASH`, `change_amount >= 0`.

**Validates: Requirements 10.7**

### Property 11: QRIS reference note bound

*For any* `qrisReferenceNote` of length `> 200`, the QRIS confirm SHALL be rejected with a `VALIDATION` error and no Order, OrderItem, or Payment row SHALL persist.

**Validates: Requirements 11.4**

### Property 12: Order status transition machine

*For any* `(from, to)` status pair, transition SHALL be permitted iff `from = PAID and to in {CANCELLED, REFUNDED}`. For any other pair, the transition SHALL be rejected and the Order's status preserved.

**Validates: Requirements 13.2, 13.3, 12.8**

### Property 13: Cancel/refund audit fields and income exclusion

*For any* PAID Order `o` and any terminal status `T in {CANCELLED, REFUNDED}`, after transitioning `o` to `T`:
- `o.status = T`,
- `o.{T}_by = session.userId` and `o.{T}_at = now`,
- For any period containing `o.created_at`, the Bookkeeping totals SHALL exclude `o.final_price`.

**Validates: Requirements 12.6, 12.7, 15.5**

### Property 14: Income split invariant

*For any* dataset of Orders and any period `[start, end]`, `cash_income(period) + qris_income(period) = total_income(period)`.

**Validates: Requirements 15.4**

### Property 15: Income totals correctness

*For any* dataset of Orders and any period `[start, end]`, `total_income(period)` equals the sum of `final_price` over Orders with `status = PAID` and `created_at in [start, end]`. Cash and QRIS partitions equal the same sum filtered by the linked Payment's method.

**Validates: Requirements 15.1, 15.2, 15.3**

### Property 16: Net profit equation

*For any* period, `net_profit(period) = total_income(period) - total_expenses(period)`.

**Validates: Requirements 16.5**

### Property 17: PDF report consistency with Bookkeeping

*For any* period and report type whose period matches a Bookkeeping period, the totals embedded in the generated PDF SHALL equal the values returned by `Bookkeeping_Service.aggregate(period)` for the same period.

**Validates: Requirements 17.5**

### Property 18: Universal RBAC enforcement on Owner-only channels

*For any* IPC channel `c` whose role is `OWNER` and *for any* session that is anonymous or has role `STAFF`, an invocation of `c` with any payload SHALL return `{ ok: false, error.code: 'PERMISSION' }` and SHALL NOT mutate any persisted row.

**Validates: Requirements 4.3, 4.5, 4.6, 4.7, 5.1–5.9 (owner gating), 14.8, 17.6, 19.6, 20.6, 30.6**

### Property 19: Staff sales scoping

*For any* dataset of Orders and any session with role `STAFF`, `sales.list` SHALL return only Orders whose `cashier_id` equals `session.userId`.

**Validates: Requirements 4.4**

### Property 20: IPC channel allow-list

*For any* string `c`, `c` is reachable through `window.nefo` iff `c` is in `ALLOWED_CHANNELS`. *For any* `c` not in the allow-list, the IPC layer SHALL reject the call with `UNKNOWN_CHANNEL`.

**Validates: Requirements 28.2, 28.3**

### Property 21: IPC and service-level validation parity

*For any* channel `c` and any payload `p` that fails the channel's Zod schema, both the IPC router and the underlying service SHALL reject `p` with `error.code = 'VALIDATION'` and the failing field name in `error.field`, and no persisted row SHALL be modified.

**Validates: Requirements 29.1, 29.2, 29.3, 29.4**

### Property 22: Username/password validation totality

*For any* string `s`, the validation result of `username(s)` is determined exclusively by: trimmed length in `[3, 32]`, non-whitespace presence. *For any* string `p`, the validation result of `password(p)` is determined exclusively by: length in `[8, 128]`. Inputs failing either rule are rejected with the corresponding error and no user row is created or modified.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 5.1, 5.3, 5.4**

### Property 23: Login is whitespace-trim invariant

*For any* user `u` and any whitespace strings `s1`, `s2`, `login(s1 + u.username + s2, password)` produces the same outcome as `login(u.username, password)`.

**Validates: Requirements 3.1**

### Property 24: Password hashing invariant

*For any* successful user creation or password reset with plaintext `p`, the persisted `password_hash` is not equal to `p`, is at least 32 bytes long, and `verify(hash, p) = true`.

**Validates: Requirements 3.7**

### Property 25: Path-traversal protection

*For any* file path string `p`, `Settings_Service` accepts `p` iff `path.resolve(appDataPath, p)` (after symlink resolution) starts with `appDataPath + path.sep`. Inputs failing this check are rejected with an `IO`/`VALIDATION` error and `app_settings` is preserved.

**Validates: Requirements 23.6**

### Property 26: Receipt line-width bound

*For any* persisted Order and any paper size `s in {58mm, 80mm}` with width `w in {32, 48}`, every line in the formatted receipt has length `<= w`.

**Validates: Requirements 22.6**

### Property 27: Receipt content completeness

*For any* persisted Order, the formatted receipt string contains: cafe name, cafe address, order number, cashier username, the Order's date and time in local-time format, every Order_Item's `menu_name_snapshot` with quantity and unit price, the discount amount, the final_price, the payment method, and (for CASH) cash_received and change_amount, or (for QRIS) the confirmation status.

**Validates: Requirements 22.2**

### Property 28: Receipt copy count fidelity

*For any* `auto_print_after_payment` invocation with `receipt_copy_count = n in [1, 5]`, the `PrinterBackend.print` method is invoked exactly `n` times for that Order. *For any* reprint triggered from Sales History, `PrinterBackend.print` is invoked exactly once regardless of `receipt_copy_count`.

**Validates: Requirements 22.3, 22.4**

### Property 29: Bookkeeping period boundaries

*For any* reference time `t` in the local time zone, the `Today` boundary equals `[00:00:00, 23:59:59.999]` of the calendar day containing `t`; the `This Week` boundary equals `[00:00:00 of most recent Monday, 23:59:59.999 of following Sunday]`; the `This Month` boundary equals `[00:00:00 of day 1, 23:59:59.999 of last day]` of the calendar month containing `t`. *For any* custom range `[d1, d2]` with `d1 <= d2`, the boundary equals `[00:00:00 of d1, 23:59:59.999 of d2]`.

**Validates: Requirements 16.2, 16.3**

### Property 30: Sales-list ordering invariant

*For any* dataset of Orders, `sales.list` returns Orders ordered by `(created_at DESC, order_number ASC)`.

**Validates: Requirements 12.1**

### Property 31: Filter AND-semantics

*For any* sales-list filter `F = {from, to, paymentMethod, cashierId, search}` and any dataset, every returned Order satisfies all of: `created_at in [from, to]`, `payment_method = paymentMethod` (when set), `cashier_id = cashierId` (when set), `order_number contains search (case-insensitive)` (when set).

**Validates: Requirements 12.2, 12.3**

### Property 32: Backup file name format

*For any* current local time `t`, the resulting backup file name contains `t` formatted as `YYYYMMDD-HHMMSS`.

**Validates: Requirements 30.1**

### Property 33: Restore migration-failure rollback

*For any* restore operation followed by a migration that throws, the active database file SHALL equal the safety copy taken before the restore.

**Validates: Requirements 30.4**

## Error Handling Strategy

Errors are values, not exceptions, across the IPC boundary. Every IPC call returns `IpcResult<T>`. Inside the Main process services may throw, and the IPC router catches and maps thrown errors to the envelope.

### Error Codes

```ts
type ErrorCode =
  | 'VALIDATION'        // Zod failure, service re-validation failure (Req 29)
  | 'PERMISSION'        // role guard (Req 4.x), staff blocked (Req 14.8, 17.6, ...)
  | 'NOT_FOUND'         // bogus id (Req 5.8 inverse, Req 12.9, 14.7)
  | 'CONFLICT'          // duplicate username, can't delete used menu, etc.
  | 'INVALID_STATE'     // Req 13.3 (status transition), Req 12.8 (already finalized)
  | 'IO'                // file system, printer, disk
  | 'TIMEOUT'           // Req 22.7 (print 30s), Req 30.1 (backup 30s)
  | 'UNKNOWN_CHANNEL'   // Req 28.3
  | 'INTERNAL';         // unexpected — last-resort
```

### Mapping Rules

| Source | Code |
|---|---|
| Zod schema rejection | `VALIDATION` with `field` populated from the Zod path |
| Service re-validation throws `ValidationError` | `VALIDATION` |
| Role guard rejects | `PERMISSION` |
| `prisma.NotFoundError` | `NOT_FOUND` |
| `prisma.UniqueConstraintError` | `CONFLICT` |
| Custom `InvalidStateError` (status transitions, finalized orders) | `INVALID_STATE` |
| `fs` errors, printer backend errors | `IO` |
| Operation exceeds time budget | `TIMEOUT` |
| Channel not in allow-list | `UNKNOWN_CHANNEL` |
| Anything else | `INTERNAL` (with generic user message; details logged) |

### Renderer Handling

`useIpc` surfaces non-OK results to a top-level `<Toaster />` by default, except where the page wants to render an inline error (forms, empty/error states, Req 27.6–27.8). For forms, the `field` property on the error envelope drives the inline `This field is required` / `Invalid` message under the matching input. When `error.code === 'VALIDATION'` and `error.field` matches a known form field, the form sets that field's React Hook Form error.

For the database error screen (Req 1.6, 1.7) the Main process bypasses normal IPC and routes the renderer to `/db-error` with `{ reason, retry, quit }` actions wired to dedicated channels (`app.dbError.retry`, `app.dbError.quit`) that exist outside the standard service layer.

## Security

### Preload Surface

The preload script is the only file that ever sees both `ipcRenderer` and `window`. It exposes a frozen object whose keys are exactly the channel names from `ALLOWED_CHANNELS` and nothing else — no `require`, no `process`, no `fs`, no `ipcRenderer.send`/`ipcRenderer.on` (Req 28.5).

```ts
// src/preload/index.ts
import { contextBridge, ipcRenderer } from 'electron';
import { ALLOWED_CHANNELS } from '../shared/ipc/channels';

type Api = Record<(typeof ALLOWED_CHANNELS)[number], (payload: unknown) => Promise<unknown>>;
const api = {} as Api;
for (const ch of ALLOWED_CHANNELS) {
  api[ch] = (payload) => ipcRenderer.invoke(ch, payload);
}
contextBridge.exposeInMainWorld('nefo', Object.freeze(api));
```

### Allow-list Enforcement on Main Side

```ts
// src/main/ipc/router.ts
for (const ch of ALLOWED_CHANNELS) {
  ipcMain.handle(ch, async (_event, payload) => {
    try {
      const schema = SCHEMAS[ch];
      const parsed = schema.parse(payload);            // Req 29.1
      const session = sessionStore.get();
      requireRole(session, ROLE_MATRIX[ch]);            // Req 4.x
      const data = await ROUTER[ch](parsed, session);
      return { ok: true, data };
    } catch (e) {
      return mapError(e);                                // -> IpcResult error envelope
    }
  });
}
```

Any channel not registered above will return `{ ok: false, error: { code: 'UNKNOWN_CHANNEL' } }` because `ipcMain.handle` only fires for registered names; calls to unknown channels resolve to `undefined`, which the renderer's `useIpc` wrapper treats as an `UNKNOWN_CHANNEL` error (Req 28.3).

### BrowserWindow Hardening

```ts
new BrowserWindow({
  webPreferences: {
    contextIsolation: true,             // Req 28.1
    nodeIntegration: false,             // Req 28.1
    sandbox: true,
    preload: path.join(__dirname, '../preload/index.js'),
    webSecurity: true,
    allowRunningInsecureContent: false,
  },
});
```

CSP is set via `session.defaultSession.webRequest.onHeadersReceived` to `default-src 'self'; img-src 'self' data: file:; media-src 'self' file:; script-src 'self'; style-src 'self' 'unsafe-inline'`. Inline scripts are not used by the bundle.

### Payload Validation with Zod

Every channel has a Zod schema in `src/main/ipc/schemas.ts`. Schemas enforce trim, min/max length, decimal range, enum values, etc. Services receive already-parsed/typed payloads but **re-validate** with the same Zod schema (Req 29.3, 29.4) — this catches bugs where a service is invoked from another service rather than through IPC, and prevents a service from trusting that its caller validated.

### Path-Traversal Protection

`security/pathGuard.ts` exposes `resolveWithinAppData(p)` which:

1. Resolves the path against `app.getPath('userData')` to get an absolute path.
2. Asserts the resolved absolute path starts with `userData` (with trailing separator).
3. Asserts no symbolic link in the path escapes `userData`.

Every Settings_Service file write (QRIS image, menu image, backup target, restore source) goes through this helper (Req 23.6).

### Password Hashing

`security/password.ts` wraps `argon2id` (via `argon2` npm package) with `memoryCost=2^16, timeCost=3, parallelism=1`. Hashes carry their parameters in the encoded string so future migrations are non-destructive. Plaintext passwords never leave the function scope (Req 3.7).

## Testing Strategy

### Approach

Three layers of automated tests:

1. **Unit tests (Vitest)** — fast, deterministic tests of pure functions, validators, and individual service methods with the database mocked.
2. **Property-based tests (fast-check)** — every "for all" invariant called out in Correctness Properties below. Each property test runs a minimum of 100 iterations and is tagged with the design property number.
3. **Integration tests (Vitest + a temporary on-disk SQLite)** — end-to-end exercise of `IPC -> Service -> Prisma` for happy paths and key failure paths. Used for migration tests, backup/restore, atomic-rollback, and printer backend wiring.

UI components have a thin layer of React Testing Library tests for the empty/error states (Req 27) and routing guards (Req 4.1, 4.2). Visual regression and accessibility checks run via `axe-core` in a smoke step — they are not part of the property-based suite.

### PBT Library and Configuration

- Library: **fast-check** (TypeScript, well-supported on Node).
- Minimum iterations per property: **100** (the fast-check default of 100 is preserved; CI runs use `numRuns: 200` for the canonical correctness invariants).
- Each property test file imports a shared header that asserts the test is tagged with the design property number. Tag format:
  ```
  // Feature: nefo-pos, Property {number}: {property_text}
  ```
- Custom arbitraries in `src/test/arbs.ts` produce realistic Cart, MenuItem, Order, Expense, etc. The arbitraries cover edge cases listed in the prework (whitespace usernames, decimals at the 999_999_999.99 boundary, copy counts at 1 and 5, paper sizes 58mm/80mm, status pairs).

### Unit Test Targets

- Validators: every Zod schema in `src/main/ipc/schemas.ts`.
- Cart store reducer: every command produces the expected next state.
- Receipt formatter: line-width invariant; QRIS / cash branch correctness.
- Bookkeeping aggregation math.
- Status transition machine.
- Path guard.

### Integration Test Targets

- Migrations: fresh DB → migrate deploy → schema integrity check passes.
- `payment.confirmCash` happy path, persistence visible.
- Atomic rollback: forced failure inside `OrderItem.create` leaves no Order/OrderItems/Payment.
- Backup-restore round trip, including the migration-failure rollback (Req 30.4).
- Printer backend swap: an integration test installs a fake `PrinterBackend`, runs `printer.printReceipt`, asserts the formatted bytes match the expected ESC/POS sequence.

## Build and Packaging

### electron-builder Configuration

`electron-builder.yml`:

```yaml
appId: com.nefo.pos
productName: NEFO POS
directories:
  output: dist
files:
  - dist-electron/**/*       # main + preload bundles (esbuild)
  - dist-renderer/**/*       # vite-built renderer
  - prisma/schema.prisma
  - prisma/migrations/**/*
  - node_modules/.prisma/**/*
  - node_modules/@prisma/client/**/*
extraResources:
  - from: assets/sounds
    to: sounds
asar: true
asarUnpack:
  - node_modules/@prisma/engines/**
  - node_modules/.prisma/client/*.node
win:
  target: nsis
mac:
  target: dmg
  category: public.app-category.business
linux:
  target: AppImage
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
```

Prisma's native query engine binary cannot live inside `app.asar`, so it is `asarUnpack`-ed. The Prisma generated client (`node_modules/.prisma/client`) is bundled because it is a JS shim.

### First-Launch Migration in Production

In production builds, `Database_Service.init()`:

1. Resolves the SQLite file path to `path.join(app.getPath('userData'), 'nefo.db')`.
2. Sets `process.env.DATABASE_URL = file:<that path>`.
3. Creates the file if missing.
4. Runs `prisma migrate deploy` programmatically. Because `prisma` CLI is not packaged, we ship the `migration-engine` binary (also `asarUnpack`-ed) and invoke it via `@prisma/internals` (`createMigrate({ schemaPath, ... }).applyMigrations()`).
5. Runs `PRAGMA integrity_check`. A non-`ok` result triggers the DB error screen (Req 1.6, 1.7).
6. Resolves the bootstrap promise; only then does the BrowserWindow show the routed app.

Step 4 keeps deployment self-contained — no external `prisma` invocation, no internet needed (Req 1.1, 1.10).

### Renderer Build

Vite (`vite.config.ts`) targets `electron-renderer`, with `base: './'` so the bundle works under the `file://` scheme used by Electron. Tailwind compiles via `@tailwindcss/vite`, daisyUI is configured with the custom `nefo` theme:

```ts
// src/renderer/styles/nefo-theme.ts
export const nefoTheme = {
  primary: '#1784cb',
  'primary-content': '#ffffff',
  secondary: '#0f5f99',
  accent: '#38bdf8',
  neutral: '#0f172a',
  'base-100': '#ffffff',
  'base-200': '#f8fbff',
  'base-300': '#e6f2fb',
  info: '#0ea5e9',
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
} as const;
```

(Satisfies Req 25.1.)

### Main Build

esbuild bundles `src/main/index.ts` and `src/preload/index.ts` separately. Externalized: `electron`, `@prisma/client`, `argon2`, `node-thermal-printer`, `electron-pos-printer`, `pdf-lib`. They are resolved at runtime against the unpacked `node_modules`.

## Extensibility Hooks

The three v2 extension points (Req 31) are real interfaces on day one, not theoretical contracts. They are exercised by the v1 implementations.

### PaymentMethod Interface (Req 31.1)

```ts
// src/main/services/payment/PaymentMethod.ts
export interface PaymentMethod<TInput = unknown> {
  readonly id: 'CASH' | 'QRIS' | string;       // string for future methods
  readonly displayName: string;
  validate(input: TInput): void;                 // throws ValidationError
  buildPaymentRecord(orderId: string, input: TInput): PaymentCreateInput;
}

// registry.ts
const registry = new Map<string, PaymentMethod>();
export function registerPaymentMethod(m: PaymentMethod) { registry.set(m.id, m); }
export function getPaymentMethod(id: string) {
  const m = registry.get(id);
  if (!m) throw new ValidationError('paymentMethod', 'Unknown payment method');
  return m;
}
```

`POS_Service.createOrderWithPayment` resolves the strategy from the registry — adding a v2 payment gateway requires implementing one new file and one `registerPaymentMethod` call, with no `POS_Service` edits (Req 31.1).

### PrinterBackend Interface (Req 31.3)

```ts
// src/main/services/printer/PrinterBackend.ts
export interface PrinterBackend {
  readonly id: 'escpos' | 'electron-pos-printer' | 'webcontents';
  list(): Promise<PrinterInfo[]>;
  print(input: { printerName: string; paperSize: '58mm' | '80mm'; bytes: Uint8Array }): Promise<void>;
}
```

The active backend is selected by `app_settings.printer_backend` (defaults to `escpos`). Switching backends is a settings change; UI components are unaffected (Req 31.3).

### DatabaseSyncAdapter (Req 31.2)

```ts
// src/main/extensibility/DatabaseSyncAdapter.ts
export interface DatabaseSyncAdapter {
  readonly id: string;
  init(db: PrismaClient): Promise<void>;
  syncOutbound(since: Date): Promise<{ pushed: number }>;
  syncInbound(): Promise<{ pulled: number }>;
}

// Database_Service holds an optional adapter:
//   private readonly sync?: DatabaseSyncAdapter;
// In v1 it is undefined. v2 wires a concrete implementation here, behind Database_Service,
// without any Renderer change (Req 31.2).
```

