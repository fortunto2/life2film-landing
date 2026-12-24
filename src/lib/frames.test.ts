import { afterEach, describe, expect, test, vi } from 'vitest';
import { locateCut, openVideo } from './frames';

const second = { duration: 7 };
vi.mock('./frames-webcodecs', () => ({ openVideoWebCodecs: async () => second }));

/** A video as a function: flat colour per shot, cuts at the given instants. */
function shots(cuts: number[], colours: number[]) {
  return async (t: number) => {
    const i = cuts.filter((c) => t >= c).length;
    const v = colours[i % colours.length];
    return { r: v, g: v, b: v };
  };
}

describe('locateCut', () => {
  test('finds the cut when the coarse guess is several steps late or early', async () => {
    // Measured on a synthetic video: the engine smooths the diff signal over 25 samples, and the
    // peak it reports lands up to half a second from the real cut. A ±1-step refine cannot
    // recover that; the clip then opens on the tail of the previous shot.
    const video = shots([6], [20, 200]);
    for (const guess of [5.6, 6.4, 5.95]) {
      const at = await locateCut(video, guess, 0.1, { lo: 0, hi: 18 });
      expect(Math.abs(at - 6)).toBeLessThanOrEqual(0.011);
    }
  });

  test('never crosses into the next cut', async () => {
    // Two cuts 0.3s apart: the stronger jump at 6.3 must not steal the boundary guessed at 5.9.
    const video = shots([6, 6.3], [20, 60, 250]);
    const at = await locateCut(video, 5.9, 0.1, { lo: 0, hi: 6.15 });
    expect(Math.abs(at - 6)).toBeLessThanOrEqual(0.011);
  });

  test('stays inside the video', async () => {
    const video = shots([0.05], [20, 200]);
    const at = await locateCut(video, 0.3, 0.1, { lo: 0, hi: 3 });
    expect(at).toBeGreaterThanOrEqual(0);
    expect(Math.abs(at - 0.05)).toBeLessThanOrEqual(0.011);
  });
});

describe('openVideo', () => {
  /** A page whose `<video>` reads these facts from any file. */
  const page = (facts: { videoWidth: number; videoHeight: number; duration: number }, canvas = true) => {
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL() {} });
    vi.stubGlobal('document', {
      createElement: (tag: string) => tag === 'canvas'
        ? { getContext: () => (canvas ? {} : null) }
        : {
            ...facts,
            addEventListener(name: string, heard: () => void) { if (name === 'loadedmetadata') queueMicrotask(heard); },
          },
    });
  };
  afterEach(() => vi.unstubAllGlobals());
  const file = new File(['x'], 'clip.webm');
  const whole = { videoWidth: 640, videoHeight: 360, duration: 3 };

  test('a recording with no length and a picture `<video>` cannot see go to WebCodecs', async () => {
    page({ ...whole, duration: Infinity });
    expect(await openVideo(file)).toBe(second);
    page({ ...whole, videoWidth: 0, videoHeight: 0 });
    expect(await openVideo(file)).toBe(second);
  });

  test('a file `<video>` reads stays with it, and a missing canvas is final', async () => {
    page(whole);
    expect((await openVideo(file)).duration).toBe(3);
    page(whole, false);
    await expect(openVideo(file)).rejects.toThrow('Canvas is unavailable');
  });
});
