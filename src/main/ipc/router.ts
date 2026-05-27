/**
 * Main-process IPC router.
 *
 * The router is the single funnel between the preload bridge and every
 * service in the Main process. For each channel in `ALLOWED_CHANNELS` it
 * registers an `ipcMain.handle` callback that:
 *
 *   1. Looks up the bound handler for the channel; rejects with
 *      `UNKNOWN_CHANNEL` when no handler is bound yet (Req 28.3).
 *   2. Parses the payload against the channel's Zod schema (Req 29.1, 29.2).
 *   3. Resolves the active session via the registered session provider.
 *   4. Applies the channel's role guard from `ROLE_MATRIX` (Req 4.x).
 *   5. Delegates to the bound handler with the parsed payload + session.
 *   6. Wraps the return value as `{ ok: true, data }` or maps a thrown
 *      error to `{ ok: false, error }` via `mapError` (design §Error
 *      Handling Strategy).
 *
 * Handlers are wired incrementally per phase: `Auth_Service` in phase 2,
 * `Menu_Service` in phase 3, etc. Until a handler is bound, the channel
 * is registered (so unknown channel names can be distinguished from
 * "not implemented yet") but every invocation returns `UNKNOWN_CHANNEL`.
 *
 * @see design.md §Security → "Allow-list Enforcement on Main Side"
 * @see Requirements 28.3, 29.1, 29.2
 */
import { ipcMain } from 'electron';

import {
  ALLOWED_CHANNELS,
  type IpcChannel,
} from '@shared/ipc/channels';
import type {
  IpcContract,
  IpcRequest,
  IpcResponse,
} from '@shared/ipc/contracts';
import type { SessionInfo } from '@shared/domain/types';
import { ok, type IpcResult } from '@shared/result';

import { mapError } from './envelope';
import { UnknownChannelError } from './errors';
import { requireRole, ROLE_MATRIX } from './guard';
import { SCHEMAS } from './schemas';

/**
 * Signature for a channel handler. Receives the (already-validated)
 * payload and the active session — `null` when there is no session, e.g.
 * during Initial_Setup_Flow or before login.
 */
export type IpcHandler<C extends IpcChannel> = (
  payload: IpcRequest<C>,
  session: SessionInfo | null,
) => Promise<IpcResponse<C>> | IpcResponse<C>;

/** Returns the active session, or `null` when no user is logged in. */
export type SessionProvider = () => SessionInfo | null;

/**
 * Mutable registry of channel handlers. Phases register handlers via
 * `bindHandler`; the router reads from this map at request time so
 * later registrations replace earlier ones (useful in tests).
 */
const handlers = new Map<IpcChannel, IpcHandler<IpcChannel>>();

/** Default provider — used until `setSessionProvider` is called. */
let sessionProvider: SessionProvider = () => null;

/**
 * Tracks whether `registerIpcRouter` has wired `ipcMain.handle` for
 * every channel. Re-running registration is idempotent: existing
 * handlers are removed first so test setups can call this repeatedly.
 */
let registered = false;

/**
 * Bind a service implementation to a channel. Idempotent — calling
 * `bindHandler` twice replaces the previous binding for that channel.
 *
 * Each phase calls this for the channels it owns, e.g.
 *
 * ```ts
 * bindHandler('auth.login', async (payload, _session) =>
 *   authService.login(payload),
 * );
 * ```
 *
 * The handler receives the already-parsed payload (typed via
 * `IpcRequest<C>`) and may throw any of the typed errors from
 * `errors.ts`; the router translates those into the IPC envelope.
 */
export function bindHandler<C extends IpcChannel>(
  channel: C,
  handler: IpcHandler<C>,
): void {
  // The cast is safe: `Map` cannot encode the per-key relationship
  // between channel name and payload type, but the `bindHandler`
  // signature enforces it at the call site. The double cast through
  // `unknown` is required because the per-channel `IpcHandler<C>`
  // signatures are not assignable to each other (their request and
  // response types vary by channel).
  handlers.set(channel, handler as unknown as IpcHandler<IpcChannel>);
}

/**
 * Remove the handler for a channel. Subsequent invocations will return
 * `UNKNOWN_CHANNEL` until a new handler is bound. Used by tests for
 * isolation; production code generally does not need this.
 */
export function unbindHandler(channel: IpcChannel): void {
  handlers.delete(channel);
}

/** Replace the session provider. Called by the auth bootstrap. */
export function setSessionProvider(provider: SessionProvider): void {
  sessionProvider = provider;
}

/**
 * Register `ipcMain.handle` for every channel in `ALLOWED_CHANNELS`.
 *
 * Safe to call multiple times — existing registrations are removed
 * first. After this call, every allow-listed channel is reachable from
 * the renderer; channels with no bound handler yield `UNKNOWN_CHANNEL`.
 * Channels not in `ALLOWED_CHANNELS` are not registered at all and
 * therefore cannot be invoked from the renderer (the preload bridge
 * also blocks them, design §Security).
 */
export function registerIpcRouter(): void {
  if (registered) {
    // Tear down so we can re-register cleanly.
    for (const channel of ALLOWED_CHANNELS) {
      ipcMain.removeHandler(channel);
    }
  }

  for (const channel of ALLOWED_CHANNELS) {
    ipcMain.handle(channel, (_event, payload: unknown) =>
      dispatch(channel, payload),
    );
  }

  registered = true;
}

/**
 * Tear down all `ipcMain.handle` registrations and clear bound
 * handlers. Used by tests; production code typically lets the process
 * own the lifecycle.
 */
export function disposeIpcRouter(): void {
  if (registered) {
    for (const channel of ALLOWED_CHANNELS) {
      ipcMain.removeHandler(channel);
    }
    registered = false;
  }
  handlers.clear();
  sessionProvider = () => null;
}

/**
 * Dispatch a single invocation through the guard → validate → handle
 * pipeline. Always returns an envelope — never throws — so the
 * renderer side always receives a well-formed response.
 *
 * Exported for unit tests; production callers go through
 * `ipcMain.handle` registered in `registerIpcRouter`.
 */
export async function dispatch<C extends IpcChannel>(
  channel: C,
  payload: unknown,
): Promise<IpcResult<IpcResponse<C>>> {
  try {
    const handler = handlers.get(channel) as IpcHandler<C> | undefined;
    if (!handler) {
      // The channel is in the allow-list but no service has bound to
      // it yet. Surface as `UNKNOWN_CHANNEL` so the renderer's
      // `useIpc` hook handles the case identically to a name typo
      // (Req 28.3).
      throw new UnknownChannelError(channel);
    }

    const session = sessionProvider();
    requireRole(session, ROLE_MATRIX[channel]);

    const schema = SCHEMAS[channel];
    // Zod throws a `ZodError`; `mapError` translates that to
    // `VALIDATION` with the offending field path (Req 29.1, 29.2).
    const parsed = schema.parse(payload) as IpcRequest<C>;

    const data = await handler(parsed, session);
    return ok(data);
  } catch (error) {
    return mapError(error);
  }
}

/**
 * Read-only view of the currently-bound handlers. Useful for tests
 * that need to assert which channels have been wired without exposing
 * a way to mutate the underlying map.
 */
export function getBoundChannels(): readonly IpcChannel[] {
  return Array.from(handlers.keys());
}

// Reference `IpcContract` so a typo in any of the contract keys above
// is caught by the type-checker. The empty assignment is tree-shaken.
const __contractTypeCheck: IpcContract | undefined = undefined;
void __contractTypeCheck;
