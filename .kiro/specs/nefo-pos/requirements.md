# Requirements Document

## Introduction

NEFO POS is a production-ready, offline-first desktop Point-of-Sale and cafe management application built with Electron.js, React, TypeScript, Tailwind CSS, daisyUI, and a local SQLite database accessed through Prisma. The application supports two roles (Owner and Staff), end-to-end POS transactions with Cash and manual QRIS payment, menu and category management, sales history, income and expense tracking, bookkeeping, PDF report generation, shift scheduling, cafe event management, staff account management, thermal receipt printing (ESC/POS), and opt-in audio feedback through Sensory UI.

The application MUST run as a single desktop binary with no external backend, MUST work without internet for daily POS operations, and MUST preserve historical sales data even when menus or staff change. The visual identity uses NEFO blue (#1784cb) and white on a clean, minimal interface.

This document defines the functional and non-functional requirements for the v1 release. v1 explicitly excludes payment-gateway integrations, automated QRIS verification, cloud sync, multi-device sync, WhatsApp messaging, and inventory management, but the architecture MUST remain extensible for these additions.

## Glossary

- **NEFO_POS_App**: The full Electron desktop application running on the user's machine, including the main process and renderer process.
- **Main_Process**: The Electron main process responsible for SQLite/Prisma access, printer integration, PDF generation, and file system access.
- **Renderer_Process**: The Electron renderer process running the React UI, with `contextIsolation:true` and `nodeIntegration:false`.
- **IPC_Bridge**: The preload-script bridge that exposes a typed, allow-listed API from Main_Process to Renderer_Process.
- **Database_Service**: The Main_Process component that opens, migrates, and accesses the local SQLite database via Prisma.
- **Auth_Service**: The Main_Process component that authenticates users, hashes passwords, and issues local sessions.
- **Owner**: A user with role `OWNER` who has full access to all features.
- **Staff**: A user with role `STAFF` who has restricted access (POS, own transactions, own shift).
- **Initial_Setup_Flow**: The first-run flow that creates the first Owner account when no users exist.
- **Menu_Service**: The Main_Process component that manages menu items and categories.
- **Menu_Item**: A sellable item with name, price, category, optional image, and active flag.
- **Menu_Category**: A grouping of menu items.
- **Cart**: The in-memory list of selected items, quantities, item-level notes, and an optional discount, used during a single POS session before checkout.
- **POS_Service**: The Main_Process component that creates orders and order items from a Cart.
- **Order**: A persisted sale with an order number, cashier reference, payment method, and status (`PAID`, `CANCELLED`, `REFUNDED`).
- **Order_Item**: A line item attached to an Order with `menu_name_snapshot` and `price_snapshot` captured at sale time.
- **Payment**: A persisted payment record attached to an Order, including method (`CASH` or `QRIS`), `cash_received`, `change_amount`, `qris_reference_note`, `confirmed_by`, and `confirmed_at`.
- **Cash_Payment_Handler**: The component that records cash payments and computes change.
- **QRIS_Payment_Handler**: The component that records manual QRIS confirmations (no payment-gateway integration).
- **Final_Price**: The total payable amount for an Order after applying any discount.
- **Sales_History_Service**: The component that lists, filters, and reprints past Orders, and that allows Owner to cancel or refund Orders.
- **Expense_Service**: The component that records and lists expenses by category.
- **Expense_Category**: One of `SALARY`, `INGREDIENTS`, `MAINTENANCE`, `ELECTRICITY`, `WATER`, `RENT`, `EVENT`, `OTHER`.
- **Income**: The aggregated total of `Final_Price` across Orders with status `PAID`, separable by payment method.
- **Bookkeeping_Service**: The component that aggregates Income, expenses, and net profit over a period.
- **Report_Generator**: The Main_Process component that produces PDF reports from aggregated data.
- **Shift_Service**: The component that manages staff work shifts.
- **Shift**: A scheduled work block for a Staff user with start time, end time, and date.
- **Event_Service**: The component that manages cafe events (promotions, live music, etc.).
- **Cafe_Event**: A scheduled cafe event with title, date, and description.
- **Staff_Management_Service**: The component used by Owner to create, edit, deactivate, and reset passwords for Staff accounts.
- **Printer_Service**: The Main_Process component that lists printers, sends ESC/POS data, and reports printer status.
- **Receipt**: The formatted text/ESC/POS document produced for a single Order.
- **Settings_Service**: The component that reads and writes `app_settings`.
- **Dashboard_Service**: The component that produces real-time aggregated metrics for the Dashboard page.
- **Audio_Service**: The renderer-side service backed by Sensory UI that plays interaction sounds when enabled.
- **Sound_Setting**: The boolean app setting `enable_interaction_sounds` controlling Audio_Service playback, persisted in `app_settings`, readable by any authenticated session and writable only by Owner sessions.

## Requirements

### Requirement 1: Application Bootstrap and Offline-First Initialization

**User Story:** As a cafe operator, I want the app to start fully offline and prepare its local database automatically, so that I can run the cafe without depending on internet or external servers.

#### Acceptance Criteria

1. WHEN the NEFO_POS_App is launched, THE NEFO_POS_App SHALL start the Main_Process and load the Renderer_Process without making any outbound network request.
2. WHEN the Main_Process starts, THE Database_Service SHALL open the local SQLite database file at the configured application data path before the Renderer_Process becomes interactive.
3. IF the local SQLite database file does not exist at startup, THEN THE Database_Service SHALL create the database file before the Renderer_Process becomes interactive.
4. WHEN the Database_Service opens or creates the database, THE Database_Service SHALL apply all pending Prisma migrations before serving any IPC request.
5. WHILE the Database_Service is opening the database or applying migrations, THE NEFO_POS_App SHALL display a loading indicator and SHALL NOT display the Login page or the Initial_Setup_Flow page.
6. IF the Database_Service cannot open or create the database file, THEN THE NEFO_POS_App SHALL display a database error screen with the error reason and SHALL provide "Retry" and "Quit" controls, and SHALL block access to all other pages until the user invokes one of these controls.
7. IF database migration fails, THEN THE NEFO_POS_App SHALL display a database error screen with the error reason and SHALL provide "Retry" and "Quit" controls, and SHALL block access to all other pages until the user invokes one of these controls.
8. WHEN database initialization succeeds and at least one user with role `OWNER` exists, THE NEFO_POS_App SHALL display the Login page.
9. WHEN database initialization succeeds and no user with role `OWNER` exists, THE NEFO_POS_App SHALL display the Initial_Setup_Flow page.
10. THE NEFO_POS_App SHALL function for all daily POS operations defined in Requirements 7–11 without making any outbound network request.

### Requirement 2: Initial Owner Setup

**User Story:** As the first-time user, I want to create the initial Owner account on first launch, so that the app has an authenticated administrator before any data is entered.

#### Acceptance Criteria

1. WHILE no user with role `OWNER` exists, THE NEFO_POS_App SHALL display only the Initial_Setup_Flow and SHALL block access to all other pages.
2. WHEN the user submits the Initial_Setup_Flow form with a username between 3 and 32 characters after trimming leading and trailing whitespace and a password of 8 to 128 characters, THE Auth_Service SHALL create a user with role `OWNER`, a salted password hash, and `active=true`.
3. IF the submitted username is empty or contains only whitespace, THEN THE Auth_Service SHALL reject the submission with a "Username is required" error and SHALL NOT create any user record.
4. IF the submitted username has fewer than 3 characters or more than 32 characters after trimming, THEN THE Auth_Service SHALL reject the submission with a "Username must be 3 to 32 characters" error and SHALL NOT create any user record.
5. IF the submitted password has fewer than 8 characters or more than 128 characters, THEN THE Auth_Service SHALL reject the submission with a "Password must be 8 to 128 characters" error and SHALL NOT create any user record.
6. IF the Auth_Service encounters a system error while creating the initial Owner account, THEN THE Auth_Service SHALL return a "Failed to create owner account" error and SHALL NOT create any user record.
7. WHEN the initial Owner account is created successfully, THE NEFO_POS_App SHALL navigate to the Login page.

### Requirement 3: Authentication

**User Story:** As an Owner or Staff user, I want to log in with my credentials, so that I can access the features authorized for my role.

#### Acceptance Criteria

1. WHEN the user submits the Login form with a username and password, THE Auth_Service SHALL trim leading and trailing whitespace from the username, leave the password unmodified, look up the user by the trimmed username, and compare the submitted password against the stored hash.
2. IF the trimmed username is empty or the password is empty, THEN THE Auth_Service SHALL reject the submission with an "Invalid username or password" error and SHALL NOT perform any database lookup or hash comparison.
3. IF the trimmed username does not match any existing user, THEN THE Auth_Service SHALL return an "Invalid username or password" error.
4. IF the password hash comparison fails, THEN THE Auth_Service SHALL return an "Invalid username or password" error.
5. IF the matched user has `active=false`, THEN THE Auth_Service SHALL return an "Account is deactivated" error and SHALL NOT establish a session.
6. WHEN authentication succeeds, THE Auth_Service SHALL establish a local session containing the user id, username, and role, and the session SHALL remain active until the user logs out or the application process exits.
7. THE Auth_Service SHALL store passwords only as salted hashes and SHALL NEVER store passwords in plain text.
8. WHEN the user clicks "Log out", THE Auth_Service SHALL terminate the local session, THE NEFO_POS_App SHALL clear the in-memory Cart, and THE NEFO_POS_App SHALL navigate to the Login page.

### Requirement 4: Role-Based Access Control

**User Story:** As an Owner, I want the app to enforce role-based permissions, so that Staff users cannot access financial records, settings, or destructive operations.

#### Acceptance Criteria

1. WHILE the active session has role `OWNER`, THE NEFO_POS_App SHALL grant access to Dashboard, POS, Menu Management, Category Management, Sales History, Expenses, Bookkeeping, Reports, Shifts, Events, Staff Management, Printer Settings, and App Settings.
2. WHILE the active session has role `STAFF`, THE NEFO_POS_App SHALL grant access only to POS, My Transactions, and My Shift; SHALL hide navigation entries for all other pages; and SHALL redirect any direct navigation attempt to a non-allowed page to the POS page.
3. IF a session with role `STAFF` or no active session attempts an IPC operation that requires `OWNER` role, THEN THE IPC_Bridge SHALL reject the operation with an "Insufficient permissions" error, SHALL NOT execute the operation, and SHALL NOT modify any persisted data.
4. WHILE the active session has role `STAFF`, THE Sales_History_Service SHALL return only Orders where `cashier_id` equals the active session user id.
5. IF a Staff session attempts to cancel or refund any Order, THEN THE Sales_History_Service SHALL reject the request with an "Insufficient permissions" error and SHALL preserve the Order's existing status, Order_Items, and Payment record.
6. IF a Staff session attempts to permanently delete any Menu_Item or Menu_Category, THEN THE Menu_Service SHALL reject the request with an "Insufficient permissions" error and SHALL preserve the targeted Menu_Item or Menu_Category record.
7. IF a Staff session attempts to modify any value in `app_settings`, THEN THE Settings_Service SHALL reject the request with an "Insufficient permissions" error and SHALL preserve all existing `app_settings` values.
8. WHILE the active session has any role, THE Settings_Service SHALL allow read access to the `enable_interaction_sounds` value in `app_settings` so that Audio_Service can honor the current Sound_Setting for both Owner and Staff sessions.

### Requirement 5: Staff Account Management

**User Story:** As an Owner, I want to create, edit, deactivate, and reset passwords for Staff accounts, so that I can manage who works the POS over time.

#### Acceptance Criteria

1. WHEN an Owner submits the Create Staff form with a username and password that pass the validations in clauses 2, 3, and 4, THE Staff_Management_Service SHALL create a user with role `STAFF`, the password stored as a salted hash, and `active=true`.
2. IF the submitted username for a create or edit request matches an existing user's username compared case-insensitively, THEN THE Staff_Management_Service SHALL reject the request with a "Username already exists" error and SHALL NOT modify any user record.
3. IF the submitted username for a create or edit request is empty, contains only whitespace, has fewer than 3 characters after trimming, or has more than 32 characters after trimming, THEN THE Staff_Management_Service SHALL reject the request with a "Username must be 3 to 32 characters" error and SHALL NOT modify any user record.
4. IF the submitted password for a create or reset-password request has fewer than 8 characters or more than 128 characters, THEN THE Staff_Management_Service SHALL reject the request with a "Password must be 8 to 128 characters" error and SHALL NOT modify any user record.
5. WHEN an Owner edits a Staff account's display name or username with values that pass the validations in clauses 2 and 3, THE Staff_Management_Service SHALL update the user record and SHALL preserve the user's existing `id`.
6. WHEN an Owner triggers "Reset password" for a Staff account and submits a new password that passes the validation in clause 4, THE Staff_Management_Service SHALL update only the salted password hash for that user and SHALL preserve all other fields of that user.
7. WHEN an Owner deactivates a Staff account, THE Staff_Management_Service SHALL set `active=false` for that user and SHALL preserve all historical Orders authored by that user.
8. IF an Owner attempts permanent deletion of a Staff account that has at least one associated Order, THEN THE Staff_Management_Service SHALL reject the request with a "Cannot delete staff with existing transactions" error and SHALL preserve the user record.
9. WHEN an Owner permanently deletes a Staff account that has zero associated Orders, THE Staff_Management_Service SHALL remove the user record.

### Requirement 6: Menu Category and Menu Management

**User Story:** As an Owner, I want to manage menu categories and menu items, so that I can keep the cafe offering up to date without losing historical sales data.

#### Acceptance Criteria

1. WHEN an Owner creates a Menu_Category with a name between 1 and 50 characters after trimming leading and trailing whitespace, THE Menu_Service SHALL persist the Menu_Category with a unique id.
2. IF a Menu_Category create or update request has a name that is empty, contains only whitespace, exceeds 50 characters after trimming, or matches an existing Menu_Category name compared case-insensitively, THEN THE Menu_Service SHALL reject the request with a validation error indicating which rule failed and SHALL NOT modify any Menu_Category record.
3. WHEN an Owner creates a Menu_Item with a name between 1 and 80 characters after trimming, a price between 0 and 999,999,999.99 inclusive, an existing category id, and an optional image path, THE Menu_Service SHALL persist the Menu_Item with `active=true`.
4. IF a Menu_Item create or update request has an empty name, a name longer than 80 characters after trimming, or references a category id that does not exist, THEN THE Menu_Service SHALL reject the request with a validation error indicating which rule failed and SHALL NOT modify any Menu_Item record.
5. IF the submitted Menu_Item price is less than 0 or greater than 999,999,999.99, THEN THE Menu_Service SHALL reject the request with a "Price must be between 0 and 999,999,999.99" error and SHALL NOT modify any Menu_Item record.
6. WHEN an Owner deactivates a Menu_Item, THE Menu_Service SHALL set `active=false` and the Menu_Item SHALL NOT appear in the POS menu grid.
7. IF an Owner attempts to permanently delete a Menu_Item that has at least one associated Order_Item, THEN THE Menu_Service SHALL reject the request with a "Cannot delete menu used in past transactions" error and SHALL preserve the Menu_Item record.
8. WHEN an Owner permanently deletes a Menu_Item that has zero associated Order_Items, THE Menu_Service SHALL remove the Menu_Item record.
9. WHEN an Owner uploads a Menu_Item image of format JPEG or PNG and size at most 5 MB, THE Menu_Service SHALL store the image inside the application data directory and SHALL store a relative path in the database.
10. IF an uploaded Menu_Item image is not in JPEG or PNG format or exceeds 5 MB, THEN THE Menu_Service SHALL reject the upload with an "Invalid image format or size" error and SHALL NOT store the image or the path.
11. WHEN the POS menu list is requested, THE Menu_Service SHALL return only Menu_Items with `active=true` and SHALL support filtering by category id and case-insensitive substring search by name.

### Requirement 7: POS Cart Operations

**User Story:** As a cashier, I want to build a cart by adding, adjusting, and removing menu items, so that I can prepare a customer's order accurately before checkout.

#### Acceptance Criteria

1. WHEN the cashier taps a Menu_Item in the POS menu grid and the Cart contains no entry for that Menu_Item, THE Cart SHALL add a new Cart entry for that Menu_Item with quantity 1.
2. WHEN the cashier taps a Menu_Item in the POS menu grid and a Cart entry for that Menu_Item already exists, THE Cart SHALL increment the existing entry's quantity by 1.
3. WHEN the cashier increments the quantity of a Cart entry, THE Cart SHALL increase that entry's quantity by 1.
4. WHEN the cashier decrements the quantity of a Cart entry and the resulting quantity is greater than 0, THE Cart SHALL decrease that entry's quantity by 1.
5. WHEN the cashier decrements the quantity of a Cart entry and the resulting quantity would be 0, THE Cart SHALL remove that entry from the Cart.
6. WHEN the cashier removes a Cart entry, THE Cart SHALL delete that entry from the Cart.
7. WHEN the cashier adds an item-level note to a Cart entry of at most 200 characters, THE Cart SHALL store the note string with that entry.
8. WHEN the cashier sets a discount value that is a non-negative number with at most two decimal places and not greater than the Cart subtotal, THE Cart SHALL store the discount as the Cart's current discount.
9. IF the cashier sets a discount that is negative, THEN THE Cart SHALL reject the discount with a "Discount must be zero or greater" error and SHALL preserve the Cart's existing discount value.
10. IF the cashier sets a discount greater than the Cart subtotal, THEN THE Cart SHALL reject the discount with a "Discount cannot exceed subtotal" error and SHALL preserve the Cart's existing discount value.
11. IF a Cart entry's quantity would exceed 999, THEN THE Cart SHALL reject the increment with a "Maximum quantity is 999" error and SHALL preserve the entry's existing quantity.
12. WHILE the Cart contains zero entries, THE NEFO_POS_App SHALL disable the Checkout action.

### Requirement 8: Cart Total Calculation

**User Story:** As a cashier, I want the cart subtotal and final price to update in real time, so that I always see the correct amount to charge.

#### Acceptance Criteria

1. THE Cart SHALL compute each entry's subtotal as `entry.quantity * entry.unit_price`, where `entry.unit_price` is the Menu_Item price captured at the moment the entry was added to the Cart and is immutable thereafter.
2. THE Cart SHALL compute the cart subtotal as the sum of all entry subtotals, returning 0 when the Cart contains zero entries.
3. THE Cart SHALL compute the Final_Price as `cart_subtotal - discount`, treating discount as 0 when no discount has been set.
4. THE Cart SHALL ensure Final_Price is always greater than or equal to 0.
5. WHEN any of the following events occurs—an entry is added, an entry is removed, an entry's quantity changes, the discount is set, or the discount is cleared—THE Cart SHALL recompute the cart subtotal and Final_Price before the next render.

### Requirement 9: Order Creation and Historical Snapshots

**User Story:** As an Owner, I want each completed sale to capture menu name and price at the time of sale, so that future menu edits never alter historical sales records.

#### Acceptance Criteria

1. WHEN a payment is confirmed, THE POS_Service SHALL create exactly one Order with status `PAID`, the active session user id as `cashier_id`, a unique `order_number`, the chosen payment method, the cart subtotal, the discount, the Final_Price, and a `created_at` timestamp set to the current local time.
2. WHEN the POS_Service creates an Order, THE POS_Service SHALL create one Order_Item per Cart entry at the moment of Order creation and SHALL set `menu_name_snapshot` to the Menu_Item's name read at that moment, `price_snapshot` to the Menu_Item's price read at that moment, `quantity` to the Cart entry's quantity, and the optional item-level note from the Cart entry.
3. THE POS_Service SHALL ensure `Final_Price = sum(Order_Item.price_snapshot * Order_Item.quantity) - Order.discount` for every Order it creates (correctness invariant).
4. THE POS_Service SHALL ensure each generated `order_number` is unique across all Orders.
5. WHEN a Menu_Item is later edited or deactivated, THE Menu_Service SHALL NOT modify any existing Order_Item's `menu_name_snapshot` or `price_snapshot` (historical integrity invariant).
6. IF Order or Order_Item persistence fails for any reason during Order creation, THEN THE POS_Service SHALL roll back so that neither the Order nor any of its Order_Items remain persisted, and SHALL return a "Failed to create order" error.

### Requirement 10: Cash Payment

**User Story:** As a cashier, I want to take cash payments and have the system calculate change, so that I can complete cash transactions accurately.

#### Acceptance Criteria

1. WHEN the cashier confirms a cash payment with a `cash_received` amount that is a finite number within `[0, 999,999,999.99]`, THE Cash_Payment_Handler SHALL validate that `cash_received >= Final_Price`.
2. IF `cash_received < Final_Price`, THEN THE Cash_Payment_Handler SHALL reject the payment with an "Insufficient cash received" error, SHALL NOT create any Order or Payment, and SHALL preserve the Cart so the cashier can retry.
3. IF `cash_received` is non-numeric, negative, or greater than 999,999,999.99, THEN THE Cash_Payment_Handler SHALL reject the payment with an "Invalid cash amount" error, SHALL NOT create any Order or Payment, and SHALL preserve the Cart so the cashier can retry.
4. WHEN the cashier confirms a valid cash payment, THE Cash_Payment_Handler SHALL compute `change_amount = cash_received - Final_Price`.
5. WHEN the cashier confirms a valid cash payment, THE Cash_Payment_Handler SHALL persist a Payment record with method `CASH`, the `cash_received` value, and the computed `change_amount`, linked to the Order created by the POS_Service.
6. WHEN the Cash_Payment_Handler creates the Order and persists the Payment, THE Cash_Payment_Handler SHALL perform both operations within a single atomic transaction so that neither persists if either fails.
7. THE Cash_Payment_Handler SHALL ensure `change_amount >= 0` for every persisted CASH Payment (correctness invariant).

### Requirement 11: Manual QRIS Payment

**User Story:** As a cashier, I want to confirm QRIS payments manually after the customer scans the cafe QRIS image, so that I can record QRIS sales without integrating any payment gateway.

#### Acceptance Criteria

1. WHEN the cashier selects QRIS as the payment method, THE QRIS_Payment_Handler SHALL display the cafe QRIS image stored at `app_settings.qris_image_path` and the numeric Final_Price on the same screen.
2. IF `app_settings.qris_image_path` is not set or the file at that path is unreadable, THEN THE QRIS_Payment_Handler SHALL display a "QRIS image not configured" message and SHALL NOT show the QRIS confirmation control.
3. WHEN the cashier taps "Confirm QRIS paid" with an optional `qris_reference_note` that is at most 200 characters, THE QRIS_Payment_Handler SHALL create the Order with status `PAID` and a Payment record with method `QRIS`, set `confirmed_by` to the active session user id, set `confirmed_at` to the current local timestamp, and store the `qris_reference_note` (an empty string is treated as no note), all within a single atomic transaction.
4. IF the `qris_reference_note` exceeds 200 characters, THEN THE QRIS_Payment_Handler SHALL reject the confirmation with a "Reference note must be at most 200 characters" error and SHALL NOT create any Order or Payment.
5. IF Order or Payment persistence fails for any reason during QRIS confirmation, THEN THE QRIS_Payment_Handler SHALL roll back so that neither the Order, its Order_Items, nor the Payment remain persisted, SHALL return a "Failed to confirm QRIS payment" error, and SHALL preserve the Cart so the cashier can retry.
6. THE QRIS_Payment_Handler SHALL NOT contact any external payment-verification service.
7. WHILE the cashier has not confirmed QRIS payment, THE QRIS_Payment_Handler SHALL NOT persist any Order, Order_Item, or Payment for the current Cart and SHALL NOT trigger receipt printing.

### Requirement 12: Sales History

**User Story:** As an Owner or Staff user, I want to view past transactions with filters, so that I can review sales activity and reprint receipts.

#### Acceptance Criteria

1. WHEN the user opens Sales History, THE Sales_History_Service SHALL list Orders ordered by `created_at` descending, with `order_number` ascending as a tie-breaker for Orders sharing the same `created_at`.
2. THE Sales_History_Service SHALL support filtering by date range with inclusive boundaries (start at 00:00:00 local time and end at 23:59:59.999 local time), payment method (`CASH` or `QRIS`), and cashier id, combining all provided filters with AND semantics.
3. THE Sales_History_Service SHALL support search by `order_number` using a case-insensitive substring match, treating an empty or whitespace-only search input as no search filter.
4. WHEN the user opens an Order in Sales History, THE Sales_History_Service SHALL return the Order, its Order_Items (with snapshots), and its Payment record.
5. WHEN the user triggers "Reprint receipt" for an Order, THE Printer_Service SHALL print the Order's Receipt using the Receipt format defined in Requirement 22.
6. WHEN an Owner cancels a `PAID` Order, THE Sales_History_Service SHALL set the Order status to `CANCELLED`, record the cancelling user id and a cancellation timestamp, and exclude the Order from Income aggregation.
7. WHEN an Owner refunds a `PAID` Order, THE Sales_History_Service SHALL set the Order status to `REFUNDED`, record the refunding user id and a refund timestamp, and exclude the Order from Income aggregation.
8. IF an Order's status is already `CANCELLED` or `REFUNDED`, THEN THE Sales_History_Service SHALL reject any further status change with an "Order is already finalized" error and SHALL preserve the Order's current status.
9. IF a Sales History detail, reprint, cancel, or refund request references an `order_id` that does not exist, THEN THE Sales_History_Service SHALL reject the request with an "Order not found" error and SHALL NOT modify any data.
10. IF a date-range filter has a start date greater than its end date, THEN THE Sales_History_Service SHALL reject the request with an "Invalid date range" error and SHALL NOT return any results.

### Requirement 13: Order Status Transitions

**User Story:** As an Owner, I want order statuses to follow valid transitions, so that financial records cannot be corrupted by invalid state changes.

#### Acceptance Criteria

1. WHEN an Order is persisted by the POS_Service, THE POS_Service SHALL set its status to `PAID` and that value SHALL be visible to subsequent reads of the Order.
2. THE Sales_History_Service SHALL permit only the transitions `PAID → CANCELLED` and `PAID → REFUNDED`, and SHALL reject the identity transition `PAID → PAID` and any transition originating from `CANCELLED` or `REFUNDED`.
3. IF a status transition request does not match one of the permitted transitions in clause 2, THEN THE Sales_History_Service SHALL reject the request with an "Invalid status transition" error and SHALL preserve the Order's existing status.

### Requirement 14: Expense Management

**User Story:** As an Owner, I want to record and review cafe expenses by category, so that I can track operating costs.

#### Acceptance Criteria

1. WHEN an Owner submits the Create Expense form with a category, an amount, a date, and an optional note, THE Expense_Service SHALL validate that the category, amount, and date are all provided, that the amount is a number greater than 0 and less than or equal to 999,999,999.99, and that the optional note is at most 500 characters, and SHALL persist an expense record with the submitted values.
2. THE Expense_Service SHALL accept only expense categories from the set {`SALARY`, `INGREDIENTS`, `MAINTENANCE`, `ELECTRICITY`, `WATER`, `RENT`, `EVENT`, `OTHER`}.
3. IF the submitted expense amount is less than or equal to 0 or greater than 999,999,999.99, THEN THE Expense_Service SHALL reject the request with an "Amount must be greater than zero and at most 999,999,999.99" error and SHALL NOT persist any expense record.
4. IF the submitted category on a create or update request is not one of the values listed in clause 2, THEN THE Expense_Service SHALL reject the request with an "Invalid expense category" error and SHALL NOT persist any change.
5. WHEN an Owner edits an expense, THE Expense_Service SHALL update only the fields included in the request, SHALL re-apply the validation rules in clauses 1, 2, and 3 to the updated fields, and SHALL preserve the original `id` and `created_at`.
6. WHEN an Owner deletes an expense, THE Expense_Service SHALL remove the expense record.
7. IF an edit or delete request references an expense id that does not exist, THEN THE Expense_Service SHALL reject the request with an "Expense not found" error and SHALL NOT modify any expense record.
8. THE Expense_Service SHALL reject all create, update, and delete requests from Staff sessions with an "Insufficient permissions" error.
9. WHEN an Owner opens the Expenses page, THE Expense_Service SHALL return expense records ordered by date descending and SHALL support filtering by date range and by Expense_Category.

### Requirement 15: Income Tracking

**User Story:** As an Owner, I want income to be derived automatically from completed sales, so that I do not need to enter income manually.

#### Acceptance Criteria

1. THE Bookkeeping_Service SHALL compute total Income for a period defined by a start timestamp and an end timestamp as the sum of `Final_Price` across all Orders with status `PAID` whose `created_at` is greater than or equal to the start timestamp and less than or equal to the end timestamp.
2. THE Bookkeeping_Service SHALL compute cash Income for the period as the sum of `Final_Price` across the same Orders whose linked Payment record has method `CASH`.
3. THE Bookkeeping_Service SHALL compute QRIS Income for the period as the sum of `Final_Price` across the same Orders whose linked Payment record has method `QRIS`.
4. THE Bookkeeping_Service SHALL ensure `cash_income + qris_income = total_income` for every period (correctness invariant).
5. THE Bookkeeping_Service SHALL exclude Orders with status `CANCELLED` or `REFUNDED` from total Income, cash Income, and QRIS Income.
6. IF a period contains zero Orders with status `PAID`, THEN THE Bookkeeping_Service SHALL return 0 for total Income, cash Income, and QRIS Income.

### Requirement 16: Bookkeeping

**User Story:** As an Owner, I want a bookkeeping view that combines income and expenses for a chosen period, so that I can see the cafe's profitability at a glance.

#### Acceptance Criteria

1. WHEN an Owner opens the Bookkeeping page, THE Bookkeeping_Service SHALL default the period filter to `Today` and SHALL compute total income, total expenses, net profit, cash income, QRIS income, expense totals grouped by Expense_Category, and sales totals grouped by Menu_Item using `menu_name_snapshot` for the selected period.
2. THE Bookkeeping_Service SHALL support the period filters {`Today`, `This Week`, `This Month`, `Custom Range`} with the following local-time boundaries: `Today` from 00:00:00 to 23:59:59.999 of the current calendar day, `This Week` from 00:00:00 of the most recent Monday to 23:59:59.999 of the following Sunday, `This Month` from 00:00:00 of the first day to 23:59:59.999 of the last day of the current calendar month.
3. WHEN the period filter is `Custom Range`, THE Bookkeeping_Service SHALL accept a start date and end date, validate that start date is less than or equal to end date, and use inclusive local-time boundaries (00:00:00 of the start date to 23:59:59.999 of the end date), and SHALL include only Orders with status `PAID`.
4. IF the custom range start date is greater than the end date, THEN THE Bookkeeping_Service SHALL reject the request with an "Invalid date range" error and SHALL NOT return any aggregates.
5. THE Bookkeeping_Service SHALL compute net profit as `total_income - total_expenses` for the selected period.
6. IF the selected period contains zero PAID Orders and zero expenses, THEN THE Bookkeeping_Service SHALL return 0 for all numeric aggregates and empty lists for both groupings.

### Requirement 17: PDF Report Generation

**User Story:** As an Owner, I want to export PDF reports for daily, weekly, monthly, sales, expense, profit/loss, and shift summaries, so that I can archive and share cafe performance.

#### Acceptance Criteria

1. WHEN an Owner triggers PDF generation for a chosen report type and period, THE Report_Generator SHALL produce a PDF file containing the cafe name, cafe address, and cafe phone read from `app_settings`, the report type, the period start date, the period end date, the generated-at timestamp in local time, and the totals and breakdowns defined for the chosen report type.
2. THE Report_Generator SHALL support the report types {`Daily`, `Weekly`, `Monthly`, `Sales`, `Expense`, `Profit_Loss`, `Shift`}.
3. WHEN the user chooses a save location, THE Report_Generator SHALL write the PDF to the chosen file system path.
4. IF the chosen save location is not writable, THEN THE Report_Generator SHALL return a "Cannot write to selected location" error and SHALL NOT leave any partial file at the chosen path.
5. THE Report_Generator SHALL compute totals using the same calculations as Bookkeeping_Service when the report's period start date and period end date match a Bookkeeping_Service period (data consistency invariant).
6. IF a Staff session triggers a PDF-generation request, THEN THE Report_Generator SHALL reject the request with an "Insufficient permissions" error and SHALL NOT produce any PDF file.
7. IF the chosen period has a start date greater than its end date, THEN THE Report_Generator SHALL reject the request with an "Invalid date range" error and SHALL NOT produce any PDF file.
8. IF the chosen period contains no underlying data, THEN THE Report_Generator SHALL still produce a PDF file with the header information from clause 1, 0 for all numeric totals, and explicit "no data" placeholders for each breakdown section.

### Requirement 18: Shift Scheduling

**User Story:** As an Owner, I want to schedule, edit, and delete staff shifts, and Staff users want to see only their own shifts, so that scheduling is clear and private.

#### Acceptance Criteria

1. WHEN an Owner creates a Shift with a Staff user id, date, start time, end time, and an optional note of at most 200 characters that pass the validations in clauses 2, 3, and 4, THE Shift_Service SHALL persist the Shift.
2. IF the submitted Shift end time is less than or equal to the start time, THEN THE Shift_Service SHALL reject the request with an "End time must be after start time" error and SHALL NOT persist any Shift.
3. IF a Shift create or update request is missing the staff user id, date, start time, or end time, THEN THE Shift_Service SHALL reject the request with a validation error indicating the missing field and SHALL NOT modify any Shift record.
4. IF a Shift create or update request references a `user_id` that does not exist or does not have role `STAFF`, THEN THE Shift_Service SHALL reject the request with an "Invalid staff user" error and SHALL NOT modify any Shift record.
5. WHEN an Owner edits a Shift with values that pass the validations in clauses 2, 3, and 4, THE Shift_Service SHALL update the Shift record.
6. WHEN an Owner deletes a Shift, THE Shift_Service SHALL remove the Shift record.
7. WHEN an Owner opens the Shifts page, THE Shift_Service SHALL return all Shifts within the selected period filter from the set {`This Week`, `This Month`, `Custom Range`} ordered by `date` ascending and `start_time` ascending as a tie-breaker.
8. WHEN a Staff user opens the My Shift page, THE Shift_Service SHALL return only Shifts whose `user_id` equals the active session user id, ordered by `date` ascending and `start_time` ascending as a tie-breaker.

### Requirement 19: Cafe Events

**User Story:** As an Owner, I want to create cafe events that appear on the dashboard, so that the team is aware of upcoming activities.

#### Acceptance Criteria

1. WHEN an Owner submits a Cafe_Event with a title between 1 and 100 characters after trimming leading and trailing whitespace, a date value, and an optional description of up to 500 characters, THE Event_Service SHALL persist the Cafe_Event and return a success response containing the identifier of the persisted Cafe_Event.
2. IF a Cafe_Event create or update request contains a title that is empty, contains only whitespace, or exceeds 100 characters after trimming, THEN THE Event_Service SHALL reject the request with a "Title is required and must be 1 to 100 characters" error and SHALL NOT persist any change.
3. IF a Cafe_Event create or update request contains a missing or unparseable date, or a description exceeding 500 characters, THEN THE Event_Service SHALL reject the request with a validation error indicating which field is invalid and SHALL NOT persist any change.
4. WHEN the Dashboard is requested, THE Dashboard_Service SHALL include in an "Upcoming events" list all Cafe_Events whose date is greater than or equal to the current date, ordered by date ascending with creation time ascending as a tie-breaker, and limited to the next 5 Cafe_Events to match Requirement 20.
5. WHEN a user opens the Events page, THE Event_Service SHALL return all Cafe_Events ordered by date ascending with creation time ascending as a tie-breaker, returning an empty list if no Cafe_Events exist.
6. IF a create, update, or delete request for a Cafe_Event originates from a Staff session, THEN THE Event_Service SHALL reject the request with an "Insufficient permissions" error and SHALL NOT modify any Cafe_Event record.

### Requirement 20: Dashboard Metrics

**User Story:** As an Owner, I want a dashboard summarizing today's and this month's performance, so that I can monitor the cafe at a glance.

#### Acceptance Criteria

1. WHEN an Owner opens the Dashboard, THE Dashboard_Service SHALL return today's total sales, today's transaction count, this month's income, this month's expenses, this month's net profit, today's best-selling Menu_Item by total quantity sold, the count of Staff users with `active=true`, and the next five upcoming Cafe_Events ordered by date ascending with creation time ascending as a tie-breaker.
2. THE Dashboard_Service SHALL define "today" as the local-time period from 00:00:00 to 23:59:59.999 of the current calendar day, and "this month" as the local-time period from 00:00:00 of the first day to 23:59:59.999 of the last day of the current calendar month.
3. THE Dashboard_Service SHALL provide chart data for daily sales over the 30 days ending today, weekly sales over the 12 weeks ending in the current week, monthly sales over the 12 months ending in the current month, top five Menu_Items by total quantity sold for the current month grouped by `menu_name_snapshot`, and total expenses grouped by Expense_Category for the current month.
4. THE Dashboard_Service SHALL exclude Orders with status `CANCELLED` or `REFUNDED` from total sales, transaction count, income, net profit, best-selling Menu_Item, daily sales chart, weekly sales chart, monthly sales chart, and top Menu_Items chart.
5. IF no Order with status `PAID` exists for today, THEN THE Dashboard_Service SHALL return null for today's best-selling Menu_Item.
6. IF a Staff session requests Dashboard metrics, THEN THE Dashboard_Service SHALL reject the request with an "Insufficient permissions" error and SHALL NOT return any Dashboard metrics.

### Requirement 21: Thermal Printer Configuration

**User Story:** As an Owner, I want to configure the thermal printer, paper size, auto-print behavior, and copy count, so that receipts print correctly for my hardware.

#### Acceptance Criteria

1. WHEN an Owner opens Printer Settings, THE Printer_Service SHALL list the printers visible to the operating system, returning an empty list if no printers are visible.
2. WHEN an Owner selects a printer from the list returned by clause 1, THE Settings_Service SHALL persist the selected printer's name as `default_printer_name` in `app_settings`.
3. WHEN an Owner submits a paper-size value of `58mm` or `80mm`, THE Settings_Service SHALL persist `receipt_paper_size` in `app_settings`.
4. IF an Owner submits a paper-size value other than `58mm` or `80mm`, THEN THE Settings_Service SHALL reject the request with an "Invalid paper size" error and SHALL preserve the existing `receipt_paper_size`.
5. WHEN an Owner toggles "Auto print after payment", THE Settings_Service SHALL persist `auto_print_after_payment` as a boolean in `app_settings`.
6. WHEN an Owner submits a copy-count integer in the range 1 to 5 inclusive, THE Settings_Service SHALL persist `receipt_copy_count` in `app_settings`.
7. IF an Owner submits a copy-count value that is non-integer, less than 1, or greater than 5, THEN THE Settings_Service SHALL reject the request with a "Copy count must be an integer between 1 and 5" error and SHALL preserve the existing `receipt_copy_count`.
8. WHEN an Owner triggers "Test print" and `app_settings.default_printer_name` is set, THE Printer_Service SHALL print a one-page test Receipt to that printer.
9. IF an Owner triggers "Test print" and `app_settings.default_printer_name` is not set, THEN THE Printer_Service SHALL reject the request with a "No printer configured" error and SHALL NOT attempt any print operation.
10. IF the configured printer is not available at print time, THEN THE Printer_Service SHALL return a "Printer not found or offline" error.

### Requirement 22: Receipt Printing

**User Story:** As a cashier, I want a clean receipt to print after each completed payment, so that the customer receives accurate proof of purchase.

#### Acceptance Criteria

1. WHILE `app_settings.auto_print_after_payment` is `true`, WHEN a Payment is persisted for an Order, THE Printer_Service SHALL print a Receipt for that Order within 2 seconds of Payment persistence.
2. THE Receipt SHALL include the cafe name, cafe address, order number, cashier username, the Order's date and time in the local time zone, each Order_Item with quantity, unit price, and line subtotal, the discount amount, the Final_Price, the payment method, the cash_received and change_amount when the method is CASH, the QRIS confirmation status when the method is QRIS, and a thank-you message.
3. WHEN auto-print after payment is invoked under clause 1 and `app_settings.receipt_copy_count` is greater than 1, THE Printer_Service SHALL print the Receipt the configured number of times.
4. WHEN the cashier triggers "Reprint receipt" from Sales History, THE Printer_Service SHALL print exactly one copy of the Order's Receipt regardless of `receipt_copy_count`.
5. IF a print operation fails, THEN THE Printer_Service SHALL surface a "Failed to print receipt" error to the cashier and SHALL NOT alter the Order or Payment records.
6. THE Printer_Service SHALL format the Receipt with a maximum line width of 32 characters when `app_settings.receipt_paper_size` is `58mm` and 48 characters when `app_settings.receipt_paper_size` is `80mm`.
7. IF a print operation does not complete within 30 seconds, THEN THE Printer_Service SHALL abort the operation, surface a "Print timed out" error to the cashier, and SHALL NOT alter the Order or Payment records.

### Requirement 23: App Settings

**User Story:** As an Owner, I want to configure cafe identity and the QRIS image, so that receipts and the QRIS payment screen reflect my business.

#### Acceptance Criteria

1. WHEN an Owner submits the App Settings form with `cafe_name` of 1 to 80 characters after trimming, `cafe_address` of 0 to 200 characters, and `cafe_phone` of 0 to 32 characters, THE Settings_Service SHALL persist the values to `app_settings`.
2. IF the submitted `cafe_name` is empty, contains only whitespace, or exceeds 80 characters after trimming, THEN THE Settings_Service SHALL reject the request with a "Cafe name must be 1 to 80 characters" error and SHALL preserve the existing `app_settings` values.
3. IF the submitted `cafe_address` exceeds 200 characters or `cafe_phone` exceeds 32 characters, THEN THE Settings_Service SHALL reject the request with a validation error indicating the failing field and SHALL preserve the existing `app_settings` values.
4. WHEN an Owner uploads a QRIS image of format JPEG or PNG and size at most 2 MB, THE Settings_Service SHALL store the image inside the application data directory and SHALL persist the relative path as `qris_image_path`.
5. IF an uploaded QRIS image is not in JPEG or PNG format or exceeds 2 MB, THEN THE Settings_Service SHALL reject the upload with an "Invalid QRIS image format or size" error and SHALL NOT modify `qris_image_path`.
6. IF an Owner attempts to set a file path that resolves outside the application data directory, THEN THE Settings_Service SHALL reject the request with an "Invalid file path" error (path-traversal protection) and SHALL preserve the existing `app_settings` values.
7. WHEN any setting in `app_settings` is updated, THE Settings_Service SHALL apply the change to subsequent reads without requiring an app restart.

### Requirement 24: Audio Feedback (Sensory UI)

**User Story:** As a cashier, I want optional audio feedback for key actions, so that I get subtle confirmation without relying on it as the only signal.

#### Acceptance Criteria

1. WHILE Sound_Setting is `false`, THE Audio_Service SHALL NOT play any sound.
2. WHILE Sound_Setting is `true`, THE Audio_Service SHALL play a tap sound when an item is added to or removed from the Cart, a confirm sound when a cash or QRIS payment is confirmed, a success sound when a transaction completes, an error sound when a transaction or print fails, and an open or close sound when a modal opens or closes.
3. THE Audio_Service SHALL NOT play any sound on hover events, scroll events, focus events, or any input event other than those enumerated in clause 2.
4. THE Audio_Service SHALL expose a `useAppSound` hook providing `playTap`, `playConfirm`, `playError`, `playSuccess`, `playOpen`, and `playClose`.
5. WHEN any action listed in clause 2 occurs, regardless of Sound_Setting, THE NEFO_POS_App SHALL produce an observable visual state change—such as a button press state, a modal animation, or a status indicator—within 100 milliseconds.
6. WHEN the Audio_Service is invoked under clause 2, THE Audio_Service SHALL begin sound playback within 150 milliseconds of the triggering event.
7. IF an audio file fails to load or fails to play, THEN THE Audio_Service SHALL silently suppress the sound, SHALL NOT block the triggering action, and SHALL NOT suppress the visual feedback required by clause 5.

### Requirement 25: Visual Identity and Theme

**User Story:** As an Owner, I want the app to look modern, clean, and on-brand, so that the cafe presents a professional image.

#### Acceptance Criteria

1. THE NEFO_POS_App SHALL use a daisyUI custom theme named `nefo` with primary `#1784cb`, primary-content `#ffffff`, secondary `#0f5f99`, accent `#38bdf8`, neutral `#0f172a`, base-100 `#ffffff`, base-200 `#f8fbff`, base-300 `#e6f2fb`, info `#0ea5e9`, success `#22c55e`, warning `#f59e0b`, and error `#ef4444`.
2. THE NEFO_POS_App SHALL use semantic Tailwind and daisyUI classes for color (for example `btn-primary`, `bg-base-100`, `text-base-content`) and SHALL NOT use inline hex codes, RGB values, HSL values, or named CSS colors in component code.
3. THE NEFO_POS_App SHALL render destructive actions (delete, cancel order, refund order, deactivate staff, restore database) with `btn-error`, primary actions (checkout, save, confirm payment, create) with `btn-primary`, and secondary actions (close, cancel form, navigate back) with `btn-outline` or `btn-ghost`.
4. THE NEFO_POS_App SHALL meet a minimum text contrast ratio of 4.5 to 1 against its background for body text and 3.0 to 1 for text that is at least 18 pt or 14 pt bold.
5. THE NEFO_POS_App SHALL provide a visible label adjacent to or inside every form field, programmatically associated with that field.
6. THE NEFO_POS_App SHALL support keyboard navigation across all interactive controls, including tab navigation in DOM order and activation via the Enter or Space key.
7. THE NEFO_POS_App SHALL display a visible focus indicator on every interactive control while it has keyboard focus.

### Requirement 26: Animation Standards

**User Story:** As a cashier, I want animations to feel quick and consistent, so that the app feels responsive during busy periods.

#### Acceptance Criteria

1. THE NEFO_POS_App SHALL keep the duration of every user-initiated animation between 150 milliseconds and 300 milliseconds inclusive.
2. THE NEFO_POS_App SHALL use ease-out timing for entrance animations and ease-in timing for exit animations.
3. WHEN an interactive element is in the pressed state, THE NEFO_POS_App SHALL apply a scale transform of exactly 0.98 for the duration of the press.
4. WHEN multiple elements animate together as a single sequence, THE NEFO_POS_App SHALL stagger their start times by between 1 millisecond and 50 milliseconds inclusive between consecutive elements.
5. WHILE a modal is open, THE NEFO_POS_App SHALL render a background overlay behind the modal at 50 percent opacity.
6. WHERE the operating system reports a "reduced motion" preference, THE NEFO_POS_App SHALL replace each animation defined in clauses 1 through 5 with an instantaneous state change.

### Requirement 27: Empty and Error States

**User Story:** As a user, I want clear empty and error states, so that I always know what to do next.

#### Acceptance Criteria

1. WHILE the Menu_Item list visible to the active session is empty, THE NEFO_POS_App SHALL display a "No menu yet" empty state, providing an "Add menu item" primary action when the active session has role `OWNER` and a "Contact your owner to add menu items" message when the active session has role `STAFF`.
2. WHILE Sales History contains zero Orders for the currently applied filters, THE NEFO_POS_App SHALL display a "No transactions found" empty state.
3. WHILE the Expenses list is empty for the currently applied filters, THE NEFO_POS_App SHALL display a "No expenses yet" empty state, providing an "Add expense" primary action when the active session has role `OWNER` and providing no action when the active session has role `STAFF`.
4. WHILE the Shifts view contains zero Shifts for the currently selected period, THE NEFO_POS_App SHALL display a "No shifts scheduled" empty state.
5. WHILE the Events list contains zero Cafe_Events with date on or after the current date, THE NEFO_POS_App SHALL display a "No upcoming events" empty state.
6. IF a form is submitted with one or more required fields empty, THEN THE NEFO_POS_App SHALL display an inline "This field is required" error next to every empty required field simultaneously, SHALL move keyboard focus to the first such field, and SHALL NOT submit the form.
7. WHEN a user enters a non-empty value into a field that is showing the "This field is required" error, THE NEFO_POS_App SHALL clear that inline error before the next render and SHALL NOT require resubmission to clear the error.
8. IF data fetching for Sales History, Expenses, Shifts, or Events fails, THEN THE NEFO_POS_App SHALL display an error state distinct from the empty state, including the failure description and a "Retry" action.

### Requirement 28: IPC Boundary and Renderer Security

**User Story:** As an Owner, I want strict separation between the renderer and Node.js, so that the renderer cannot access the file system or database directly.

#### Acceptance Criteria

1. WHEN the Main_Process creates the Renderer_Process, THE NEFO_POS_App SHALL configure the Renderer_Process with `contextIsolation: true` and `nodeIntegration: false`.
2. THE IPC_Bridge SHALL expose exactly the following allow-listed channels and no others: `setup.createOwner`, `auth.login`, `auth.logout`, `auth.getSession`, `menu.create`, `menu.update`, `menu.delete`, `menu.list`, `category.create`, `category.update`, `category.delete`, `category.list`, `order.create`, `payment.confirmCash`, `payment.confirmQris`, `report.generatePdf`, `printer.list`, `printer.test`, `printer.printReceipt`, `expense.create`, `expense.update`, `expense.delete`, `expense.list`, `shift.create`, `shift.update`, `shift.delete`, `shift.list`, `event.create`, `event.update`, `event.delete`, `event.list`, `staff.create`, `staff.update`, `staff.resetPassword`, `staff.deactivate`, `staff.list`, `settings.get`, `settings.update`, `dashboard.get`, `bookkeeping.get`, `sales.list`, `sales.detail`, `sales.cancel`, `sales.refund`, `database.backup`, and `database.restore`.
3. IF the Renderer_Process invokes an IPC channel that is not in the allow-list defined in clause 2, THEN THE IPC_Bridge SHALL reject the call with an "Unknown IPC channel" error, SHALL NOT execute any service action, and SHALL NOT modify any persisted data.
4. THE Renderer_Process SHALL access the database, file system, and printer only through IPC_Bridge channels.
5. THE Renderer_Process SHALL NOT use Node.js APIs directly, including `require`, `process`, `fs`, `child_process`, or any equivalent runtime API.

### Requirement 29: Input Validation Across Services

**User Story:** As an Owner, I want all incoming IPC payloads validated server-side, so that bad data cannot corrupt the database.

#### Acceptance Criteria

1. WHEN the IPC_Bridge receives an IPC call on any allow-listed channel, THE IPC_Bridge SHALL validate the payload against the typed schema registered for that channel before passing it to a service.
2. IF a payload fails schema validation, THEN THE IPC_Bridge SHALL reject the call with a "Validation failed" error including the failing field name and the specific validation rule violated, and SHALL NOT invoke any service.
3. THE Menu_Service, POS_Service, Cash_Payment_Handler, QRIS_Payment_Handler, Expense_Service, Shift_Service, Event_Service, Staff_Management_Service, and Settings_Service SHALL each re-validate their inputs against the same constraints enforced at the IPC_Bridge layer.
4. IF a service-level re-validation fails, THEN the service SHALL reject the call with a "Validation failed" error including the failing field name and SHALL NOT modify any persisted data.

### Requirement 30: Backup and Restore

**User Story:** As an Owner, I want to back up and restore the database file, so that I can recover from disk failure or move to a new machine.

#### Acceptance Criteria

1. WHEN an Owner triggers "Backup database" and selects a writable target location, THE Database_Service SHALL copy the active SQLite database file to the chosen location with a file name that includes a timestamp in `YYYYMMDD-HHMMSS` format and SHALL display a confirmation indicating the resulting file path within 30 seconds for databases up to 100 MB.
2. IF a backup operation fails because the target location is not writable, the disk has insufficient free space, or the copy is interrupted, THEN THE Database_Service SHALL abort the backup, SHALL display an error indicating the failure reason, and SHALL leave the active database file unchanged.
3. WHEN an Owner triggers "Restore database", selects a backup file, and confirms a destructive-replace prompt, THE Database_Service SHALL create a safety copy of the current active database with a timestamp in `YYYYMMDD-HHMMSS` format, SHALL replace the active database file with the chosen backup, SHALL re-run any pending migrations, and SHALL display a prompt instructing the user to restart the application.
4. IF migration fails after a restore operation replaces the active database, THEN THE Database_Service SHALL roll back the active database to the safety copy taken before the restore, SHALL display an error indicating the restore was reverted, and SHALL leave the application in its pre-restore state.
5. IF the chosen backup file does not match the SQLite database file format or fails a SQLite integrity check, THEN THE Database_Service SHALL reject the restore with an "Invalid backup file" error and SHALL leave the active database file unchanged.
6. IF a Staff session triggers a backup or restore request, THEN THE Database_Service SHALL reject the request with an "Insufficient permissions" error and SHALL leave the active database file unchanged.

### Requirement 31: Extensibility for Future Integrations

**User Story:** As a product owner, I want the architecture to leave room for future payment gateways, cloud sync, and inventory, so that v2 features do not require a rewrite.

#### Acceptance Criteria

1. THE NEFO_POS_App SHALL define a single payment-method interface used by the POS_Service such that adding a new payment method (for example a future payment gateway) requires implementing only that interface and registering the implementation, with no changes to the POS_Service Order-creation flow.
2. THE NEFO_POS_App SHALL route all database access through Database_Service such that introducing a remote sync layer requires changes only inside Database_Service, with no changes to the Renderer_Process.
3. THE NEFO_POS_App SHALL route all printing through Printer_Service such that switching the print backend among `electron-pos-printer`, `webContents.print`, and raw ESC/POS requires only a configuration change, with no changes to UI components.
4. THE Renderer_Process SHALL NOT contain any direct database, printer, or payment-gateway client code, accessing all such capabilities only through the IPC_Bridge channels defined in Requirement 28.
