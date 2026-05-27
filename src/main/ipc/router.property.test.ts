// Feature: nefo-pos, Property 20: IPC channel allow-list
/**
 * Property test for the IPC channel allow-list (design §Property 20).
 *
 * Property statement (design.md §Correctness Properties):
 *
 *   For any string `c`, `c` is reachable through `window.nefo` iff `c` is in
 *   `ALLOWED_CHANNELS`. For any `c` not in the allow-list, the IPC layer
 *   SHALL reject the call with `UNKNOWN_CHANNEL`.
 *
 * Validates: Requirements 28.2, 28.3
 *
 * The property has two halves driving two arbitraries:
 *
 *   1. The preload bridge surface — `window.nefo[c]` is an own function
 *      property iff `c ∈ ALLOWED_CHANNELS`. The bridge is the only channel
 *      surface the renderer ever sees, so this half pins down "reachability"
 *      from the renderer's point of view (Req 28.2).
 *   2. The main-process router behaviour — `dispatch(c, payload)` returns
 *      `{ ok: false, error: { code: 'UNKNOWN_CHANNEL' } }` for any `c` not in
 *      the allow-list, and reaches a bound handler for any `c` that is
 *      (Req 28.3).
 *
 * Both halves run under `numRuns: 200`, comfortably above the 100-run
 * minimum from the design's testing strategy.
 *
 * Vitest's node environment does not provide an Electron runtime, so the
 * test mocks `electron` with thin stand-ins for `contextBridge`, `ipcMain`,
 * and `ipcRenderer`. The preload import uses the mocked `contextBridge` to
 * expose `nefo`; the router uses the mocked `ipcMain` only when
 * `registerIpcRouter()` is called (we test `dispatch` directly, which is
 * exported for this purpose per its docstring).
 */
import fc from 'fast-check';
import {
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  ALLOWED_CHANNELS,
  ALLOWED_CHANNELS_SET,
  type IpcChannel,
} from '@shared/ipc/channels';

/* ------------------------------------------------------------------ */
/* Electron runtime stubs                                             */
/* ------------------------------------------------------------------ */

/**
 * Captures whatever the preload hands to `contextBridge.exposeInMainWorld`.
 * After importing `src/preload/index.ts`, `exposed.nefo` IS the surface the
 * renderer would see at `window.nefo` (design §IPC Boundary).
 */
const exposed: Record<string, unknown> = {};

/**
 * In-memory replacement for `ipcMain`'s handler registry. The router only
 * touches this when `registerIpcRouter()` runs; the property tests below
 * exercise `dispatch` directly so this map stays largely empty, but the
 * stubs need to be present for the module to import cleanly.
 */
const ipcMainHandlers = new Map<
  string,
  (event: unknown, payload: unknown) => unknown
>();

vi.mock('electron', () => {
  return {
    contextBridge: {
      exposeInMainWorld: (key: string, value: unknown) => {
        exposed[key] = value;
      },
    },
    ipcRenderer: {
      // `invoke` would forward to ipcMain in a real renderer; here it's a
      // no-op because the property tests never resolve IPC round trips.
      invoke: vi.fn(async (_channel: string, _payload?: unknown) => undefined),
    },
    ipcMain: {
      handle: (
        channel: string,
        handler: (event: unknown, payload: unknown) => unknown,
      ) => {
        ipcMainHandlers.set(channel, handler);
      },
      removeHandler: (channel: string) => {
        ipcMainHandlers.delete(channel);
      },
    },
  };
});

/* ------------------------------------------------------------------ */
/* Lazy imports after the electron mock is in place                   */
/* ------------------------------------------------------------------ */

let nefo: Record<string, unknown>;
let dispatch: typeof import('./router').dispatch;
let bindHandler: typeof import('./router').bindHandler;
let unbindHandler: typeof import('./router').unbindHandler;

beforeAll(async () => {
  // Importing the preload runs its top-level code which calls
  // `contextBridge.exposeInMainWorld('nefo', ...)` against the stub above.
  await import('../../preload/index');
  nefo = exposed['nefo'] as Record<string, unknown>;
  expect(nefo, 'preload should expose `nefo` on the bridge').toBeDefined();

  // Import the router last so the test file controls its handler registry.
  const router = await import('./router');
  dispatch = router.dispatch;
  bindHandler = router.bindHandler;
  unbindHandler = router.unbindHandler;
});

afterEach(() => {
  // Each property test starts from "no handler bound for any channel" so the
  // UNKNOWN_CHANNEL semantics for unbound channels are not contaminated by a
  // previous test's stub.
  for (const channel of ALLOWED_CHANNELS) {
    unbindHandler(channel);
  }
});

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * True when `key` is an own function property on `nefo`. We deliberately
 * filter on own properties so inherited members like `toString` don't get
 * counted as "reachable IPC channels" — the design property is about the
 * surface the preload constructs, not about Object.prototype.
 */
function isOwnFunctionProperty(key: string): boolean {
  return (
    Object.prototype.hasOwnProperty.call(nefo, key) &&
    typeof (nefo as Record<string, unknown>)[key] === 'function'
  );
}

/* ------------------------------------------------------------------ */
/* Property 20                                                        */
/* ------------------------------------------------------------------ */

describe('Property 20: IPC channel allow-list', () => {
  it('exposes every channel in ALLOWED_CHANNELS as a function on window.nefo (forward direction)', () => {
    // Sanity check: each allow-listed channel resolves to a function. This
    // is the "every c in ALLOWED_CHANNELS is reachable" half of the iff —
    // the property test below proves the converse.
    for (const channel of ALLOWED_CHANNELS) {
      expect(isOwnFunctionProperty(channel)).toBe(true);
    }
  });

  it('window.nefo exposes a function for `c` iff `c` is in ALLOWED_CHANNELS', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 80 }), (c) => {
        // Both directions of the biconditional in one assertion. If the
        // preload ever drifts from `ALLOWED_CHANNELS` (forgotten entry,
        // typo, accidentally exposed extra binding) this becomes an
        // immediate counter-example.
        return isOwnFunctionProperty(c) === ALLOWED_CHANNELS_SET.has(c);
      }),
      { numRuns: 200 },
    );
  });

  it('main-process dispatch rejects any name not in ALLOWED_CHANNELS with UNKNOWN_CHANNEL', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate strings, then drop any that happen to land inside the
        // allow-list. fast-check's shrinker still finds the smallest
        // counter-example among rejecting names if the property fails.
        fc
          .string({ minLength: 0, maxLength: 80 })
          .filter((s) => !ALLOWED_CHANNELS_SET.has(s)),
        fc.anything(),
        async (channel, payload) => {
          // `dispatch` is generic over `IpcChannel`; the cast through `never`
          // is exactly the contract under test — a renderer or a buggy main
          // service could pass any string here, and the router must still
          // produce UNKNOWN_CHANNEL (Req 28.3).
          const result = await dispatch(channel as never, payload);
          if (result.ok) return false;
          return result.error.code === 'UNKNOWN_CHANNEL';
        },
      ),
      { numRuns: 200 },
    );
  });

  it('main-process dispatch returns UNKNOWN_CHANNEL for allow-listed channels with no handler bound', async () => {
    // Defensive corner of Req 28.3: even though the channel name is in the
    // allow-list, no service is wired yet, so the router cannot produce a
    // domain response. It surfaces UNKNOWN_CHANNEL so the renderer treats
    // "name typo" and "feature not yet implemented" identically.
    for (const channel of ALLOWED_CHANNELS) {
      const result = await dispatch(channel, undefined);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('UNKNOWN_CHANNEL');
      }
    }
  });

  it('main-process dispatch reaches the bound handler for every allow-listed channel (iff direction)', async () => {
    // The "reachable iff in ALLOWED_CHANNELS" property would be hollow if
    // every channel always returned UNKNOWN_CHANNEL. This loop binds a
    // trivial stub for each channel and asserts the dispatch result is no
    // longer UNKNOWN_CHANNEL — i.e. the channel CAN be reached when wired.
    //
    // The result itself may still be a non-OK envelope: Owner-only channels
    // throw PERMISSION when dispatched without a session (the default
    // session provider returns null). Those rejections are correct
    // role-guard behaviour (Req 4.3); what matters here is that the router
    // moved past the allow-list check (Req 28.3).
    for (const channel of ALLOWED_CHANNELS) {
      const stub = vi.fn(async () => undefined);
      bindHandler(channel as IpcChannel, stub as never);

      const result = await dispatch(channel, undefined);

      if (!result.ok) {
        expect(
          result.error.code,
          `channel ${channel} unexpectedly returned UNKNOWN_CHANNEL when a handler was bound`,
        ).not.toBe('UNKNOWN_CHANNEL');
      }

      unbindHandler(channel);
    }
  });
});
