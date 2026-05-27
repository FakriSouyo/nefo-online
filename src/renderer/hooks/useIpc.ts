/**
 * `useIpc` — typed wrapper around `window.nefo.*`.
 *
 * Every IPC call from the renderer goes through this hook (or the helper
 * `invokeIpc` exported below for non-React call sites). It:
 *
 *   1. Looks up the channel-specific invoker on `window.nefo` and forwards
 *      the typed payload (design §IPC Boundary, Req 28.1, 28.2).
 *   2. Awaits the `IpcResult<T>` envelope returned by the main-process
 *      router (Req 29.2).
 *   3. On `{ ok: true }`, returns the inner `data` (the natural shape the
 *      caller wants).
 *   4. On `{ ok: false }`, surfaces a toast for the user (Req 27.6, 27.7
 *      give the inline-form-error rules; toasts cover the unattached case
 *      such as background fetches), and either rejects or returns `null`
 *      depending on the caller's preference.
 *
 * Call sites can pass `{ swallow: true }` to skip the toast — this is used
 * by callers that already render the error inline (login form, validation
 * surfaces) so the user does not see two copies of the same message.
 *
 * Type inference:
 *   The generic `C extends IpcChannel` lets TypeScript infer both the
 *   request and response types from `IpcContract`. The compile-time
 *   parity assertion in `src/shared/ipc/contracts.ts` keeps the channel
 *   tuple and contract map in sync.
 *
 * @see design.md §Renderer-side IPC consumption
 * @see Requirements 27.6, 27.7, 28.1, 28.2, 29.2
 */
import { useCallback } from 'react';

import {
  type IpcChannel,
  type IpcRequest,
  type IpcResponse,
  type IpcResult,
} from '@shared';

import { showErrorToast } from '../components/ToastHost';

/** Options accepted by every `invokeIpc` / `useIpc().call` invocation. */
export interface InvokeOptions {
  /**
   * When `true`, do not surface a toast for `{ ok: false }` responses. The
   * caller takes responsibility for rendering the error (e.g. inline under
   * a form input). Defaults to `false`.
   */
  swallow?: boolean;
}

/** Error thrown by the strict variant when the IPC call returns `ok: false`. */
export class IpcCallError extends Error {
  readonly code: string;
  readonly field?: string;
  readonly channel: string;

  constructor(channel: string, code: string, message: string, field?: string) {
    super(message);
    this.name = 'IpcCallError';
    this.channel = channel;
    this.code = code;
    if (field !== undefined) this.field = field;
  }
}

/**
 * Calls a channel and returns the `data` payload directly. Rejects with
 * `IpcCallError` when the result is non-OK. This is the variant TanStack
 * Query expects (queries throw on error, then map to `error` state).
 *
 * Toast surfacing happens here so background queries get user-visible
 * feedback even though their `useQuery` consumer might not render the
 * error directly.
 */
export async function invokeIpc<C extends IpcChannel>(
  channel: C,
  payload: IpcRequest<C>,
  options: InvokeOptions = {},
): Promise<IpcResponse<C>> {
  const result = await invokeIpcRaw(channel, payload);
  if (result.ok) return result.data;

  if (!options.swallow) {
    showErrorToast(result.error.message, result.error.code);
  }
  throw new IpcCallError(
    channel,
    result.error.code,
    result.error.message,
    result.error.field,
  );
}

/**
 * Lower-level variant that returns the raw `IpcResult<T>` envelope without
 * throwing. Use this when the caller wants to branch on success/failure
 * (e.g. login form) and surface the error inline.
 */
export async function invokeIpcRaw<C extends IpcChannel>(
  channel: C,
  payload: IpcRequest<C>,
): Promise<IpcResult<IpcResponse<C>>> {
  const bridge = window.nefo;
  if (!bridge) {
    // The preload script always exposes `window.nefo` — but if a developer
    // somehow loads this module outside of Electron (e.g. a stray test in
    // the wrong vitest project), surface a structured error rather than a
    // cryptic `undefined is not a function`.
    return {
      ok: false,
      error: {
        code: 'INTERNAL',
        message:
          'IPC bridge not available. The preload script did not expose window.nefo.',
      },
    };
  }
  // The preload bridge typing guarantees `bridge[channel]` is a function
  // returning `Promise<IpcResult<IpcResponse<C>>>`. We narrow with a cast
  // here because TypeScript cannot prove `payload` is `IpcRequest<C>` for
  // the dynamically indexed `channel`.
  const invoker = bridge[channel] as (
    p: IpcRequest<C>,
  ) => Promise<IpcResult<IpcResponse<C>>>;
  return invoker(payload);
}

/**
 * React hook variant. Returns a stable `call` function bound to the given
 * channel so consumers can use it inside event handlers without rebuilding
 * the closure on every render.
 *
 * @example
 *   const login = useIpc('auth.login');
 *   const onSubmit = async (form) => {
 *     try {
 *       const { session } = await login({ username, password });
 *       setSession(session);
 *     } catch (err) {
 *       // toast already shown by useIpc unless `{ swallow: true }`
 *     }
 *   };
 */
export function useIpc<C extends IpcChannel>(
  channel: C,
): (payload: IpcRequest<C>, options?: InvokeOptions) => Promise<IpcResponse<C>> {
  return useCallback(
    (payload: IpcRequest<C>, options?: InvokeOptions) =>
      invokeIpc(channel, payload, options),
    [channel],
  );
}
