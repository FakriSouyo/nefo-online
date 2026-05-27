/**
 * Barrel for shared UI primitives in `components/ui`.
 *
 * Pages import these by name from `../../components/ui` so the renderer
 * has a single discovery point for shared building blocks. New shared
 * components should re-export from here.
 *
 * @see design.md §Folder Structure (`components/ui`)
 */
export { EmptyState } from './EmptyState';
export type { EmptyStateProps } from './EmptyState';
export { ErrorState } from './ErrorState';
export type { ErrorStateProps } from './ErrorState';
