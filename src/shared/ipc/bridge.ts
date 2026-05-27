/**
 * Typing for the renderer-visible IPC bridge (`window.nefo.*`).
 *
 * The preload script (`src/preload/index.ts`) builds the runtime object
 * with `contextBridge.exposeInMainWorld('nefo', api)` and the renderer
 * consumes it via the `useIpc` hook. Both sides share this type so the
 * channel signatures cannot drift.
 *
 * Why it lives in `@shared`:
 *   - Renderer code is forbidden by ESLint from importing `src/preload`
 *     (see `.eslintrc.cjs`), so the `declare global { Window.nefo: ... }`
 *     in the preload file is invisible to the renderer compilation unit.
 *   - The renderer ambient declaration in `src/renderer/types/global.d.ts`
 *     references this type, and the preload re-declares the same global
 *     using the same type. Single source of truth.
 *
 * Bootstrap-only handshake:
 *   `app.dbError.{retry,quit}` (Req 1.6, 1.7, design §Renderer-side IPC
 *   consumption) is exposed under a separate `app` namespace so it cannot
 *   be reached by iterating `ALLOWED_CHANNELS` and is not subject to the
 *   allow-list property test (Property 20).
 */
import type { IpcChannel } from './channels';
import type { IpcRequest, IpcResponse } from './contracts';
import type { IpcResult } from '../result';

/** Typed invoker for a single allow-listed channel. */
export type ChannelInvoker<C extends IpcChannel> = (
  payload: IpcRequest<C>,
) => Promise<IpcResult<IpcResponse<C>>>;

/** Map of every allow-listed channel to its typed invoker. */
export type NefoChannelApi = {
  [C in IpcChannel]: ChannelInvoker<C>;
};

/**
 * Bootstrap-only handshake used by the database-error screen (Req 1.6,
 * 1.7). These channels exist outside the regular service layer because
 * they must work even when the database failed to initialise.
 */
export interface DbErrorBridge {
  /** Re-runs `Database_Service.init()` and reroutes the renderer on success. */
  retry(): Promise<void>;
  /** Quits the Electron app cleanly. */
  quit(): Promise<void>;
}

/** The `app` namespace on `window.nefo`. */
export interface NefoAppBridge {
  dbError: DbErrorBridge;
}

/** Full type of `window.nefo` exposed by the preload. */
export type NefoApi = NefoChannelApi & { app: NefoAppBridge };
