/**
 * Audio Zustand store.
 *
 * Caches the `enable_interaction_sounds` boolean so the `useAppSound` hook
 * (task 9.4) can suppress playback synchronously without awaiting an IPC
 * round-trip on every event (design §Audio Service Architecture, Req 24.1).
 *
 * The on-disk source of truth is `app_settings.enable_interaction_sounds`
 * (Req 23.7). The setting is hydrated through `settings.get` after login
 * (Req 4.8 — readable by any role) and refreshed when `settings.update`
 * succeeds. This store mirrors that value for the renderer.
 */
import { create } from 'zustand';

export interface AudioState {
  /** Whether interaction sounds are enabled. Mirrors app_settings. */
  enabled: boolean;
  /** Hydrate or update the cached value from a settings read/update. */
  setEnabled: (enabled: boolean) => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  // Default to `true` — matches the default in `prisma/schema.prisma`. The
  // first `settings.get` call after the renderer boots will overwrite this
  // with the persisted value.
  enabled: true,
  setEnabled: (enabled) => set({ enabled }),
}));
