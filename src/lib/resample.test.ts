import { describe, expect, it } from 'vitest';
import { mp3Rate, Resampler } from './resample';

const sine = (hz: number, rate: number, n: number, from = 0) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * (from + i)) / rate));

describe('resample', () => {
  it('an MP3 is never written above 48 kHz, and a rate it takes is kept', () => {
    expect(mp3Rate(96_000)).toBe(48_000);
    expect(mp3Rate(88_200)).toBe(48_000);
    expect(mp3Rate(44_100)).toBe(44_100);
  });
  it('96 kHz in chunks becomes 48 kHz: half the samples, the same tone, no seam at the chunk edges', () => {
    const r = new Resampler(96_000, 48_000);
    const chunk = 999; // odd: an output sample falls between chunks
    const got: number[] = [];
    for (let k = 0; k < 10; k++) got.push(...r.push([sine(440, 96_000, chunk, k * chunk)])[0]);
    expect(Math.abs(got.length - 4995)).toBeLessThanOrEqual(1);
    const want = sine(440, 48_000, got.length);
    const err = Math.max(...got.map((v, i) => Math.abs(v - want[i])));
    expect(err).toBeLessThan(0.01);
  });
  it('an odd ratio (88.2 → 48 kHz) keeps the length to the sample', () => {
    const r = new Resampler(88_200, 48_000);
    let n = 0;
    for (let k = 0; k < 7; k++) n += r.push([sine(220, 88_200, 4409, k * 4409)])[0].length;
    expect(Math.abs(n - Math.round((7 * 4409 * 48_000) / 88_200))).toBeLessThanOrEqual(1);
  });
});
