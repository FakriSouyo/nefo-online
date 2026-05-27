/**
 * `<EmptyState />` — shared empty-state surface (Req 27.1, 27.2, 27.3,
 * 27.4, 27.5).
 *
 * The renderer has been growing copies of the same dashed-border, base-200
 * empty-state block on every list page (Menu, Sales, Expenses, Shifts,
 * Events, POS). This component centralises the styling so every page in
 * the app speaks with one visual voice and downstream tweaks (spacing,
 * accent colour, illustration slot) only need a single edit.
 *
 * Surface:
 *
 *   - `title`        — required headline, e.g. "No menu yet". Rendered
 *                      with the page's body font at `text-lg` so the
 *                      empty state reads as a section header rather
 *                      than a sentence.
 *   - `description` — optional secondary copy explaining what to do
 *                      next. Pages that have nothing useful to add
 *                      should omit this prop.
 *   - `action`       — optional rendered node (typically a primary
 *                      button) shown beneath the description. Pages
 *                      typically gate this on `isOwner` so role-aware
 *                      copy renders without branching the page.
 *   - `density`      — `'comfortable'` (default, py-12) for the
 *                      "true empty" zero-data variant; `'compact'`
 *                      (py-10) for the "filtered to nothing" variant
 *                      that lives inline next to other content.
 *   - `className`    — opt-in extra Tailwind classes for layout
 *                      tweaks (e.g. `mt-2`).
 *
 * The block uses `role="status"` with `aria-live="polite"` (the
 * implicit live region on `status`) so screen readers announce the
 * empty state when it appears without stealing focus from whatever
 * the user was doing.
 *
 * Visual identity (Req 25.1, 25.2):
 *   - Background  → `bg-base-200`  (pale NEFO blue tint).
 *   - Border      → `border-base-300` (slightly darker tint).
 *   - Action slot → `btn-primary` is the recommended button class,
 *                   matching the rest of the renderer.
 *
 * @see design.md §Components and Interfaces (Renderer Architecture)
 * @see Requirements 27.1, 27.2, 27.3, 27.4, 27.5
 */
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  /** Headline shown at the top of the block. */
  title: string;
  /** Optional secondary copy explaining what to do next. */
  description?: ReactNode;
  /** Optional action slot — typically a `<button class="btn btn-primary">`. */
  action?: ReactNode;
  /** Density preset. `'comfortable'` is the default. */
  density?: 'comfortable' | 'compact';
  /** Extra Tailwind classes appended to the outer block. */
  className?: string;
}

const BASE_CLASSES =
  'flex flex-col items-center gap-3 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 text-center';

const DENSITY_CLASSES = {
  comfortable: 'py-12',
  compact: 'py-10',
} as const;

export function EmptyState({
  title,
  description,
  action,
  density = 'comfortable',
  className,
}: EmptyStateProps): JSX.Element {
  const classes = [BASE_CLASSES, DENSITY_CLASSES[density], className]
    .filter((c): c is string => typeof c === 'string' && c.length > 0)
    .join(' ');

  return (
    <div className={classes} role="status">
      <p
        className={
          density === 'compact'
            ? 'text-base font-medium'
            : 'text-lg font-medium'
        }
      >
        {title}
      </p>
      {description !== undefined && description !== null && (
        <div className="text-sm opacity-70">{description}</div>
      )}
      {action !== undefined && action !== null && (
        <div className="mt-2">{action}</div>
      )}
    </div>
  );
}
