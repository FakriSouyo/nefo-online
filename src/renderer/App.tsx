/**
 * App — top-level providers for the renderer.
 *
 * Mounts the React Query client, the router, and the toast host. Keeping
 * provider composition in a single component (rather than inlining it in
 * `main.tsx`) makes the tree easier to test and to extend in later phases
 * (e.g. a settings query needed by `useAppSound` in task 9.4 and by audio
 * cache hydration).
 *
 * State management split (design §State Management):
 *   - Zustand stores own client-only state (session, cart, audio, toasts).
 *   - TanStack Query owns server-state caching of IPC calls. The
 *     `QueryClient` is constructed once at module load and re-used for
 *     the lifetime of the renderer process.
 *
 * @see design.md §Renderer Architecture, §State Management
 * @see Requirements 1.5, 1.8, 1.9
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';

import { router } from './routes';
import { ToastHost } from './components/ToastHost';
import { isSupabaseConfigured } from './lib/supabase';
import { SupabaseApp } from './supabase/SupabaseApp';

/**
 * Single shared `QueryClient`. The defaults match the offline-first
 * profile of the app: queries are NOT retried automatically (failures
 * usually mean a service-level error like `PERMISSION` that would never
 * succeed on retry), and `refetchOnWindowFocus` is disabled because the
 * renderer never goes out of focus to a remote source.
 *
 * Per-query overrides are applied at the `useQuery` call site when a
 * particular endpoint benefits from retries or background refetches.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      // Caches are kept for 5 minutes by default so navigating between
      // sales/menu/expense pages reuses fetches when the user returns.
      staleTime: 30_000,
      gcTime: 5 * 60_000,
    },
    mutations: {
      retry: false,
    },
  },
});

export function App(): JSX.Element {
  if (isSupabaseConfigured) {
    return <SupabaseApp />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ToastHost />
    </QueryClientProvider>
  );
}
