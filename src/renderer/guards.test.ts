/**
 * Unit tests for the route guards.
 *
 * The loaders return either `null` (success) or a `Response` from
 * `react-router-dom`'s `redirect`. We assert on the redirect target
 * (`response.headers.get('Location')`) so the tests are independent of
 * the React Router version's internal Response shape.
 *
 * Each test resets the Zustand session store so the cases do not leak
 * into each other.
 */
import { afterEach, describe, expect, it } from 'vitest';

import { Role } from '@shared';

import { requireNoOwner, requireOwner, requireSession } from './guards';
import { useSessionStore } from './store/session.store';

/** Helper: resolve a loader and return its result. */
async function runLoader(
  loader:
    | typeof requireSession
    | typeof requireOwner
    | typeof requireNoOwner,
  url: string,
) {
  const args = {
    request: new Request(url),
    params: {},
    context: undefined,
  };
  // The cast covers both `LoaderFunction` shapes (with/without context).
  return (await loader(args as unknown as Parameters<typeof loader>[0])) as
    | Response
    | null;
}

afterEach(() => {
  useSessionStore.setState({ session: null });
});

describe('requireSession', () => {
  it('redirects to /login when no session is active', async () => {
    const result = await runLoader(requireSession, 'http://app/#/pos');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/login');
  });

  it('passes through when an Owner hits an Owner-only path', async () => {
    useSessionStore.setState({
      session: { userId: '1', username: 'owner', role: Role.OWNER },
    });
    const result = await runLoader(requireSession, 'http://app/dashboard');
    expect(result).toBeNull();
  });

  it('redirects Staff sessions hitting an Owner-only path to /pos', async () => {
    useSessionStore.setState({
      session: { userId: '2', username: 'staff', role: Role.STAFF },
    });
    const result = await runLoader(requireSession, 'http://app/staff');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/pos');
  });

  it('passes through when Staff hits a shared path', async () => {
    useSessionStore.setState({
      session: { userId: '2', username: 'staff', role: Role.STAFF },
    });
    const result = await runLoader(requireSession, 'http://app/pos');
    expect(result).toBeNull();
  });

  it('passes through paths outside NAV_ITEMS for any session', async () => {
    useSessionStore.setState({
      session: { userId: '2', username: 'staff', role: Role.STAFF },
    });
    const result = await runLoader(requireSession, 'http://app/');
    expect(result).toBeNull();
  });
});

describe('requireOwner', () => {
  it('redirects to /login when no session is active', async () => {
    const result = await runLoader(requireOwner, 'http://app/dashboard');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/login');
  });

  it('redirects Staff sessions to /pos', async () => {
    useSessionStore.setState({
      session: { userId: '2', username: 'staff', role: Role.STAFF },
    });
    const result = await runLoader(requireOwner, 'http://app/dashboard');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/pos');
  });

  it('passes through for Owner sessions', async () => {
    useSessionStore.setState({
      session: { userId: '1', username: 'owner', role: Role.OWNER },
    });
    const result = await runLoader(requireOwner, 'http://app/dashboard');
    expect(result).toBeNull();
  });
});

describe('requireNoOwner', () => {
  it('passes through when no session is active', async () => {
    const result = await runLoader(requireNoOwner, 'http://app/setup');
    expect(result).toBeNull();
  });

  it('redirects to /pos when an Owner is logged in', async () => {
    useSessionStore.setState({
      session: { userId: '1', username: 'owner', role: Role.OWNER },
    });
    const result = await runLoader(requireNoOwner, 'http://app/setup');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/pos');
  });

  it('redirects to /pos when a Staff session is active', async () => {
    useSessionStore.setState({
      session: { userId: '2', username: 'staff', role: Role.STAFF },
    });
    const result = await runLoader(requireNoOwner, 'http://app/setup');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).headers.get('Location')).toBe('/pos');
  });
});
