import { describe, expect, test } from 'vitest';
import { coverFrame, frameScale, scaled } from './frame-size';

describe('the output frame never enlarges the sharpest source', () => {
  test('640x360 into a 1280x720 frame gives 720 long edge, not 1280', () => {
    expect(coverFrame(1280, 720, [{ width: 640, height: 360 }])).toEqual([720, 406]);
  });
  test('a 1080p source keeps the 720p frame', () => {
    expect(coverFrame(1280, 720, [{ width: 1920, height: 1080 }])).toEqual([1280, 720]);
  });
  test('the sharpest clip decides when clips differ', () => {
    expect(coverFrame(1280, 720, [{ width: 640, height: 360 }, { width: 1280, height: 720 }])).toEqual([1280, 720]);
  });
  test('a 2x upscale halves a 1080p frame down to the floor', () => {
    expect(frameScale(1920, 1080, 3)).toBeCloseTo(720 / 1920);
    expect(frameScale(1920, 1080, 1.5)).toBeCloseTo(1 / 1.5);
    expect(frameScale(1920, 1080, 0.5)).toBe(1);
  });
  test('sizes are even', () => {
    for (const n of scaled(1919, 1081, 0.37)) expect(n % 2).toBe(0);
  });
});

describe('the composing tools use it', async () => {
  const { shapeFor } = await import('./blur-fill');
  const { shrinkToSources, cells } = await import('./split-screen');
  test('blur fill: 640x360 into 9:16 is not 1080x1920', () => {
    const [w, h] = shapeFor('9:16', 640, 360);
    expect(w).toBeLessThan(1080);
    expect(w / h).toBeCloseTo(9 / 16, 1);
    expect(shapeFor('9:16', 1920, 1080)).toEqual([1080, 1920]);
  });
  test('split screen: two 640x360 clips do not make 1920x1080', () => {
    const side = () => { const c = cells('side'); return { width: c.width, height: c.height, cells: [c.a, c.b] }; };
    const f = shrinkToSources(side(), [{ width: 640, height: 360 }, { width: 640, height: 360 }]);
    expect(f.width).toBeLessThan(1920);
    expect(f.cells[1].x + f.cells[1].w).toBeCloseTo(f.width, 0);
    expect(shrinkToSources(side(), [{ width: 3840, height: 2160 }, { width: 640, height: 360 }]).width).toBe(1920);
  });
});
