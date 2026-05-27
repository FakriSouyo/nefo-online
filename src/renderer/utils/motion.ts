/**
 * Animation system + reduced-motion guard (Req 26.1-26.6).
 *
 * Single source of truth for every animated transition in the renderer.
 * The presets here are the only durations/easings/scales the UI is
 * allowed to use; component code should never hard-code numbers like
 * `0.95` or `400ms` into a className or `style`. That keeps the spec's
 * range invariants (150-300ms, 1-50ms stagger, exact 0.98 press scale)
 * provable from one file.
 *
 * Reduced-motion handling (Req 26.6):
 *
 *   The OS reports a "reduced motion" preference through the
 *   `(prefers-reduced-motion: reduce)` media query. When it matches, we
 *   replace each animation defined in clauses 1-5 with an instantaneous
 *   state change. Two surfaces consume the preference:
 *
 *     - `prefersReducedMotion()` — synchronous predicate, safe to call
 *       outside of React (loaders, event handlers). Reads
 *       `window.matchMedia` on demand and falls back to `false` when
 *       the API is unavailable (SSR, headless probes, etc.).
 *
 *     - `usePrefersReducedMotion()` — React hook that subscribes to
 *       media-query changes so a component re-renders when the user
 *       flips the OS toggle while the app is running.
 *
 *   Helper builders (`motionDurationMs`, `motionTransition`,
 *   `pressScale`, `staggerDelayMs`) take the boolean as an argument so
 *   the same module is usable from both contexts. Pass
 *   `prefersReducedMotion()` from a non-React caller, or the hook's
 *   value from a component.
 *
 * @see Requirements 26.1, 26.2, 26.3, 26.4, 26.5, 26.6
 */
import { useEffect, useState } from 'react';

/* ------------------------------------------------------------------ */
/* Presets                                                            */
/* ------------------------------------------------------------------ */

/**
 * Animation duration presets in milliseconds.
 *
 * Every value lies in the inclusive `[150, 300]` window mandated by
 * Req 26.1, so any preset chosen by component code is automatically
 * within range.
 *
 *   - `FAST`    — 150ms. Small, frequently-fired transitions
 *                 (button hover, tooltip fade-in).
 *   - `NORMAL`  — 225ms. Default for in-component state changes
 *                 (cart-row fade, panel slide).
 *   - `SLOW`    — 300ms. Reserved for full-screen / multi-element
 *                 entrances (modal open, route transition).
 */
export const MOTION_DURATION_MS = {
  FAST: 150,
  NORMAL: 225,
  SLOW: 300,
} as const;

export type MotionDurationKey = keyof typeof MOTION_DURATION_MS;

/**
 * Easing presets (Req 26.2).
 *
 *   - `ENTRANCE` uses `ease-out` so an element decelerates as it
 *     arrives, matching the user's expectation that incoming content
 *     "settles" into place.
 *   - `EXIT` uses `ease-in` so an element accelerates as it leaves,
 *     matching the expectation that departing content "rushes" away.
 *
 * Plain CSS keywords are used (rather than custom cubic-bezier curves)
 * so the values pass through `style={{ transition }}` and Tailwind
 * arbitrary values without translation.
 */
export const MOTION_EASING = {
  ENTRANCE: 'ease-out',
  EXIT: 'ease-in',
} as const;

export type MotionEasingKey = keyof typeof MOTION_EASING;

/**
 * Press-state scale transform (Req 26.3).
 *
 * Exactly `0.98` for the full duration of a press. Lives here so a
 * future refactor can't drift the value to `0.95` somewhere in JSX.
 */
export const PRESS_SCALE = 0.98;

/**
 * Modal overlay opacity (Req 26.5).
 *
 * The background scrim behind any open modal renders at 50% opacity.
 */
export const MODAL_OVERLAY_OPACITY = 0.5;

/**
 * Stagger gap bounds (Req 26.4).
 *
 * When multiple elements animate as a single sequence, consecutive
 * start times must be staggered by between 1ms and 50ms inclusive.
 * `STAGGER_GAP_MS` is the default value the helpers use; the bounds
 * are exposed so callers can clamp their own choices.
 */
export const STAGGER_MIN_GAP_MS = 1;
export const STAGGER_MAX_GAP_MS = 50;
export const STAGGER_GAP_MS = 30;

/* ------------------------------------------------------------------ */
/* Reduced-motion detection                                           */
/* ------------------------------------------------------------------ */

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Return `true` when the OS reports a reduced-motion preference.
 *
 * Safe to call outside of React (loaders, plain event handlers). When
 * `window.matchMedia` is unavailable — typically only in SSR or test
 * harnesses that haven't polyfilled the API — we conservatively return
 * `false` so the renderer animates normally rather than going dark.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * React hook that tracks the OS reduced-motion preference and
 * re-renders when it changes.
 *
 * The OS toggle can flip while the app is running (settings change,
 * accessibility profile switch). We subscribe to the media-query's
 * `change` event so a component using one of the motion helpers picks
 * up the new value on the next render without a manual reload.
 *
 * Returns `false` during SSR / when `matchMedia` is unavailable, then
 * resolves to the actual value on the first effect run.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    // Sync once on mount in case the value changed between the initial
    // `useState` call and the first effect (e.g., the OS toggled while
    // the component was being mounted).
    setReduced(mql.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };

    // `addEventListener` is the modern API (Safari 14+, all evergreens).
    // The deprecated `addListener` fallback is intentionally omitted —
    // the renderer ships in Electron 33 (Chromium 130+).
    mql.addEventListener('change', onChange);
    return () => {
      mql.removeEventListener('change', onChange);
    };
  }, []);

  return reduced;
}

/* ------------------------------------------------------------------ */
/* Helpers (Req 26.6 — instantaneous when reduced motion is on)       */
/* ------------------------------------------------------------------ */

/**
 * Resolve a duration preset to a millisecond count.
 *
 * Returns `0` when `reducedMotion` is `true`, collapsing the animation
 * to an instantaneous state change per Req 26.6. Otherwise returns the
 * preset value, which is guaranteed to fall in `[150, 300]` (Req 26.1).
 */
export function motionDurationMs(
  preset: MotionDurationKey,
  reducedMotion: boolean,
): number {
  if (reducedMotion) return 0;
  return MOTION_DURATION_MS[preset];
}

/**
 * Build a CSS `transition` value for a given property + preset.
 *
 * Returns `'none'` when reduced motion is requested, which CSS
 * interprets as "no transition" — the property snaps to its target
 * value instantly (Req 26.6). Otherwise returns
 * `<property> <duration>ms <easing>` using the preset duration and
 * the easing keyword for the requested phase (Req 26.1, 26.2).
 *
 * Example:
 *   motionTransition('opacity', 'NORMAL', 'ENTRANCE', false)
 *   // => 'opacity 225ms ease-out'
 */
export function motionTransition(
  property: string,
  preset: MotionDurationKey,
  phase: MotionEasingKey,
  reducedMotion: boolean,
): string {
  if (reducedMotion) return 'none';
  const duration = MOTION_DURATION_MS[preset];
  const easing = MOTION_EASING[phase];
  return `${property} ${duration}ms ${easing}`;
}

/**
 * Resolve the scale transform for a press-state element (Req 26.3).
 *
 * Returns `1` (the identity scale) when:
 *   - the element is not pressed, or
 *   - reduced motion is requested — Req 26.6 collapses the press
 *     animation to no visible scale change.
 *
 * Returns exactly `PRESS_SCALE` (0.98) for the duration of an active
 * press otherwise.
 */
export function pressScale(pressed: boolean, reducedMotion: boolean): number {
  if (!pressed) return 1;
  if (reducedMotion) return 1;
  return PRESS_SCALE;
}

/**
 * Compute the start delay (ms) for the `index`-th element in a
 * staggered sequence (Req 26.4).
 *
 * The `gapMs` argument is clamped to `[STAGGER_MIN_GAP_MS,
 * STAGGER_MAX_GAP_MS]` so callers can't accidentally specify a
 * 0ms or 100ms gap — both would violate Req 26.4. The first element
 * (`index === 0`) always receives a `0ms` delay, since "stagger
 * between consecutive elements" applies starting at the second item.
 *
 * Returns `0` when reduced motion is requested — every element starts
 * simultaneously, equivalent to no animation (Req 26.6).
 */
export function staggerDelayMs(
  index: number,
  gapMs: number,
  reducedMotion: boolean,
): number {
  if (reducedMotion) return 0;
  if (index <= 0) return 0;
  const clampedGap = Math.min(
    STAGGER_MAX_GAP_MS,
    Math.max(STAGGER_MIN_GAP_MS, Math.floor(gapMs)),
  );
  return index * clampedGap;
}

/**
 * Resolve the modal overlay opacity (Req 26.5).
 *
 * Returns `0` when reduced motion is requested, collapsing the
 * overlay's fade-in/out to an instantaneous state change. The overlay
 * itself still renders (the modal still needs a click-trap surface);
 * components that want to hide it entirely under reduced motion should
 * branch on `reducedMotion` themselves.
 *
 * Otherwise returns `MODAL_OVERLAY_OPACITY` (0.5).
 */
export function modalOverlayOpacity(reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  return MODAL_OVERLAY_OPACITY;
}

/**
 * Generic switch: return `instant` under reduced motion, otherwise
 * `animated`. Useful for component-level branching that doesn't fit
 * one of the typed helpers above (e.g., picking between two Tailwind
 * className strings).
 *
 *   className={withReducedMotion(reduced, 'opacity-100', 'transition-opacity duration-150 ease-out opacity-100')}
 */
export function withReducedMotion<T>(
  reducedMotion: boolean,
  instant: T,
  animated: T,
): T {
  return reducedMotion ? instant : animated;
}
