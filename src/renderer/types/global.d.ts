/**
 * Renderer-side ambient declarations.
 *
 * Declares `window.nefo` so renderer code can call IPC channels with full
 * type inference. The runtime object is built by the preload script
 * (`src/preload/index.ts`) and exposed via `contextBridge.exposeInMainWorld`
 * (Req 28.1, 28.2). The shared `NefoApi` type lives in `@shared/ipc/bridge`
 * so the preload and the renderer reference the same source of truth even
 * though renderer code is forbidden from importing the preload directly.
 */
import type { NefoApi } from '@shared/ipc/bridge';

declare global {
  interface Window {
    /** Allow-listed IPC bridge exposed by the preload script. */
    readonly nefo: NefoApi;
  }
}

export {};
