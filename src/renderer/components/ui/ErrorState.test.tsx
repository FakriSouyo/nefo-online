/**
 * @vitest-environment jsdom
 *
 * Unit tests for `<ErrorState />` (Req 27.8).
 *
 * Pages render this on the failure path of `useQuery` calls — the
 * description carries the failure text, and the optional retry
 * callback re-runs the query. These tests pin the contract every
 * page relies on so future refactors don't quietly drop the retry
 * button or break the accessible role.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import { ErrorState } from './ErrorState';

afterEach(() => {
  cleanup();
});

describe('<ErrorState />', () => {
  it('renders the description with role="alert"', () => {
    render(<ErrorState description="Failed to load expenses" />);

    const alert = screen.getByRole('alert');
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain('Failed to load expenses');
  });

  it('does not render a retry button when no callback is provided', () => {
    render(<ErrorState description="Failed to load expenses" />);

    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('renders a retry button that fires the callback when clicked', () => {
    const onRetry = vi.fn();
    render(
      <ErrorState description="Failed to load expenses" onRetry={onRetry} />,
    );

    const button = screen.getByRole('button', { name: /retry/i });
    button.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders a custom retry label when provided', () => {
    render(
      <ErrorState
        description="Failed to load"
        onRetry={() => undefined}
        retryLabel="Try again"
      />,
    );

    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('renders the optional action slot alongside the retry button', () => {
    render(
      <ErrorState
        description="Failed to load"
        onRetry={() => undefined}
        action={
          <button type="button" className="btn btn-sm btn-ghost">
            Clear filters
          </button>
        }
      />,
    );

    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /clear filters/i })).toBeTruthy();
  });

  it('uses the alert alert-error daisyUI palette and appends caller className', () => {
    const { container } = render(
      <ErrorState description="Failed to load" className="mt-4" />,
    );

    const alertNode = container.firstElementChild;
    expect(alertNode?.className).toContain('alert');
    expect(alertNode?.className).toContain('alert-error');
    expect(alertNode?.className).toContain('mt-4');
  });

  it('the retry button has type="button" so it does not submit a form', () => {
    render(
      <ErrorState description="Failed to load" onRetry={() => undefined} />,
    );

    const button = screen.getByRole('button', { name: /retry/i });
    expect(button.getAttribute('type')).toBe('button');
  });
});
