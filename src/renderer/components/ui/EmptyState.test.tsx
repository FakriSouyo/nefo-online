/**
 * @vitest-environment jsdom
 *
 * Unit tests for `<EmptyState />` (Req 27.1, 27.2, 27.3, 27.4, 27.5).
 *
 * The component is intentionally small: it renders the title, an
 * optional description, and an optional action slot, with a
 * `role="status"` wrapper. These tests pin the contract every page
 * relies on so future refactors don't quietly drop a slot or break
 * accessibility expectations.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import { EmptyState } from './EmptyState';

afterEach(() => {
  cleanup();
});

describe('<EmptyState />', () => {
  it('renders the title with role="status" so assistive tech announces it', () => {
    render(<EmptyState title="No menu yet" />);

    const status = screen.getByRole('status');
    expect(status).toBeTruthy();
    expect(status.textContent).toContain('No menu yet');
  });

  it('renders the optional description when provided', () => {
    render(
      <EmptyState
        title="No menu yet"
        description="Add a menu item so the POS grid has something to show."
      />,
    );

    expect(
      screen.getByText('Add a menu item so the POS grid has something to show.'),
    ).toBeTruthy();
  });

  it('omits the description block when no description is provided', () => {
    render(<EmptyState title="No upcoming events" />);

    // Only one block should sit inside the status region: the title.
    const status = screen.getByRole('status');
    // Title plus optional description/action — when only title is set,
    // the wrapper has exactly one child.
    expect(status.children.length).toBe(1);
  });

  it('renders the action slot when provided and is clickable', async () => {
    const onClick = vi.fn();
    render(
      <EmptyState
        title="No menu yet"
        action={
          <button type="button" className="btn btn-primary" onClick={onClick}>
            Add menu item
          </button>
        }
      />,
    );

    const button = screen.getByRole('button', { name: /add menu item/i });
    button.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('uses the comfortable density (py-12) by default', () => {
    const { container } = render(<EmptyState title="No menu yet" />);
    expect(container.firstElementChild?.className).toContain('py-12');
  });

  it('uses py-10 when density is "compact"', () => {
    const { container } = render(
      <EmptyState title="No menu yet" density="compact" />,
    );
    expect(container.firstElementChild?.className).toContain('py-10');
    expect(container.firstElementChild?.className).not.toContain('py-12');
  });

  it('appends caller-provided className to the outer block', () => {
    const { container } = render(
      <EmptyState title="No menu yet" className="mt-2" />,
    );
    expect(container.firstElementChild?.className).toContain('mt-2');
  });
});
