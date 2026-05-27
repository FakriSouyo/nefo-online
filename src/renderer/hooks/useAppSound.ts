/**
 * `useAppSound` — renderer-side Audio_Service facade.
 *
 * Exposes the six event-bound play functions called out in Req 24.4:
 *
 *   - `playTap`     — Cart add/remove (Req 24.2 first clause)
 *   - `playConfirm` — Cash or QRIS payment confirmed (Req 24.2)
 *   - `playSuccess` — Transaction completes (Req 24.2)
 *   - `playError`   — Transaction or print fails (Req 24.2)
 *   - `playOpen`    — Modal open (Req 24.2)
 *   - `playClose`   — Modal close (Req 24.2)
 *
 * No other event ever calls one of these — hover, scroll, focus, and
 * keystroke remain silent (Req 24.3). The hook returns stable function
 * identities so call sites can drop them straight into `onClick`/effect
 * dependency arrays without re-rendering descendants.
 *
 * Sound_Setting plumbing
 * ----------------------
 * The on-disk source of truth is `app_settings.enable_interaction_sounds`
 * (Req 23.7), readable by any role (Req 4.8). The renderer caches the
 * boolean in `useAudioStore` after each `settings.get` / `settings.update`
 * round trip — see `src/renderer/store/audio.store.ts`. Reading from the
 * store keeps `playX()` synchronous so visual feedback stays within the
 * 100ms budget required by Req 24.5 even when audio is suppressed.
 *
 * The design document references a `useSettingsQuery(['enable_interaction_sounds'])`
 * helper. This codebase fulfils the same requirement through the audio
 * store (the store's docstring spells out that it exists so this hook can
 * suppress playback synchronously) — semantically identical, no IPC on
 * every keypress.
 *
 * Audio playback strategy
 * -----------------------
 * The task brief specifies HTMLAudioElement or the Web Audio API. We use
 * one HTMLAudioElement per sound, lazily constructed and module-level so
 * the file load happens once on first play and subsequent plays reuse the
 * cached buffer to meet the 150ms playback start target (Req 24.6).
 *
 * Each `play()` call resets `currentTime` to `0` so back-to-back taps
 * trigger an audible re-trigger rather than getting swallowed by the
 * existing playback head.
 *
 * Failure handling
 * ----------------
 * Per Req 24.7, a load or play failure must be silently suppressed:
 *
 *   - The Audio constructor itself can throw in stripped-down test
 *     environments (no DOM). The whole creation step lives behind a
 *     `try`.
 *   - `HTMLAudioElement.play()` returns a Promise that rejects on user-
 *     gesture / autoplay / decode errors. We attach a `.catch(() => {})`
 *     that swallows the rejection.
 *   - `error` events (file missing, decode failed) are logged at debug
 *     level only — they never throw upwards.
 *
 * In all cases the triggering action proceeds and the visual feedback
 * required by Req 24.5 still fires (the visual change is dispatched
 * synchronously by the call site alongside `playX()`).
 *
 * @see design.md §Audio Service Architecture
 * @see Requirements 24.1, 24.2, 24.3, 24.4, 24.6, 24.7
 */
import { useCallback, useEffect, useMemo } from 'react';

import { useAudioStore } from '../store/audio.store';

/**
 * The six sound keys defined by Req 24.4. Anything outside this union is
 * a programming error — the type prevents call sites from inventing new
 * events and accidentally bypassing the Req 24.3 silent-on-hover rule.
 */
export type AppSoundKey =
  | 'tap'
  | 'confirm'
  | 'success'
  | 'error'
  | 'open'
  | 'close';

/**
 * File names sit under `assets/sounds/` in the bundled renderer resources
 * (task 10.8 wires `extraResources`). The base path is relative so the
 * URLs resolve under both Vite dev (`http://localhost:5173/sounds/...`)
 * and the Electron `file://` production bundle.
 */
const SOUND_FILES: Record<AppSoundKey, string> = {
  tap: 'tap-soft.mp3',
  confirm: 'confirm-bell.mp3',
  success: 'success-chime.mp3',
  error: 'error-buzz.mp3',
  open: 'modal-open.mp3',
  close: 'modal-close.mp3',
};

const SOUND_BASE_URL = 'sounds/';

/**
 * Lazily constructed audio elements. Module-level so multiple components
 * mounting `useAppSound` share the same buffer cache — every play after
 * the first is a near-instant re-trigger (Req 24.6).
 *
 * `null` slots mean the element either has not been requested yet or
 * the construction step previously failed. Either way, `getAudio` will
 * try once more on the next call so a transient failure does not
 * permanently disable the sound.
 */
const audioCache: Partial<Record<AppSoundKey, HTMLAudioElement | null>> = {};

/**
 * Returns the cached `HTMLAudioElement` for the given key, constructing
 * one lazily on first request. Returns `null` whenever construction
 * fails (e.g. running under a test environment without `Audio`) so the
 * caller can fall through to a no-op (Req 24.7).
 */
function getAudio(key: AppSoundKey): HTMLAudioElement | null {
  // Guard against missing DOM — running this hook outside a browser
  // (Node-mode unit test, SSR) should not crash the app.
  if (typeof Audio === 'undefined') return null;

  const cached = audioCache[key];
  if (cached) return cached;

  try {
    const el = new Audio(`${SOUND_BASE_URL}${SOUND_FILES[key]}`);
    el.preload = 'auto';
    // Silently swallow load errors so a missing or unreadable asset
    // never bubbles up as an uncaught event (Req 24.7).
    el.addEventListener('error', () => {
      /* intentional no-op — Req 24.7 */
    });
    audioCache[key] = el;
    return el;
  } catch {
    audioCache[key] = null;
    return null;
  }
}

/**
 * Internal play function shared by all six event-bound wrappers. Reads
 * the current Sound_Setting synchronously from the audio store and
 * suppresses the entire playback path when disabled (Req 24.1).
 */
function playSound(key: AppSoundKey, enabled: boolean): void {
  if (!enabled) return; // Req 24.1
  const el = getAudio(key);
  if (!el) return;
  try {
    // Reset the playback head so rapid repeated triggers (e.g. the
    // cashier tapping "+" on the cart five times in a second) re-fire
    // audibly rather than blending into the in-flight playback.
    el.currentTime = 0;
    // `play()` returns a Promise on modern browsers; rejections happen
    // for autoplay restrictions, decode errors, etc. Swallow them so
    // the triggering action proceeds (Req 24.7).
    const result = el.play();
    if (result && typeof result.then === 'function') {
      result.catch(() => {
        /* intentional no-op — Req 24.7 */
      });
    }
  } catch {
    /* intentional no-op — Req 24.7 */
  }
}

/** Public shape returned by `useAppSound`. */
export interface UseAppSoundValue {
  /** Cart add/remove tap (Req 24.2). */
  playTap: () => void;
  /** Cash or QRIS payment confirmed (Req 24.2). */
  playConfirm: () => void;
  /** Transaction completed (Req 24.2). */
  playSuccess: () => void;
  /** Transaction or print failed (Req 24.2). */
  playError: () => void;
  /** Modal opened (Req 24.2). */
  playOpen: () => void;
  /** Modal closed (Req 24.2). */
  playClose: () => void;
}

export function useAppSound(): UseAppSoundValue {
  // Subscribing through Zustand so the hook re-evaluates when the
  // setting flips at runtime (Req 23.7 — toggling Sound_Setting takes
  // effect on the next user-initiated event).
  const enabled = useAudioStore((s) => s.enabled);

  const playTap = useCallback(() => playSound('tap', enabled), [enabled]);
  const playConfirm = useCallback(
    () => playSound('confirm', enabled),
    [enabled],
  );
  const playSuccess = useCallback(
    () => playSound('success', enabled),
    [enabled],
  );
  const playError = useCallback(() => playSound('error', enabled), [enabled]);
  const playOpen = useCallback(() => playSound('open', enabled), [enabled]);
  const playClose = useCallback(() => playSound('close', enabled), [enabled]);

  // Memoize the returned object so call sites that destructure into
  // effect dependencies don't re-run on every render.
  return useMemo(
    () => ({
      playTap,
      playConfirm,
      playSuccess,
      playError,
      playOpen,
      playClose,
    }),
    [playTap, playConfirm, playSuccess, playError, playOpen, playClose],
  );
}

/**
 * Test-only escape hatch. Resets the module-level audio cache so each
 * test starts from a clean slate. Not exported in production code paths
 * — call sites should never need to clear the cache at runtime since
 * the elements are cheap singletons.
 *
 * @internal
 */
export function __resetAudioCacheForTests(): void {
  for (const key of Object.keys(audioCache) as AppSoundKey[]) {
    delete audioCache[key];
  }
}

/**
 * `useModalSounds` — narrow helper that wires the modal open/close
 * sound contract (Req 24.2 last clause, Req 24.5) without forcing
 * each modal to repeat the same `useEffect` plumbing.
 *
 * Behaviour:
 *
 *   - Plays `playOpen` exactly once on mount, paired with the host
 *     component's daisyUI `modal-open` entrance animation. The visual
 *     transition (the dialog rendering) is dispatched synchronously
 *     by React on the same commit, so the visual feedback fires
 *     within Req 24.5's 100ms budget regardless of Sound_Setting.
 *   - Returns a `closeWithSound` wrapper that fires `playClose`
 *     synchronously and then invokes the supplied close callback.
 *     Use it for every dismissal path the modal exposes (Cancel
 *     button, Esc key, backdrop click) so the audible exit matches
 *     the unmount animation.
 *
 * The mount-only `playOpen` intentionally does not depend on
 * `playOpen` itself: that function's identity changes whenever the
 * Sound_Setting boolean flips, and we do not want a settings toggle
 * to re-fire the open chime on an already-open modal.
 *
 * @see Requirements 24.2, 24.5
 */
export function useModalSounds(): {
  closeWithSound: (close: () => void) => void;
} {
  const { playOpen, playClose } = useAppSound();

  useEffect(() => {
    playOpen();
    // Mount-only — see docstring above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    closeWithSound: (close: () => void) => {
      playClose();
      close();
    },
  };
}
