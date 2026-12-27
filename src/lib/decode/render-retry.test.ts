import { expect, test, vi } from 'vitest';
import { renderShots } from '../render-shots';
import { makeHolidayVideo } from '../holiday-video-maker';
import { decodeElsewhereHint } from '../failure-text';
import type { OpenedVideo } from '../canvas-out';

const events: string[] = [];
const first = new Error('Encoding error.');
let failAgain = false;

vi.mock('./frames-at', () => ({
  async *canvasesAt() {
    try { while (true) yield null; }
    finally {
      await Promise.resolve();
      events.push('returned');
      throw new Error('decoder cleanup');
    }
  },
}));

vi.mock('../canvas-out', () => ({
  FPS: 30,
  openVideo: async () => ({ width: 100, height: 100, duration: 3 }),
  canvasMp4: async (_w: number, _h: number, _audio: boolean, mode = 'no-preference') => {
    events.push(mode);
    let frames = 0;
    return {
      ctx: { fillRect() {} },
      vsource: {
        async add() {
          if (++frames === 48 && mode === 'no-preference') throw first;
          if (mode === 'prefer-software' && failAgain) throw new Error('second failure');
        },
        close() {},
      },
      async cancel() {
        await Promise.resolve();
        events.push('cancelled');
        throw new Error('output cleanup');
      },
      finish: async () => new Blob(),
    };
  },
}));

const clip = { duration: 3 } as OpenedVideo;
const shot = { trim_start: 0, trim_end: 1, output_start: 0, speed: 1, segment_id: 1, source_id: 1 };
const renderers = {
  shots: (onProgress: (f: number) => void) => renderShots([clip, clip],
    [shot, { ...shot, source_id: 2, trim_end: 2 }], { W: 100, H: 100, onProgress }),
  holiday: (progress: (f: number) => void) => makeHolidayVideo([new File([], 'clip.mp4')], null, {
    title: '', end: '', shape: 'auto', per: 3, songIsOurs: false,
    onStage: (_, f) => progress(f),
  }),
};

for (const [name, render] of Object.entries(renderers)) {
  test(name + ' awaits cleanup and keeps the first error', async () => {
    events.length = 0;
    failAgain = true;
    await expect(render(() => {})).rejects.toBe(first);
    const cleanup = name === 'shots' ? ['returned', 'returned', 'cancelled'] : ['returned', 'cancelled'];
    expect(events.slice(1, events.indexOf('prefer-software')).sort()).toEqual(cleanup.sort());
    expect(events.at(-1)).toBe('cancelled');
  });

  test(name + ' advances past the first attempt without going backwards', async () => {
    failAgain = false;
    const seen: number[] = [];
    await render(f => seen.push(f));
    expect(seen[0]).toBe(0);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBeGreaterThan(0.5);
  });
}

test.each([true, false])('iPhone app hints with standalone=%s', standalone => {
  vi.stubGlobal('navigator', { standalone });
  try {
    for (const suffix of ['', 'GSA/1 Safari/605', 'Instagram 1 Safari/605', 'Safari/604.1 [LinkedInApp]/9', 'Safari/604.1 Line/14.0.0', 'Safari/605 [FBAN/FBIOS;FBAV/1]']) {
      expect(decodeElsewhereHint('iPhone ' + suffix).includes('in Safari itself')).toBe(!standalone);
    }
  } finally { vi.unstubAllGlobals(); }
});

test('cleanup that never answers does not hold the error', async () => {
  vi.useFakeTimers();
  try {
    const { dropRender } = await import('./drop-render');
    const never = () => new Promise<never>(() => {});
    let done = false;
    void dropRender({ cancel: never }, [{ return: never }, null]).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(2100);
    expect(done).toBe(true);
  } finally { vi.useRealTimers(); }
});

test('the second run fills the rest of the bar and never stands still', async () => {
  const { progressOverRuns } = await import('../failure-text');
  for (const reached of [0.1, 0.5, 0.95, 1]) {
    const seen: number[] = [];
    const progress = progressOverRuns((f) => seen.push(f));
    progress('no-preference', reached);
    for (let k = 0; k <= 20; k++) progress('prefer-software', k / 20);
    const second = seen.slice(1);
    expect(second[0]).toBeCloseTo(Math.min(reached, 0.9));
    expect(second.at(-1)).toBeCloseTo(1);
    expect(second.every((f, i) => i === 0 || f > second[i - 1])).toBe(true);
  }
});

test('a sound encoder that failed is not answered with a second render', async () => {
  const { addStereo } = await import('../audio-io');
  const { withSoftwareRetry, explainFailure } = await import('../failure-text');
  vi.stubGlobal('AudioBuffer', class { getChannelData() { return new Float32Array(48_000); } });
  try {
    const source = { add: async () => { throw new Error('Encoding error.'); } } as never;
    let runs = 0;
    const error = await withSoftwareRetry(() => { runs++; return addStereo(source, new Float32Array(9), new Float32Array(9)); }).catch((e: unknown) => e);
    expect(explainFailure(error)).toMatch(/sound encoder/);
    // the picture failed first, the sound in the second run: the person hears about the sound
    const second = await withSoftwareRetry((a) => a === 'no-preference'
      ? Promise.reject(new Error('Encoding error. (Failed to initialize video encode accelerator.)'))
      : addStereo(source, new Float32Array(9), new Float32Array(9))).catch((e: unknown) => e);
    expect(explainFailure(second)).toMatch(/sound encoder/);
    expect(runs).toBe(1);
  } finally { vi.unstubAllGlobals(); }
});
