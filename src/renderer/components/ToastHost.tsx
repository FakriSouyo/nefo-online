/**
 * ToastHost — simple toast surface for non-OK IPC results.
 *
 * Rendered once at the top of the app tree by `App.tsx` and driven by the
 * `useToastStore` exported here. The full empty-state / error-state design
 * (Req 27) lands in task 9.7; this component covers the narrow surface that
 * `useIpc` (task 1.9) needs: showing a transient message when an IPC call
 * returns `{ ok: false }` and the caller did not pass `{ swallow: true }`.
 *
 * No external toast library is pulled in — keeping the renderer tree small
 * matters for cold-start time on the offline-first build.
 */
import { useEffect } from 'react';
import { create } from 'zustand';

import type { ErrorCode } from '@shared';

/** A single toast item. */
export interface Toast {
  id: number;
  /** Human-readable message shown to the user. */
  message: string;
  /** Optional error code for styling / instrumentation. */
  code?: ErrorCode;
  /** `error` (default) or `info`. */
  variant: 'error' | 'info';
}

interface ToastState {
  items: Toast[];
  show: (input: Omit<Toast, 'id' | 'variant'> & { variant?: Toast['variant'] }) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  items: [],
  show: (input) =>
    set((state) => ({
      items: [
        ...state.items,
        {
          id: nextId++,
          message: input.message,
          code: input.code,
          variant: input.variant ?? 'error',
        },
      ],
    })),
  dismiss: (id) =>
    set((state) => ({ items: state.items.filter((t) => t.id !== id) })),
}));

/** Imperative helper for non-React call sites (e.g. `useIpc`). */
export function showErrorToast(message: string, code?: ErrorCode): void {
  useToastStore.getState().show({ message, code, variant: 'error' });
}

/** Single toast row with auto-dismiss. */
function ToastItem({ toast }: { toast: Toast }): JSX.Element {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const handle = window.setTimeout(() => dismiss(toast.id), 5_000);
    return () => window.clearTimeout(handle);
  }, [toast.id, dismiss]);

  const alertClass =
    toast.variant === 'error' ? 'alert alert-error' : 'alert alert-info';

  return (
    <div role="alert" className={alertClass}>
      <span className="font-medium">{toast.message}</span>
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        onClick={() => dismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  );
}

/**
 * Toast container. Renders a stack of alerts in the bottom-right corner.
 * Mounted once by `App.tsx`.
 */
export function ToastHost(): JSX.Element {
  const items = useToastStore((s) => s.items);
  return (
    <div
      className="toast toast-end toast-bottom z-50"
      // `aria-live="polite"` ensures screen readers announce toasts without
      // stealing focus.
      aria-live="polite"
    >
      {items.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
