import type { NefoApi } from '../shared/ipc/bridge';
export type { NefoApi };
declare global {
    interface Window {
        /** Allow-listed IPC bridge exposed by `src/preload/index.ts`. */
        nefo: NefoApi;
    }
}
//# sourceMappingURL=index.d.ts.map