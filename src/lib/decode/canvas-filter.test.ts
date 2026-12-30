import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blurPixels, cssFilter, filterPixels, type Step } from './canvas-filter';
import { PRESETS, stepsOf } from '../video-filter';

/** What Chrome 159 draws for a pixel through ctx.filter (30 Dec 2026). */
const CHROME: [string, string, number[], number[]][] = [
  ['bw 200, 40, 90', 'bw', [200, 40, 90], [69, 69, 69, 255]],
  ['bw 30, 160, 220', 'bw', [30, 160, 220], [137, 137, 137, 255]],
  ['bw 250, 240, 20', 'bw', [250, 240, 20], [237, 237, 237, 255]],
  ['vivid 200, 40, 90', 'vivid', [200, 40, 90], [251, 18, 92, 255]],
  ['vivid 30, 160, 220', 'vivid', [30, 160, 220], [6, 177, 251, 255]],
  ['vivid 250, 240, 20', 'vivid', [250, 240, 20], [255, 255, 7, 255]],
  ['warm 200, 40, 90', 'warm', [200, 40, 90], [194, 52, 90, 255]],
  ['warm 30, 160, 220', 'warm', [30, 160, 220], [55, 163, 207, 255]],
  ['warm 250, 240, 20', 'warm', [250, 240, 20], [255, 249, 47, 255]],
  ['cool 200, 40, 90', 'cool', [200, 40, 90], [206, 38, 61, 255]],
  ['cool 30, 160, 220', 'cool', [30, 160, 220], [44, 152, 247, 255]],
  ['cool 250, 240, 20', 'cool', [250, 240, 20], [208, 255, 8, 255]],
  ['vintage 200, 40, 90', 'vintage', [200, 40, 90], [157, 74, 93, 255]],
  ['vintage 30, 160, 220', 'vintage', [30, 160, 220], [98, 158, 179, 255]],
  ['vintage 250, 240, 20', 'vintage', [250, 240, 20], [250, 240, 116, 255]],
  ['brighten 200, 40, 90', 'brighten', [200, 40, 90], [255, 46, 116, 255]],
  ['brighten 30, 160, 220', 'brighten', [30, 160, 220], [27, 214, 255, 255]],
  ['brighten 250, 240, 20', 'brighten', [250, 240, 20], [255, 255, 9, 255]],
];

const pixel = (rgb: number[], steps: readonly Step[]) => {
  const data = new Uint8ClampedArray([...rgb, 255]);
  filterPixels(data, steps);
  return [...data];
};

describe('filterPixels', () => {
  it.each(CHROME)('%s is within 3 of ctx.filter', (_name, look, from, want) => {
    const got = pixel(from, stepsOf(PRESETS[look]));
    got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(3));
  });
  it('black and white leaves no colour, neutral leaves the pixel', () => {
    const [r, g, b] = pixel([200, 40, 90], stepsOf(PRESETS.bw));
    expect([g, b]).toEqual([r, r]);
    expect(pixel([200, 40, 90], stepsOf(PRESETS.none))).toEqual([200, 40, 90, 255]);
  });
});

describe('blurPixels', () => {
  it('spreads a point, keeps the light, and leaves a flat picture flat to its edge', () => {
    const n = 41, dot = new Uint8ClampedArray(n * n * 4).fill(0);
    for (let y = 15; y < 26; y++) for (let x = 15; x < 26; x++) dot[(y * n + x) * 4] = 255;
    const sum = () => dot.reduce((s, v, i) => (i % 4 ? s : s + v), 0);
    const before = sum();
    blurPixels(dot, n, n, 2);
    expect(dot[(20 * n + 13) * 4]).toBeGreaterThan(5);
    expect(dot[(20 * n + 15) * 4]).toBeLessThan(200);
    expect(Math.abs(sum() / before - 1)).toBeLessThan(0.02);
    const flat = new Uint8ClampedArray(9 * 9 * 4).fill(120);
    blurPixels(flat, 9, 9, 2);
    expect(flat.every((v) => v === 120)).toBe(true);
  });
});

describe('drawFiltered', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  /** Canvases whose pixels are one colour, with or without a `filter` that works. */
  const browser = (hasFilter: boolean) => {
    const put: number[][] = [], filters: string[] = [];
    class Canvas {
      constructor(public width: number, public height: number) {}
      getContext() {
        return {
          canvas: this, ...(hasFilter && { filter: 'none' }), fillRect() {}, clearRect() {},
          drawImage() { filters.push((this as { filter?: string }).filter ?? '-'); },
          getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).map((_, i) => (w === 1 ? (i === 3 ? 255 : 0) : [200, 40, 90, 255][i % 4])) }),
          putImageData: (p: { data: Uint8ClampedArray }) => put.push([...p.data.subarray(0, 4)]),
        };
      }
    }
    vi.stubGlobal('OffscreenCanvas', Canvas);
    return { put, filters, ctx: new Canvas(8, 8).getContext() as never };
  };
  it('without ctx.filter (Safari) changes the pixels itself', async () => {
    const { put, ctx } = browser(false);
    const { drawFiltered } = await import('./canvas-filter');
    drawFiltered(ctx, {} as never, 0, 0, 8, 8, stepsOf(PRESETS.bw));
    expect(put).toHaveLength(1);
    expect(new Set(put[0].slice(0, 3)).size).toBe(1);
  });
  it('with it draws once through it', async () => {
    const { put, filters, ctx } = browser(true);
    const { drawFiltered } = await import('./canvas-filter');
    drawFiltered(ctx, {} as never, 0, 0, 8, 8, [['blur', 4], ['brightness', 0.6]]);
    expect(put).toEqual([]);
    expect(filters).toEqual(['blur(4px) brightness(0.6)']);
  });
  it('is the only way to a filter: nothing else in src sets ctx.filter', () => {
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(ts|astro)$/.test(f) && !/canvas-filter|\.test\./.test(f));
    const offenders = files.filter((f) => /(?<!style)\.filter\s*=[^=]/.test(readFileSync(join('src', f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
