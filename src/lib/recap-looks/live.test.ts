/** The pictures of the looks on the page: which files are opened, and when. */
import { afterEach, expect, it, vi } from 'vitest';
import { liveLooks } from './live';

const opened: string[] = [];
vi.mock('../photo', () => ({ openPhoto: async (f: File) => { opened.push(f.name); return { width: 30, height: 40, close() {} }; } }));

afterEach(() => { vi.unstubAllGlobals(); opened.length = 0; });

it('every photo of the month film is opened once, also those only a card of another look will show', async () => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 1 }) : k === 'canvas' ? canvas : () => ({ addColorStop() {} })), set: () => true });
  const canvas = { width: 1, height: 1, dataset: {}, getContext: () => ctx } as unknown as HTMLCanvasElement;
  vi.stubGlobal('document', { createElement: () => ({ ...canvas }), fonts: { ready: Promise.resolve() } });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} });
  // Five photos a month: more than the chosen look has room for.
  const shots = Array.from({ length: 60 }, (_, i) => ({ file: new File(['x'], `${i}.jpg`, { type: 'image/jpeg' }), at: new Date(2026, Math.floor(i / 5), 1 + (i % 5) * 5) }));
  liveLooks(new Map([['months', { ...canvas, dataset: { look: 'months' } } as unknown as HTMLCanvasElement]]), canvas, 'en', 'sheet').set({
    shots, shape: '9:16', chosen: 'day', names: true, most: 40, lines: () => ({ line: '', end: '' }), year: { first: 2026, last: 2026 } as never,
  });
  await new Promise((r) => setTimeout(r, 30));
  expect(new Set(opened).size).toBe(opened.length);
  expect(opened.length).toBeGreaterThan(12);
});
