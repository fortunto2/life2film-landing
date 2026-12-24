import { describe, expect, it } from 'vitest';
import { ratioOf, shiftPitch, wsola } from './pitch';

const SR = 44_100;
const sine = (f: number, s: number) => Float32Array.from({ length: Math.round(SR * s) }, (_, i) => Math.sin((2 * Math.PI * f * i) / SR));

/** Dominant frequency by zero crossings of a clean sine, averaged over the middle. */
function freq(x: Float32Array): number {
  const a = Math.floor(x.length * 0.2), b = Math.floor(x.length * 0.8);
  let n = 0;
  for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) n++;
  return (n * SR) / (b - a);
}

describe('pitch', () => {
  it('ratioOf: an octave doubles, a semitone is 2^(1/12)', () => {
    expect(ratioOf(12)).toBe(2);
    expect(ratioOf(-12)).toBe(0.5);
    expect(ratioOf(1)).toBeCloseTo(1.0595, 4);
  });
  it('wsola stretches length but keeps the pitch', () => {
    const [y] = wsola([sine(440, 1)], 1.5);
    expect(y.length).toBe(Math.round(SR * 1.5));
    expect(freq(y)).toBeGreaterThan(430);
    expect(freq(y)).toBeLessThan(450);
  });
  it('shiftPitch moves 440 Hz by the asked semitones and keeps the length', () => {
    const x = sine(440, 1);
    for (const [st, want] of [[12, 880], [-12, 220], [2, 493.9], [-3, 370]] as const) {
      const [y] = shiftPitch([x], st);
      expect(y.length).toBe(x.length);
      expect(Math.abs(freq(y) - want) / want).toBeLessThan(0.02);
    }
  });
  it('does not blow up the level', () => {
    const [y] = shiftPitch([sine(300, 1)], 5);
    expect(Math.max(...y.subarray(4000, 40000).map(Math.abs))).toBeLessThan(1.05);
  });
});

describe('a stereo song keeps its middle', () => {
  /** Deterministic noise in [-1, 1]. */
  const noise = (seed: number, n: number) => Float32Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 31) - 1);
  /** How many samples `b` lags behind `a` around `at`: the shift where they match best. */
  function lag(a: Float32Array, b: Float32Array, at: number): number {
    let best = 0, top = -Infinity;
    for (let d = -200; d <= 200; d++) {
      let s = 0;
      for (let i = 0; i < 2000; i++) s += a[at + i] * b[at + i + d];
      if (s > top) { top = s; best = d; }
    }
    return best;
  }
  const mix = (...parts: Array<[Float32Array, number]>) => Float32Array.from(parts[0][0], (_, i) => parts.reduce((s, [x, g]) => s + x[i] * g, 0));

  it('a voice shared by both sides stays in step, whatever else each side plays', () => {
    const n = SR * 2;
    const voice = noise(1, n);
    const left = mix([voice, 0.5], [sine(110, 2), 0.8]);
    const right = mix([voice, 0.5], [sine(173, 2), 0.8]);
    const [l, r] = wsola([left, right], 1.3);
    for (let at = 10_000; at < l.length - 10_000; at += 7000) expect(lag(l, r, at)).toBe(0);
  });

  /** The quietest 10 ms of a steady tone: grains that do not continue each other cancel in the overlap
   * (197 Hz up two semitones: a grain left where it falls is half a wave off). */
  function dip(x: Float32Array): number {
    let low = Infinity;
    for (let at = 4000; at < x.length - 4000; at += 441) low = Math.min(low, Math.max(...x.subarray(at, at + 441)));
    return low;
  }

  it('a song on one side only is matched on that side', () => {
    const [l, r] = shiftPitch([new Float32Array(SR), sine(197, 1)], 2);
    expect(Math.max(...l)).toBe(0);
    expect(dip(r)).toBeGreaterThan(0.95);
  });

  it('sides in opposite phase are matched each on its own, not on a sum that cancels out', () => {
    const x = sine(197, 1);
    const [l, r] = shiftPitch([x, x.map((v) => -v)], 2);
    expect(dip(l)).toBeGreaterThan(0.95);
    expect(Math.max(...l.map((v, i) => Math.abs(v + r[i])))).toBe(0);
  });
});
