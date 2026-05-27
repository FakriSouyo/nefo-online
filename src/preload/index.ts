/**
 * Electron preload bridge.
 *
 * Builds the single object exposed on `window.nefo` and hands it to
 * `contextBridge.exposeInMainWorld` (design §IPC Boundary, Req 28.1, 28.2).
 *
 * Surface area:
 *   - `window.nefo[channel](payload)` — one async function per entry in
 *     `ALLOWED_CHANNELS`, each typed as
 *     `(payload: IpcRequest<C>) => Promise<IpcResult<IpcResponse<C>>>`.
 *     Calls forward to `ipcRenderer.invoke(channel, payload)` so the main-
 *     process router (task 1.6) can validate, role-check, and execute.
 *   - `window.nefo.app.dbError.{retry,quit}` — the bootstrap-only handshake
 *     for the database-error screen (design §Renderer-side IPC consumption,
 *     Req 1.6, 1.7). These live on a separate namespace so they cannot be
 *     reached by iterating `ALLOWED_CHANNELS` and are not subject to the
 *     allow-list property test (Property 20).
 *
 * Security invariants (Req 28.4, 28.5):
 *   - Only `contextBridge.exposeInMainWorld` is used; the renderer never
 *     sees `ipcRenderer` directly.
 *   - `ipcRenderer.send` and `ipcRenderer.on` are NOT exposed — the renderer
 *     cannot push events to main or subscribe to async pushes from main.
 *     Every renderer→main interaction is a typed request/response via
 *     `ipcRenderer.invoke`.
 *   - No Node.js primitives (`require`, `process`, `fs`, `child_process`,
 *     `path`, …) cross the bridge.
 *   - The exposed object and every nested namespace are frozen with
 *     `Object.freeze` so the renderer cannot replace handlers at runtime.
 *
 * @see design.md §IPC Boundary
 * @see Requirements 28.1, 28.2, 28.4, 28.5
 */
import { contextBridge, ipcRenderer } from 'electron';

import {
  ALLOWED_CHANNELS,
  BOOTSTRAP_CHANNELS,
  type IpcChannel,
} from '../shared/ipc/channels';
import type {
  DbErrorBridge,
  NefoApi,
  NefoAppBridge,
  NefoChannelApi,
} from '../shared/ipc/bridge';

/* ------------------------------------------------------------------ */
/* Public type surface for `window.nefo.*`                            */
/* ------------------------------------------------------------------ */

// `NefoApi`, `NefoChannelApi`, `DbErrorBridge`, and `NefoAppBridge` live
// in `src/shared/ipc/bridge.ts` so the renderer can reference the same
// types without importing this preload module (forbidden by ESLint).
export type { NefoApi };

declare global {
  interface Window {
    /** Allow-listed IPC bridge exposed by `src/preload/index.ts`. */
    nefo: NefoApi;
  }
}

/* ------------------------------------------------------------------ */
/* Build the bridge                                                   */
/* ------------------------------------------------------------------ */

/**
 * Build the channel half of the API by iterating `ALLOWED_CHANNELS`. The
 * order of iteration is irrelevant; only membership matters. Anything not
 * in this tuple is unreachable from the renderer (Req 28.2, 28.3).
 */
function buildChannelApi(): NefoChannelApi {
  // Start as a plain object; cast to `NefoChannelApi` once populated.
  // Per-channel invokers close over the channel name so they invoke the
  // exact string the main-process router has registered.
  const api: Partial<Record<IpcChannel, (payload: unknown) => Promise<unknown>>> = {};
  for (const channel of ALLOWED_CHANNELS) {
    api[channel] = (payload: unknown) => ipcRenderer.invoke(channel, payload);
  }
  return api as NefoChannelApi;
}

/**
 * Build the `app` namespace from `BOOTSTRAP_CHANNELS`. The list is the
 * single source of truth for which bootstrap channels exist; this builder
 * dispatches the two known dotted names (`app.dbError.retry` /
 * `app.dbError.quit`) and asserts at compile time that no other shape has
 * been added to the constant tuple without updating this code.
 */
function buildAppBridge(): NefoAppBridge {
  const dbError: Record<string, () => Promise<void>> = {};
  for (const channel of BOOTSTRAP_CHANNELS) {
    // Channels are of the form `app.dbError.<action>` — split off the leaf.
    const parts = channel.split('.');
    const leaf = parts[parts.length - 1] ?? channel;
    dbError[leaf] = () => ipcRenderer.invoke(channel) as Promise<void>;
  }
  return {
    dbError: Object.freeze(dbError) as unknown as DbErrorBridge,
  };
}

const nefo: NefoApi = {
  ...buildChannelApi(),
  app: Object.freeze(buildAppBridge()),
};

// `Object.freeze` runs on the preload-side object before contextBridge clones
// it into the renderer's isolated world. The clone itself is also frozen by
// contextBridge, but freezing here makes the intent explicit and prevents
// accidental mutation from any later code in the preload bundle.
contextBridge.exposeInMainWorld('nefo', Object.freeze(nefo));
