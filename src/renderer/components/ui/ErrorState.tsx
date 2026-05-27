/**
 * `<ErrorState />` — shared error-state surface (Req 27.8).
 *
 * Companion to `<EmptyState />`. Pages that fetch data through
 * `useIpc` / TanStack Query previously rendered a one-off
 * `<div role="alert" class="alert alert-error">` with a "Retry"
 * button on the failure path. This component captures that
 * pattern so every page presents the same shape — the message
 * comes through `description`, the retry callback through
 * `onRetry`, and any extra controls slot in via `action`.
 *
 * Visually distinct from `<EmptyState />` (Req 27.8 — error state
 * "distinct from the empty state"): it uses daisyUI's
 * `alert alert-error` styling rather than the dashed-border
 * base-200 block so the user can tell at a glance whether the
 * page has zero data or whether something failed.
 *
 * Surface:
 *
 *   - `description` — required failure description. Pages should
 *                     pass `error.message` from the rejected query
 *                     after handling the `instanceof Error` check.
 *                     Renderer never trusts a raw `Error` object —
 *                     it only forwards the user-facing string.
 *   - `onRetry`     — optional retry callback. When provided, a
 *                     "Retry" button is rendered to the right of
 *                     the description.
 *   - `action`      — optional extra action slot. Use this when a
 *                     page wants something other than (or in
 *                     addition to) Retry — e.g. a "Clear filters"
 *                     button on a search-error variant.
 *   - `retryLabel`  — optional override for the retry button text.
 *                     Defaults to `'Retry'`.
 *   - `className`   — opt-in extra Tailwind classes for layout
 *                     tweaks (e.g. `mt-4`).
 *
 * Accessibility:
 *   - `role="alert"` — the message is announced to assistive
 *     technology when it appears.
 *   - The retry button uses `type="button"` so it never
 *     accidentally submits a form when the error state is rendered
 *     inside a `<form>` element.
 *
 * Visual identity (Req 25.1, 25.2):
 *   - Outer wrapper uses daisyUI's `alert alert-error`.
 *   - Retry uses `btn-outline` so the alert palette stays
 *     readable on the red background.
 *
 * @see design.md §Renderer Architecture / Renderer Handling
 * @see Requirements 27.8
 */
import type { ReactNode } from 'react';

export interface ErrorStateProps {
  /** Failure description shown to the user. */
  description: ReactNode;
  /** Optional retry callback. When set, a "Retry" button is rendered. */
  onRetry?: () => void;
  /** Optional extra action slot rendered alongside the retry button. */
  action?: ReactNode;
  /** Override for the retry button label. Defaults to `'Retry'`. */
  retryLabel?: string;
  /** Extra Tailwind classes appended to the outer alert. */
  className?: string;
}

const BASE_CLASSES = 'alert alert-error';

export function ErrorState({
  description,
  onRetry,
  action,
  retryLabel = 'Retry',
  className,
}: ErrorStateProps): JSX.Element {
  const classes = [BASE_CLASSES, className]
    .filter((c): c is string => typeof c === 'string' && c.length > 0)
    .join(' ');

  return (
    <div role="alert" className={classes}>
      <span>{description}</span>
      {onRetry !== undefined && (
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={onRetry}
        >
          {retryLabel}
        </button>
      )}
      {action !== undefined && action !== null ? action : null}
    </div>
  );
}
