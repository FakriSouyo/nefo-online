/**
 * @vitest-environment jsdom
 *
 * Unit tests for the `useAppSound` hook.
 *
 * Covers the four observable behaviors of Audio_Service:
 *
 *   1. When Sound_Setting is `false`, no `play()` is invoked (Req 24.1).
 *   2. When Sound_Setting is `true`, each of the six event-bound
 *      functions invokes `play()` exactly once (Req 24.2, 24.4).
 *   3. A failure inside `play()` (rejection or throw) is silently
 *      suppressed and never bubbles up (Req 24.7).
 *   4. The hook caches its `HTMLAudioElement` per sound key so back-to-
 *      back triggers reuse the same buffer (Req 24.6).
 *
 * The hook calls into the global `Audio` constructor lazily on first
 * play, so each test installs a stub via `vi.stubGlobal` and resets the
 * module-level cache through the exported test escape hatch.
 */
import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAudioStore } from '../store/audio.store';
import { __resetAudioCacheForTests, useAppSound, useModalSounds } from './useAppSound';

interface StubAudio {
  src: string;
  preload: string;
  currentTime: number;
  play: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
}

const constructed: StubAudio[] = [];

function installAudioStub(playImpl: () => Promise<void> | void = async () => undefined): void {
  constructed.length = 0;
  class FakeAudio implements StubAudio {
    public src: string;
    public preload = '';
    public currentTime = 0;
    public play = vi.fn(playImpl);
    public addEventListener = vi.fn();
    constructor(src: string) {
      this.src = src;
      constructed.push(this);
    }
  }
  vi.stubGlobal('Audio', FakeAudio as unknown as typeof Audio);
}

beforeEach(() => {
  __resetAudioCacheForTests();
  // Default: sound enabled and a benign `Audio` stub. Individual tests
  // override either as needed.
  useAudioStore.setState({ enabled: true });
  installAudioStub();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useAppSound — Sound_Setting gate (Req 24.1)', () => {
  it('does not construct or play any audio when sounds are disabled', () => {
    useAudioStore.setState({ enabled: false });

    const { result } = renderHook(() => useAppSound());
    act(() => {
      result.current.playTap();
      result.current.playConfirm();
      result.current.playSuccess();
      result.current.playError();
      result.current.playOpen();
      result.current.playClose();
    });

    expect(constructed).toHaveLength(0);
  });
});

describe('useAppSound — six event triggers (Req 24.2, 24.4)', () => {
  it('exposes exactly the six play functions named in Req 24.4', () => {
    const { result } = renderHook(() => useAppSound());
    expect(typeof result.current.playTap).toBe('function');
    expect(typeof result.current.playConfirm).toBe('function');
    expect(typeof result.current.playSuccess).toBe('function');
    expect(typeof result.current.playError).toBe('function');
    expect(typeof result.current.playOpen).toBe('function');
    expect(typeof result.current.playClose).toBe('function');
  });

  it('plays a distinct audio source for each of the six event functions', () => {
    const { result } = renderHook(() => useAppSound());
    act(() => {
      result.current.playTap();
      result.current.playConfirm();
      result.current.playSuccess();
      result.current.playError();
      result.current.playOpen();
      result.current.playClose();
    });

    // One element per key, six keys total.
    expect(constructed).toHaveLength(6);
    const sources = constructed.map((a) => a.src);
    expect(new Set(sources).size).toBe(6);
    for (const audio of constructed) {
      expect(audio.play).toHaveBeenCalledTimes(1);
    }
  });
});

describe('useAppSound — buffer reuse (Req 24.6)', () => {
  it('reuses the same HTMLAudioElement on repeated triggers of the same key', () => {
    const { result } = renderHook(() => useAppSound());
    act(() => {
      result.current.playTap();
      result.current.playTap();
      result.current.playTap();
    });

    expect(constructed).toHaveLength(1);
    expect(constructed[0]?.play).toHaveBeenCalledTimes(3);
  });

  it('resets currentTime to 0 before each play so rapid re-triggers re-fire', () => {
    const { result } = renderHook(() => useAppSound());
    act(() => {
      result.current.playTap();
    });
    constructed[0]!.currentTime = 5; // simulate playback head mid-clip
    act(() => {
      result.current.playTap();
    });
    expect(constructed[0]!.currentTime).toBe(0);
  });
});

describe('useAppSound — silent failure (Req 24.7)', () => {
  it('swallows a rejected play() promise without throwing', async () => {
    installAudioStub(() => Promise.reject(new Error('autoplay blocked')));

    const { result } = renderHook(() => useAppSound());
    expect(() =>
      act(() => {
        result.current.playTap();
      }),
    ).not.toThrow();

    // Let the rejected promise's `.catch` fire so any unhandled
    // rejection would have surfaced before the test exits.
    await Promise.resolve();
  });

  it('swallows a synchronous throw inside play()', () => {
    installAudioStub(() => {
      throw new Error('decode failed');
    });

    const { result } = renderHook(() => useAppSound());
    expect(() =>
      act(() => {
        result.current.playError();
      }),
    ).not.toThrow();
  });

  it('returns a no-op when the Audio constructor itself throws', () => {
    vi.stubGlobal(
      'Audio',
      class {
        constructor() {
          throw new Error('no codec');
        }
      } as unknown as typeof Audio,
    );

    const { result } = renderHook(() => useAppSound());
    expect(() =>
      act(() => {
        result.current.playTap();
      }),
    ).not.toThrow();
  });
});


/* ------------------------------------------------------------------ */
/* useModalSounds (Req 24.2 modal open/close, Req 24.5)                */
/* ------------------------------------------------------------------ */

// `useModalSounds` is a thin wrapper around `useAppSound` that fires
// `playOpen` once on mount and exposes `closeWithSound` for the modal
// dismissal paths. The tests below pin those two contracts.

describe('useModalSounds — modal open/close wiring (Req 24.2, 24.5)', () => {
  it('plays the modal-open sound exactly once on mount', () => {
    const { rerender } = renderHook(() => useModalSounds());

    // After mount we should see exactly one constructed `Audio` for
    // the open sound.
    expect(constructed).toHaveLength(1);
    expect(constructed[0]?.src).toMatch(/modal-open/);
    expect(constructed[0]?.play).toHaveBeenCalledTimes(1);

    // A re-render (e.g. parent state change) must not re-fire the
    // chime — the modal is still open.
    rerender();
    expect(constructed[0]?.play).toHaveBeenCalledTimes(1);
  });

  it('closeWithSound plays modal-close and then invokes the callback', () => {
    const { result } = renderHook(() => useModalSounds());
    const onClose = vi.fn();

    act(() => {
      result.current.closeWithSound(onClose);
    });

    // Two distinct sources should now exist: the on-mount open chime
    // and the on-close chime.
    const sources = constructed.map((a) => a.src);
    expect(sources.some((s) => /modal-open/.test(s))).toBe(true);
    expect(sources.some((s) => /modal-close/.test(s))).toBe(true);

    // The user-supplied close callback must have run.
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('still invokes the close callback when sound is disabled (Req 24.5)', () => {
    useAudioStore.setState({ enabled: false });

    const { result } = renderHook(() => useModalSounds());
    const onClose = vi.fn();

    // No audio constructed because the gate suppressed both
    // `playOpen` and the upcoming `playClose`.
    expect(constructed).toHaveLength(0);

    act(() => {
      result.current.closeWithSound(onClose);
    });

    // Visual feedback (the close callback running) is the synchronous
    // state change that Req 24.5 requires within 100ms regardless of
    // Sound_Setting.
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(constructed).toHaveLength(0);
  });
});
