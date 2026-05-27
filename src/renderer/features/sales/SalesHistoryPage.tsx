/**
 * SalesHistoryPage — list / detail / reprint / cancel / refund for
 * past Orders (Req 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 27.2,
 * 27.8).
 *
 * Mounted at `/sales` by `nav.tsx` and reachable by every
 * authenticated session. The page renders one of two shapes based
 * on the active role:
 *
 *   - Owner   → full Sales History view.
 *               Lists every Order (the service applies no
 *               cashier scope for Owner sessions). The detail
 *               panel exposes Reprint, Cancel, and Refund actions
 *               (Req 12.5, 12.6, 12.7); Cancel and Refund are
 *               additionally Owner-only at the IPC boundary
 *               (`ROLE_MATRIX`).
 *   - Staff   → scoped Sales History view.
 *               The service forces `cashier_id = session.userId`
 *               on every list / detail call (Req 4.4, Property 19),
 *               so the page does not even render the cashier
 *               filter for Staff sessions. The detail panel still
 *               exposes Reprint (Req 12.5, 22.1 — `printer.printReceipt`
 *               is `ANY`); Cancel / Refund are hidden because the
 *               IPC boundary would reject them anyway.
 *
 * Filter bar (Req 12.2, 12.3):
 *   - Date range (`from` / `to`) with inclusive boundaries. An
 *     invalid range pauses the query (matches the pattern in
 *     `ExpensesPage`) so the user can finish typing before the
 *     list flashes an error.
 *   - Payment method dropdown (CASH / QRIS / All).
 *   - Cashier dropdown (Owner only) populated from `staff.list`
 *     plus an "All cashiers" sentinel and the Owner themselves.
 *   - Order-number search (case-insensitive substring); empty /
 *     whitespace-only input is treated as "no search" by the
 *     service (Req 12.3).
 *
 * List ordering (Req 12.1, Property 30):
 *   The renderer renders rows in the order returned by the service
 *   (`created_at DESC, order_number ASC`); the page does not
 *   re-sort. Each row shows order number, date/time, cashier,
 *   payment method, and final price. Clicking a row opens the
 *   detail panel.
 *
 * Detail panel (Req 12.4):
 *   When a row is selected the page fetches `sales.detail` for
 *   that id and renders a modal / right-side panel showing:
 *
 *     - Order header (number, status, cashier, created at)
 *     - Items table (snapshot name, qty, price snapshot, line
 *       total, optional note)
 *     - Subtotal / discount / final price
 *     - Payment block (method + cash received / change for CASH;
 *       reference note for QRIS; confirmed-by / confirmed-at
 *       audit fields for both)
 *     - Action buttons:
 *         · Reprint (every authenticated session) →
 *           `printer.printReceipt({ orderId, copies: 1 })` —
 *           Req 12.5, 22.1.
 *         · Cancel (Owner only, status === PAID) →
 *           `sales.cancel({ id })` — Req 12.6, 13.2.
 *         · Refund (Owner only, status === PAID) →
 *           `sales.refund({ id })` — Req 12.7, 13.2.
 *
 * Empty / error states (Req 27.2, 27.8):
 *   - Empty: when the filtered list is empty the page renders the
 *     shared "No transactions found" empty state (Req 27.2).
 *   - Error: when the IPC fetch fails the page renders a distinct
 *     alert with the failure description and a "Retry" action so
 *     the user can re-trigger the query without remounting the
 *     page (Req 27.8). The detail panel applies the same
 *     empty / error pattern to its own fetch.
 *
 * @see design.md §Service Catalogue (Sales_History_Service)
 * @see Requirements 4.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7,
 *      12.8, 12.9, 12.10, 13.2, 22.1, 27.2, 27.8
 */
import { useId, useMemo, useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  OrderStatus,
  PAYMENT_METHOD_VALUES,
  PaymentMethod,
  type IsoDate,
  type MoneyString,
  type OrderListItem,
  type SalesListFilters,
} from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useAppSound, useModalSounds } from '../../hooks/useAppSound';
import { EmptyState, ErrorState } from '../../components/ui';
import {
  SEARCH_MAX_LENGTH,
  validateSalesRange,
  validateSalesSearch,
} from './sales.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Stable query-key prefix so we can invalidate every variant at once. */
const SALES_LIST_KEY = 'sales.list' as const;
const SALES_DETAIL_KEY = 'sales.detail' as const;
const STAFF_LIST_KEY = ['staff.list'] as const;

/** Sentinel for the "All payment methods" filter chip. */
const ALL_METHODS = '__ALL__' as const;
type PaymentMethodFilter = PaymentMethod | typeof ALL_METHODS;

/** Sentinel for the "All cashiers" cashier filter option. */
const ALL_CASHIERS = '__ALL__' as const;
type CashierFilter = string | typeof ALL_CASHIERS;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Render a money string as `Rp 1.234.567,89` for display only.
 * Mirrors the helper in `ExpensesPage` so the renderer presents
 * money consistently across pages.
 */
function formatMoney(value: MoneyString | string): string {
  const [intPart, fracPart = ''] = value.split('.');
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fracPart.length > 0 ? `Rp ${grouped},${fracPart}` : `Rp ${grouped}`;
}

/**
 * Render an `IsoDateTime` (`new Date().toISOString()`) as a readable
 * local date+time string. We rely on the platform's locale for
 * formatting; the underlying instant is unambiguous because the
 * service returns ISO-8601 with a `Z` suffix.
 */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

/**
 * Translate an `OrderStatus` value into a daisyUI badge class so
 * the visual identity stays consistent with destructive / neutral
 * action coloring (Req 25.3).
 */
function statusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case OrderStatus.PAID:
      return 'badge badge-success';
    case OrderStatus.CANCELLED:
      return 'badge badge-error';
    case OrderStatus.REFUNDED:
      return 'badge badge-warning';
    default:
      return 'badge';
  }
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function SalesHistoryPage(): JSX.Element {
  const { isOwner, session } = useAuth();
  const queryClient = useQueryClient();

  // Filter state. The cashier filter is initialised to `ALL_CASHIERS`
  // for Owner sessions; Staff sessions never read this value (the
  // service auto-scopes them) but we keep the field to share the
  // build-payload helper.
  const [paymentMethodFilter, setPaymentMethodFilter] =
    useState<PaymentMethodFilter>(ALL_METHODS);
  const [cashierFilter, setCashierFilter] = useState<CashierFilter>(
    ALL_CASHIERS,
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Validate filters. Invalid range pauses the IPC fetch.
  const rangeError = useMemo(
    () => validateSalesRange(fromDate, toDate),
    [fromDate, toDate],
  );
  const searchValidation = useMemo(
    () => validateSalesSearch(searchInput),
    [searchInput],
  );

  // Build the list payload only when every active filter is valid.
  // Staff sessions omit `cashierId` because the service forces it
  // to `session.userId` regardless (Req 4.4, Property 19).
  const listPayload = useMemo<SalesListFilters>(() => {
    const payload: SalesListFilters = {};
    const trimmedFrom = fromDate.trim();
    const trimmedTo = toDate.trim();
    if (trimmedFrom.length > 0) payload.from = trimmedFrom as IsoDate;
    if (trimmedTo.length > 0) payload.to = trimmedTo as IsoDate;
    if (paymentMethodFilter !== ALL_METHODS) {
      payload.paymentMethod = paymentMethodFilter;
    }
    if (
      isOwner &&
      cashierFilter !== ALL_CASHIERS &&
      cashierFilter.length > 0
    ) {
      payload.cashierId = cashierFilter;
    }
    if (
      searchValidation.kind === 'ok' &&
      searchValidation.value !== null
    ) {
      payload.search = searchValidation.value;
    }
    return payload;
  }, [
    fromDate,
    toDate,
    paymentMethodFilter,
    cashierFilter,
    searchValidation,
    isOwner,
  ]);

  const filtersValid =
    rangeError === undefined && searchValidation.kind === 'ok';

  const ordersQuery = useQuery({
    queryKey: [SALES_LIST_KEY, listPayload],
    queryFn: () => invokeIpc('sales.list', listPayload),
    enabled: filtersValid,
  });

  // Owner-only: load staff list to populate the cashier dropdown.
  // We also include the Owner themselves as a selectable cashier
  // because Owners can ring up sales too (the cashier_id on those
  // Orders is the Owner's userId).
  const staffQuery = useQuery({
    queryKey: STAFF_LIST_KEY,
    queryFn: () => invokeIpc('staff.list', {}),
    enabled: isOwner,
  });

  /* ------------------------------------------------------------------
   * Render shell
   * ----------------------------------------------------------------*/

  const headerTitle = 'Sales History';

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">{headerTitle}</h1>
      </header>

      <SalesFilterBar
        isOwner={isOwner}
        ownerUserId={session?.userId ?? null}
        ownerUsername={session?.username ?? null}
        paymentMethodFilter={paymentMethodFilter}
        cashierFilter={cashierFilter}
        fromDate={fromDate}
        toDate={toDate}
        searchInput={searchInput}
        rangeError={rangeError}
        searchError={
          searchValidation.kind === 'error'
            ? searchValidation.message
            : undefined
        }
        staffOptions={staffQuery.data?.users ?? []}
        staffLoading={isOwner && staffQuery.isLoading}
        onPaymentMethodChange={setPaymentMethodFilter}
        onCashierChange={setCashierFilter}
        onFromChange={setFromDate}
        onToChange={setToDate}
        onSearchChange={setSearchInput}
      />

      <SalesListBody
        ordersQuery={ordersQuery}
        filtersValid={filtersValid}
        onSelectOrder={setSelectedOrderId}
      />

      {selectedOrderId !== null && (
        <SalesDetailModal
          orderId={selectedOrderId}
          isOwner={isOwner}
          onClose={() => setSelectedOrderId(null)}
          onTransitioned={() => {
            // After cancel/refund the list and the detail both need
            // to refetch so the row badge and the detail status
            // reflect the new terminal state.
            void queryClient.invalidateQueries({
              queryKey: [SALES_LIST_KEY],
            });
            void queryClient.invalidateQueries({
              queryKey: [SALES_DETAIL_KEY, selectedOrderId],
            });
          }}
        />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Filter bar                                                           */
/* ------------------------------------------------------------------ */

interface SalesFilterBarProps {
  isOwner: boolean;
  ownerUserId: string | null;
  ownerUsername: string | null;
  paymentMethodFilter: PaymentMethodFilter;
  cashierFilter: CashierFilter;
  fromDate: string;
  toDate: string;
  searchInput: string;
  rangeError: string | undefined;
  searchError: string | undefined;
  staffOptions: ReadonlyArray<{
    id: string;
    username: string;
    displayName: string | null;
  }>;
  staffLoading: boolean;
  onPaymentMethodChange: (next: PaymentMethodFilter) => void;
  onCashierChange: (next: CashierFilter) => void;
  onFromChange: (next: string) => void;
  onToChange: (next: string) => void;
  onSearchChange: (next: string) => void;
}

function SalesFilterBar({
  isOwner,
  ownerUserId,
  ownerUsername,
  paymentMethodFilter,
  cashierFilter,
  fromDate,
  toDate,
  searchInput,
  rangeError,
  searchError,
  staffOptions,
  staffLoading,
  onPaymentMethodChange,
  onCashierChange,
  onFromChange,
  onToChange,
  onSearchChange,
}: SalesFilterBarProps): JSX.Element {
  const fromId = useId();
  const toId = useId();
  const rangeErrorId = `${fromId}-error`;
  const cashierId = useId();
  const searchId = useId();
  const searchErrorId = `${searchId}-error`;

  // Build the cashier dropdown options. We deduplicate the Owner's
  // own row in case `staff.list` ever includes Owner entries (it
  // does not today — `staff.list` returns role=STAFF only — but the
  // dedupe keeps the page robust to a future schema change).
  const cashierOptions = useMemo(() => {
    const options: Array<{ id: string; label: string }> = [];
    if (ownerUserId !== null && ownerUsername !== null) {
      options.push({
        id: ownerUserId,
        label: `${ownerUsername} (you)`,
      });
    }
    for (const u of staffOptions) {
      if (u.id === ownerUserId) continue;
      const label = u.displayName
        ? `${u.displayName} (${u.username})`
        : u.username;
      options.push({ id: u.id, label });
    }
    return options;
  }, [staffOptions, ownerUserId, ownerUsername]);

  return (
    <div className="mb-4 flex flex-col gap-3">
      {/* Payment method filter chips (Req 12.2). */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Payment method filter"
      >
        <button
          type="button"
          className={
            paymentMethodFilter === ALL_METHODS
              ? 'btn btn-sm btn-primary'
              : 'btn btn-sm btn-outline'
          }
          onClick={() => onPaymentMethodChange(ALL_METHODS)}
          aria-pressed={paymentMethodFilter === ALL_METHODS}
        >
          All
        </button>
        {PAYMENT_METHOD_VALUES.map((m) => (
          <button
            key={m}
            type="button"
            className={
              paymentMethodFilter === m
                ? 'btn btn-sm btn-primary'
                : 'btn btn-sm btn-outline'
            }
            onClick={() => onPaymentMethodChange(m)}
            aria-pressed={paymentMethodFilter === m}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {/* Date range (Req 12.2). Both bounds optional. */}
        <div className="form-control">
          <label className="label" htmlFor={fromId}>
            <span className="label-text">From</span>
          </label>
          <input
            id={fromId}
            type="date"
            className={
              rangeError !== undefined
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={fromDate}
            onChange={(e) => onFromChange(e.target.value)}
            aria-invalid={rangeError !== undefined}
            aria-describedby={
              rangeError !== undefined ? rangeErrorId : undefined
            }
          />
        </div>
        <div className="form-control">
          <label className="label" htmlFor={toId}>
            <span className="label-text">To</span>
          </label>
          <input
            id={toId}
            type="date"
            className={
              rangeError !== undefined
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={toDate}
            onChange={(e) => onToChange(e.target.value)}
            aria-invalid={rangeError !== undefined}
            aria-describedby={
              rangeError !== undefined ? rangeErrorId : undefined
            }
          />
        </div>

        {/* Cashier dropdown (Owner only — Staff is auto-scoped). */}
        {isOwner && (
          <div className="form-control">
            <label className="label" htmlFor={cashierId}>
              <span className="label-text">Cashier</span>
            </label>
            <select
              id={cashierId}
              className="select select-bordered"
              value={cashierFilter}
              onChange={(e) =>
                onCashierChange(e.target.value as CashierFilter)
              }
              disabled={staffLoading}
            >
              <option value={ALL_CASHIERS}>All cashiers</option>
              {cashierOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Order number search (Req 12.3). */}
        <div className="form-control flex-1 min-w-[12rem]">
          <label className="label" htmlFor={searchId}>
            <span className="label-text">Order number</span>
          </label>
          <input
            id={searchId}
            type="search"
            placeholder="Search order number"
            autoComplete="off"
            maxLength={SEARCH_MAX_LENGTH + 1}
            className={
              searchError !== undefined
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-invalid={searchError !== undefined}
            aria-describedby={
              searchError !== undefined ? searchErrorId : undefined
            }
          />
          {searchError !== undefined && (
            <span
              id={searchErrorId}
              role="alert"
              className="label-text-alt mt-1 text-error"
            >
              {searchError}
            </span>
          )}
        </div>

        {(fromDate.length > 0 ||
          toDate.length > 0 ||
          searchInput.length > 0 ||
          paymentMethodFilter !== ALL_METHODS ||
          (isOwner && cashierFilter !== ALL_CASHIERS)) && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              onFromChange('');
              onToChange('');
              onSearchChange('');
              onPaymentMethodChange(ALL_METHODS);
              if (isOwner) onCashierChange(ALL_CASHIERS);
            }}
          >
            Clear filters
          </button>
        )}

        {rangeError !== undefined && (
          <span
            id={rangeErrorId}
            role="alert"
            className="label-text-alt text-error"
          >
            {rangeError}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* List body                                                           */
/* ------------------------------------------------------------------ */

interface SalesListBodyProps {
  ordersQuery: ReturnType<
    typeof useQuery<{ orders: OrderListItem[] }, Error>
  >;
  filtersValid: boolean;
  onSelectOrder: (id: string) => void;
}

function SalesListBody({
  ordersQuery,
  filtersValid,
  onSelectOrder,
}: SalesListBodyProps): JSX.Element {
  if (!filtersValid) {
    return (
      <p className="mt-4 text-sm opacity-70" role="status">
        Adjust the filters above to see transactions.
      </p>
    );
  }

  if (ordersQuery.isLoading) {
    return (
      <p
        className="mt-4 text-sm opacity-70"
        role="status"
        aria-busy="true"
      >
        Loading transactions…
      </p>
    );
  }

  // Distinct error state with retry (Req 27.8).
  if (ordersQuery.isError) {
    return (
      <ErrorState
        className="mt-4"
        description={
          ordersQuery.error instanceof Error
            ? ordersQuery.error.message
            : 'Failed to load transactions'
        }
        onRetry={() => {
          void ordersQuery.refetch();
        }}
      />
    );
  }

  const orders = ordersQuery.data?.orders ?? [];

  // Empty state (Req 27.2).
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No transactions found"
        description="Adjust the filters above or come back after the next sale."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="table table-zebra">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Date / time</th>
            <th>Cashier</th>
            <th>Payment</th>
            <th>Status</th>
            <th className="text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr
              key={o.id}
              className="cursor-pointer hover"
              onClick={() => onSelectOrder(o.id)}
              tabIndex={0}
              role="button"
              aria-label={`View order ${o.orderNumber}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectOrder(o.id);
                }
              }}
            >
              <td className="font-mono">{o.orderNumber}</td>
              <td>{formatDateTime(o.createdAt)}</td>
              <td>{o.cashierUsername}</td>
              <td>{o.paymentMethod}</td>
              <td>
                <span className={statusBadgeClass(o.status)}>{o.status}</span>
              </td>
              <td className="text-right font-mono">
                {formatMoney(o.finalPrice)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detail modal                                                        */
/* ------------------------------------------------------------------ */

interface SalesDetailModalProps {
  orderId: string;
  isOwner: boolean;
  onClose: () => void;
  onTransitioned: () => void;
}

function SalesDetailModal({
  orderId,
  isOwner,
  onClose,
  onTransitioned,
}: SalesDetailModalProps): JSX.Element {
  const titleId = useId();
  const [actionError, setActionError] = useState<string | null>(null);
  const [reprintInfo, setReprintInfo] = useState<string | null>(null);
  const { closeWithSound } = useModalSounds();
  const { playSuccess, playError } = useAppSound();

  const detailQuery = useQuery({
    queryKey: [SALES_DETAIL_KEY, orderId],
    queryFn: () => invokeIpc('sales.detail', { id: orderId }),
  });

  const reprintMutation = useMutation({
    // Req 12.5 + Req 22.1: reprint always prints exactly one copy.
    mutationFn: () =>
      invokeIpc(
        'printer.printReceipt',
        { orderId, copies: 1 },
        { swallow: true },
      ),
    onSuccess: () => {
      setActionError(null);
      setReprintInfo('Receipt sent to the printer.');
      // Reprint is itself a "transaction completes" terminal event
      // from the cashier's POV (Req 24.2). The visual cue is the
      // green status banner that this state-change renders on the
      // same React commit; the chime is queued here so a sound-on
      // setting receives it within the 100ms window.
      playSuccess();
    },
    onError: (err) => {
      setReprintInfo(null);
      setActionError(
        err instanceof IpcCallError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to reprint receipt',
      );
      // "Print fails" — Req 24.2 explicitly enumerates print failure
      // among the error events. The error chime is paired with the
      // alert banner that this state-change renders.
      playError();
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      invokeIpc('sales.cancel', { id: orderId }, { swallow: true }),
    onSuccess: () => {
      setActionError(null);
      setReprintInfo(null);
      // Cancellation is a "transaction completes" terminal event for
      // an existing Order — Req 24.2 routes it to `playSuccess`. The
      // visual cue is the modal closing through `onTransitioned`.
      playSuccess();
      onTransitioned();
    },
    onError: (err) => {
      setActionError(
        err instanceof IpcCallError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to cancel order',
      );
      playError();
    },
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      invokeIpc('sales.refund', { id: orderId }, { swallow: true }),
    onSuccess: () => {
      setActionError(null);
      setReprintInfo(null);
      playSuccess();
      onTransitioned();
    },
    onError: (err) => {
      setActionError(
        err instanceof IpcCallError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to refund order',
      );
      playError();
    },
  });

  function handleCancel(): void {
    setActionError(null);
    setReprintInfo(null);
    if (
      !window.confirm(
        'Cancel this order? The order will be excluded from income.',
      )
    ) {
      return;
    }
    cancelMutation.mutate();
  }

  function handleRefund(): void {
    setActionError(null);
    setReprintInfo(null);
    if (
      !window.confirm(
        'Refund this order? The order will be excluded from income.',
      )
    ) {
      return;
    }
    refundMutation.mutate();
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-2xl">
        {detailQuery.isLoading ? (
          <p className="text-sm opacity-70" role="status" aria-busy="true">
            Loading order…
          </p>
        ) : detailQuery.isError ? (
          // Distinct error state with retry (Req 27.8).
          <ErrorState
            description={
              detailQuery.error instanceof Error
                ? detailQuery.error.message
                : 'Failed to load order'
            }
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        ) : detailQuery.data ? (
          <SalesDetailContent
            titleId={titleId}
            data={detailQuery.data}
            isOwner={isOwner}
            actionError={actionError}
            reprintInfo={reprintInfo}
            reprintPending={reprintMutation.isPending}
            cancelPending={cancelMutation.isPending}
            refundPending={refundMutation.isPending}
            onReprint={() => {
              setActionError(null);
              setReprintInfo(null);
              reprintMutation.mutate();
            }}
            onCancel={handleCancel}
            onRefund={handleRefund}
          />
        ) : null}

        <div className="modal-action">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => closeWithSound(onClose)}
          >
            Close
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button
          type="button"
          onClick={() => closeWithSound(onClose)}
          aria-label="Close"
        >
          close
        </button>
      </form>
    </dialog>
  );
}

interface SalesDetailContentProps {
  titleId: string;
  data: {
    order: import('@shared').Order;
    items: import('@shared').OrderItem[];
    payment: import('@shared').Payment | null;
  };
  isOwner: boolean;
  actionError: string | null;
  reprintInfo: string | null;
  reprintPending: boolean;
  cancelPending: boolean;
  refundPending: boolean;
  onReprint: () => void;
  onCancel: () => void;
  onRefund: () => void;
}

function SalesDetailContent({
  titleId,
  data,
  isOwner,
  actionError,
  reprintInfo,
  reprintPending,
  cancelPending,
  refundPending,
  onReprint,
  onCancel,
  onRefund,
}: SalesDetailContentProps): JSX.Element {
  const { order, items, payment } = data;
  const canCancelOrRefund = isOwner && order.status === OrderStatus.PAID;

  return (
    <>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-lg font-semibold">
            Order {order.orderNumber}
          </h2>
          <p className="mt-1 text-sm opacity-70">
            {formatDateTime(order.createdAt)}
            {' · '}
            {order.paymentMethod}
          </p>
        </div>
        <span className={statusBadgeClass(order.status)}>{order.status}</span>
      </header>

      {/* Items table (Req 12.4). */}
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Item</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Unit price</th>
              <th className="text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              // Line total recomputed from snapshots so the renderer
              // never trusts a server-side aggregate it could not
              // verify. The math uses Number; both sides cap at 999999999.99
              // so float error is bounded well below display precision.
              const line = (
                Number(it.priceSnapshot) * it.quantity
              )
                .toFixed(2)
                .replace(/\.?0+$/, '') || '0';
              return (
                <tr key={it.id}>
                  <td>
                    <div>{it.menuNameSnapshot}</div>
                    {it.note && (
                      <div className="text-xs opacity-60">{it.note}</div>
                    )}
                  </td>
                  <td className="text-right font-mono">{it.quantity}</td>
                  <td className="text-right font-mono">
                    {formatMoney(it.priceSnapshot)}
                  </td>
                  <td className="text-right font-mono">
                    {formatMoney(line as MoneyString)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3} className="text-right">
                Subtotal
              </th>
              <th className="text-right font-mono">
                {formatMoney(order.subtotal)}
              </th>
            </tr>
            <tr>
              <th colSpan={3} className="text-right">
                Discount
              </th>
              <th className="text-right font-mono">
                {formatMoney(order.discount)}
              </th>
            </tr>
            <tr>
              <th colSpan={3} className="text-right">
                Final price
              </th>
              <th className="text-right font-mono">
                {formatMoney(order.finalPrice)}
              </th>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Payment block (Req 12.4). */}
      <section className="mt-4 rounded-md bg-base-200 p-3 text-sm">
        <h3 className="font-medium">Payment</h3>
        {payment === null ? (
          <p className="opacity-70">No payment recorded.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            <li>
              <span className="opacity-70">Method:</span> {payment.method}
            </li>
            {payment.method === PaymentMethod.CASH && (
              <>
                <li>
                  <span className="opacity-70">Cash received:</span>{' '}
                  <span className="font-mono">
                    {payment.cashReceived !== null
                      ? formatMoney(payment.cashReceived)
                      : '—'}
                  </span>
                </li>
                <li>
                  <span className="opacity-70">Change:</span>{' '}
                  <span className="font-mono">
                    {payment.changeAmount !== null
                      ? formatMoney(payment.changeAmount)
                      : '—'}
                  </span>
                </li>
              </>
            )}
            {payment.method === PaymentMethod.QRIS && (
              <li>
                <span className="opacity-70">Reference note:</span>{' '}
                {payment.qrisReferenceNote ? (
                  payment.qrisReferenceNote
                ) : (
                  <span className="opacity-60">—</span>
                )}
              </li>
            )}
            <li>
              <span className="opacity-70">Confirmed at:</span>{' '}
              {formatDateTime(payment.confirmedAt)}
            </li>
          </ul>
        )}
      </section>

      {/* Audit fields for terminal states (Req 12.6, 12.7). */}
      {order.status === OrderStatus.CANCELLED && order.cancelledAt && (
        <p className="mt-3 text-sm opacity-70">
          Cancelled at {formatDateTime(order.cancelledAt)}.
        </p>
      )}
      {order.status === OrderStatus.REFUNDED && order.refundedAt && (
        <p className="mt-3 text-sm opacity-70">
          Refunded at {formatDateTime(order.refundedAt)}.
        </p>
      )}

      {/* Action surface. */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-outline"
          onClick={onReprint}
          disabled={reprintPending}
        >
          {reprintPending ? 'Reprinting…' : 'Reprint'}
        </button>
        {isOwner && (
          <>
            <button
              type="button"
              className="btn btn-error"
              onClick={onRefund}
              disabled={!canCancelOrRefund || refundPending}
              title={
                canCancelOrRefund
                  ? undefined
                  : 'Order is already finalized'
              }
            >
              {refundPending ? 'Refunding…' : 'Refund'}
            </button>
            <button
              type="button"
              className="btn btn-error"
              onClick={onCancel}
              disabled={!canCancelOrRefund || cancelPending}
              title={
                canCancelOrRefund
                  ? undefined
                  : 'Order is already finalized'
              }
            >
              {cancelPending ? 'Cancelling…' : 'Cancel'}
            </button>
          </>
        )}
      </div>

      {reprintInfo !== null && (
        <p
          role="status"
          className="mt-3 text-sm text-success"
        >
          {reprintInfo}
        </p>
      )}
      {actionError !== null && (
        <div role="alert" className="alert alert-error mt-3 text-sm">
          <span>{actionError}</span>
        </div>
      )}
    </>
  );
}
