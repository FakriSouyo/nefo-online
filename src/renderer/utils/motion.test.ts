/**
 * @vitest-environment jsdom
 *
 * Unit tests for the animation system + reduced-motion helpers.
 *
 * The presets and pure helpers are exercised against the spec ranges
 * (Req 26.1-26.5). The reduced-motion branch (Req 26.6) is exercised
 * by mocking `window.matchMedia` so we can flip the preference without
 * actually touching the OS setting. The hook is rendered through
 * `@testing-library/react`'s `renderHook` so its `useState` /
 * `useEffect` plumbing is exercised end-to-end.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import {
  MODAL_OVERLAY_OPACITY,
  MOTION_DURATION_MS,
  MOTION_EASING,
  PRESS_SCALE,
  STAGGER_MAX_GAP_MS,
  STAGGER_MIN_GAP_MS,
  modalOverlayOpacity,
  motionDurationMs,
  motionTransition,
  prefersReducedMotion,
  pressScale,
  staggerDelayMs,
  usePrefersReducedMotion,
  withReducedMotion,
} from './motion';

/* ------------------------------------------------------------------ */
/* matchMedia helpers                                                 */
/* ------------------------------------------------------------------ */

interface FakeMediaQueryList {
  matches: boolean;
  media: string;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  // Permit tests to flip `matches` and notify listeners.
  _trigger: (matches: boolean) => void;
}

/**
 * Build a fake `MediaQueryList` whose `addEventListener` records each
 * subscriber so the test can flip `matches` and dispatch a `change`
 * event manually. jsdom ships a `matchMedia` stub that always returns
 * `matches: false` and ignores listeners, which would make the hook's
 * "OS toggled while running" path unverifiable.
 */
function makeFakeMql(initial: boolean): FakeMediaQueryList {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const mql: FakeMediaQueryList = {
    matches: initial,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
      listeners.add(cb);
    }),
    removeEventListener: vi.fn(
      (_event: string, cb: (e: MediaQueryListEvent) => void) => {
        listeners.delete(cb);
      },
    ),
    _trigger(matches: boolean) {
      this.matches = matches;
      const event = { matches } as MediaQueryListEvent;
      listeners.forEach((cb) => cb(event));
    },
  };
  return mql;
}

let currentMql: FakeMediaQueryList | null = null;
const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  currentMql = makeFakeMql(false);
  window.matchMedia = vi.fn(() => currentMql) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  currentMql = null;
});

/* ------------------------------------------------------------------ */
/* Presets (Req 26.1, 26.2, 26.3, 26.4, 26.5)                         */
/* ------------------------------------------------------------------ */

describe('motion presets', () => {
  it('every duration preset is in the inclusive [150, 300] window (Req 26.1)', () => {
    for (const value of Object.values(MOTION_DURATION_MS)) {
      expect(value).toBeGreaterThanOrEqual(150);
      expect(value).toBeLessThanOrEqual(300);
    }
  });

  it('uses ease-out for entrances and ease-in for exits (Req 26.2)', () => {
    expect(MOTION_EASING.ENTRANCE).toBe('ease-out');
    expect(MOTION_EASING.EXIT).toBe('ease-in');
  });

  it('press scale is exactly 0.98 (Req 26.3)', () => {
    expect(PRESS_SCALE).toBe(0.98);
  });

  it('stagger gap bounds match the [1, 50]ms range (Req 26.4)', () => {
    expect(STAGGER_MIN_GAP_MS).toBe(1);
    expect(STAGGER_MAX_GAP_MS).toBe(50);
  });

  it('modal overlay opacity is exactly 0.5 (Req 26.5)', () => {
    expect(MODAL_OVERLAY_OPACITY).toBe(0.5);
  });
});

/* ------------------------------------------------------------------ */
/* prefersReducedMotion()                                             */
/* ------------------------------------------------------------------ */

describe('prefersReducedMotion', () => {
  it('returns false when the OS reports no preference', () => {
    currentMql!.matches = false;
    expect(prefersReducedMotion()).toBe(false);
  });

  it('returns true when the OS reports the reduce preference', () => {
    currentMql!.matches = true;
    expect(prefersReducedMotion()).toBe(true);
  });

  it('queries the (prefers-reduced-motion: reduce) media query', () => {
    prefersReducedMotion();
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('falls back to false when matchMedia is unavailable', () => {
    // Simulate an environment without matchMedia (SSR, headless probe).
    // We only need to delete it for this assertion; the afterEach
    // restores the original.
    (window as unknown as { matchMedia: undefined }).matchMedia = undefined;
    expect(prefersReducedMotion()).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* motionDurationMs / motionTransition (Req 26.1, 26.2, 26.6)         */
/* ------------------------------------------------------------------ */

describe('motionDurationMs', () => {
  it('returns the preset value when reduced motion is off', () => {
    expect(motionDurationMs('FAST', false)).toBe(150);
    expect(motionDurationMs('NORMAL', false)).toBe(225);
    expect(motionDurationMs('SLOW', false)).toBe(300);
  });

  it('collapses to 0 when reduced motion is on (Req 26.6)', () => {
    expect(motionDurationMs('FAST', true)).toBe(0);
    expect(motionDurationMs('NORMAL', true)).toBe(0);
    expect(motionDurationMs('SLOW', true)).toBe(0);
  });
});

describe('motionTransition', () => {
  it('builds a CSS transition string with the preset duration and easing', () => {
    expect(motionTransition('opacity', 'NORMAL', 'ENTRANCE', false)).toBe(
      'opacity 225ms ease-out',
    );
    expect(motionTransition('transform', 'FAST', 'EXIT', false)).toBe(
      'transform 150ms ease-in',
    );
  });

  it('returns "none" when reduced motion is on (Req 26.6)', () => {
    expect(motionTransition('opacity', 'NORMAL', 'ENTRANCE', true)).toBe('none');
    expect(motionTransition('transform', 'SLOW', 'EXIT', true)).toBe('none');
  });
});

/* ------------------------------------------------------------------ */
/* pressScale (Req 26.3, 26.6)                                        */
/* ------------------------------------------------------------------ */

describe('pressScale', () => {
  it('returns 1 when not pressed', () => {
    expect(pressScale(false, false)).toBe(1);
    expect(pressScale(false, true)).toBe(1);
  });

  it('returns 0.98 while pressed and reduced motion is off (Req 26.3)', () => {
    expect(pressScale(true, false)).toBe(0.98);
  });

  it('returns 1 while pressed when reduced motion is on (Req 26.6)', () => {
    expect(pressScale(true, true)).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* staggerDelayMs (Req 26.4, 26.6)                                    */
/* ------------------------------------------------------------------ */

describe('staggerDelayMs', () => {
  it('returns 0 for the first element (index 0)', () => {
    expect(staggerDelayMs(0, 30, false)).toBe(0);
  });

  it('returns index * gap for subsequent elements when in range', () => {
    expect(staggerDelayMs(1, 30, false)).toBe(30);
    expect(staggerDelayMs(3, 20, false)).toBe(60);
  });

  it('clamps gaps below 1ms up to 1ms (Req 26.4 lower bound)', () => {
    expect(staggerDelayMs(2, 0, false)).toBe(2);
    expect(staggerDelayMs(2, -10, false)).toBe(2);
  });

  it('clamps gaps above 50ms down to 50ms (Req 26.4 upper bound)', () => {
    expect(staggerDelayMs(2, 100, false)).toBe(100);
    expect(staggerDelayMs(3, 9999, false)).toBe(150);
  });

  it('returns 0 for every index when reduced motion is on (Req 26.6)', () => {
    expect(staggerDelayMs(0, 30, true)).toBe(0);
    expect(staggerDelayMs(1, 30, true)).toBe(0);
    expect(staggerDelayMs(50, 30, true)).toBe(0);
  });

  it('treats negative indices as the first element (defensive)', () => {
    expect(staggerDelayMs(-1, 30, false)).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* modalOverlayOpacity (Req 26.5, 26.6)                                */
/* ------------------------------------------------------------------ */

describe('modalOverlayOpacity', () => {
  it('returns 0.5 when reduced motion is off (Req 26.5)', () => {
    expect(modalOverlayOpacity(false)).toBe(0.5);
  });

  it('returns 0 when reduced motion is on (Req 26.6 — instantaneous, no fade)', () => {
    expect(modalOverlayOpacity(true)).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* withReducedMotion                                                  */
/* ------------------------------------------------------------------ */

describe('withReducedMotion', () => {
  it('returns the animated branch when reduced motion is off', () => {
    expect(withReducedMotion(false, 'instant', 'animated')).toBe('animated');
  });

  it('returns the instant branch when reduced motion is on (Req 26.6)', () => {
    expect(withReducedMotion(true, 'instant', 'animated')).toBe('instant');
  });
});

/* ------------------------------------------------------------------ */
/* usePrefersReducedMotion()                                          */
/* ------------------------------------------------------------------ */

describe('usePrefersReducedMotion', () => {
  it('returns the initial matchMedia value on mount', () => {
    currentMql!.matches = true;
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(true);
  });

  it('returns false when the OS reports no preference', () => {
    currentMql!.matches = false;
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
  });

  it('updates when the media-query change event fires (Req 26.6)', () => {
    currentMql!.matches = false;
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);

    act(() => {
      currentMql!._trigger(true);
    });
    expect(result.current).toBe(true);

    act(() => {
      currentMql!._trigger(false);
    });
    expect(result.current).toBe(false);
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => usePrefersReducedMotion());
    expect(currentMql!.addEventListener).toHaveBeenCalledTimes(1);
    unmount();
    expect(currentMql!.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
