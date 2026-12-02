import { describe, expect, it } from 'vitest';
import { reversePieces } from './reverse';

describe('reversePieces', () => {
  it('reversed pieces, joined, are the descending frame list of the whole clip', () => {
    const duration = 7.3;
    const fps = 30;
    const count = Math.floor(duration * fps);
    const want = Array.from({ length: count }, (_, i) => Math.max(0, duration - (i + 0.5) / fps));
    const got = reversePieces(duration, fps, 12).flatMap((p) => [...p].reverse());
    expect(got).toEqual(want);
  });
  it('every piece is read forwards, so the decoder reads each packet once', () => {
    for (const p of reversePieces(5, 24, 12)) {
      for (let k = 1; k < p.length; k++) expect(p[k]).toBeGreaterThan(p[k - 1]!);
    }
  });
  it('pieces run from the end of the clip to its start, none longer than asked', () => {
    const pieces = reversePieces(3, 30, 12);
    expect(pieces.every((p) => p.length <= 12)).toBe(true);
    expect(pieces[0]![pieces[0]!.length - 1]).toBeCloseTo(3 - 0.5 / 30, 6);
    expect(pieces.at(-1)![0]).toBeCloseTo(0.5 / 30, 6);
  });
  it('a clip shorter than a frame still gives one frame', () => {
    expect(reversePieces(0.01, 30).flat().length).toBe(1);
  });
});
