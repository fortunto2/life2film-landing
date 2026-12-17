import { describe, expect, it } from 'vitest';
import { FLAKES, flakesAt, isPhotoFile, photoFrame, RADIUS, snowLevel } from './snow';

const o = { density: 'medium', size: 'medium' } as const;

describe('snowLevel', () => {
  it('snows the whole video at full level', () => {
    expect(snowLevel(0, 10, 'all')).toBe(1);
    expect(snowLevel(9.9, 10, 'all')).toBe(1);
  });
  it('stops after the first 3 s, ramping out over 0.7 s', () => {
    expect(snowLevel(1, 10, 'first3')).toBe(1);
    expect(snowLevel(2.65, 10, 'first3')).toBeCloseTo(0.5, 5);
    expect(snowLevel(3.5, 10, 'first3')).toBe(0);
  });
  it('starts at 2 s, ramping in', () => {
    expect(snowLevel(1.9, 10, 'after2')).toBe(0);
    expect(snowLevel(2.35, 10, 'after2')).toBeCloseTo(0.5, 5);
    expect(snowLevel(5, 10, 'after2')).toBe(1);
  });
  it('a clip shorter than the window keeps full snow to its end', () => {
    expect(snowLevel(3.9, 4, 'first5')).toBe(1);
  });
});

describe('flakesAt', () => {
  it('scales the count with the frame area and the density', () => {
    expect(flakesAt(0, 1080, 1920, o)).toHaveLength(FLAKES.medium);
    expect(flakesAt(0, 540, 960, o)).toHaveLength(FLAKES.medium / 4);
    expect(flakesAt(0, 1080, 1920, { ...o, density: 'heavy' })).toHaveLength(FLAKES.heavy);
  });
  it('is the same snow on every call (preview and render agree)', () => {
    expect(flakesAt(1.234, 1280, 720, o)).toEqual(flakesAt(1.234, 1280, 720, o));
  });
  it('keeps every flake on the frame (wrapping), never larger than the size asked', () => {
    for (const t of [0, 0.5, 3, 17.3]) {
      for (const f of flakesAt(t, 1920, 1080, o)) {
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.x).toBeLessThan(1920);
        expect(f.y).toBeGreaterThanOrEqual(-2 * f.r);
        expect(f.y).toBeLessThanOrEqual(1080 + 2 * f.r);
        expect(f.r).toBeLessThanOrEqual(1080 * RADIUS.medium + 1e-9);
      }
    }
  });
  it('falls: near (large) flakes move down faster than far ones', () => {
    const a = flakesAt(0, 1080, 1920, o), b = flakesAt(0.1, 1080, 1920, o);
    const moved = a.map((f, i) => ({ r: f.r, dy: b[i].y - f.y })).filter((m) => m.dy > 0);
    expect(moved.length).toBeGreaterThan(a.length * 0.9);
    const max = 1080 * RADIUS.medium;
    const big = moved.filter((m) => m.r > 0.8 * max), small = moved.filter((m) => m.r < 0.45 * max);
    expect(big.length * small.length).toBeGreaterThan(0);
    const mean = (xs: { dy: number }[]) => xs.reduce((s, m) => s + m.dy, 0) / xs.length;
    expect(mean(big)).toBeGreaterThan(mean(small));
  });
  it('a half level shows about half the flakes, some still fading in', () => {
    const half = flakesAt(0, 1080, 1920, o, 0.5);
    expect(half.length).toBeGreaterThan(FLAKES.medium * 0.5);
    expect(half.length).toBeLessThan(FLAKES.medium * 0.65);
    expect(flakesAt(0, 1080, 1920, o, 0)).toHaveLength(0);
  });
});

describe('photo', () => {
  it('keeps the photo shape, long edge 1920 at most, even sides', () => {
    expect(photoFrame(4032, 3024)).toEqual([1920, 1440]);
    expect(photoFrame(801, 601)).toEqual([802, 602]);
  });
  it('tells a photo from a video', () => {
    expect(isPhotoFile({ type: '', name: 'IMG_2.HEIC' })).toBe(true);
    expect(isPhotoFile({ type: 'video/mp4', name: 'a.mp4' })).toBe(false);
  });
});
