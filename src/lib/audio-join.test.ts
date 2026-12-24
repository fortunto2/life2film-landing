import { afterEach, describe, expect, it, vi } from 'vitest';
import { crossfadeJoin, joinAudio } from './audio-join';

describe('crossfadeJoin', () => {
  it('butts the two together when there is no overlap', () => {
    const out = crossfadeJoin(new Float32Array([1, 1]), new Float32Array([2, 2, 2]), 0);
    expect(Array.from(out)).toEqual([1, 1, 2, 2, 2]);
  });
  it('shortens the result by the overlap and keeps both ends untouched', () => {
    const a = new Float32Array(100).fill(1);
    const b = new Float32Array(100).fill(1);
    const out = crossfadeJoin(a, b, 40);
    expect(out.length).toBe(160);
    expect(out[0]).toBe(1);
    expect(out[159]).toBe(1);
  });
  it('keeps equal power through the overlap: no dip for uncorrelated-level material', () => {
    const out = crossfadeJoin(new Float32Array(100).fill(1), new Float32Array(100).fill(1), 40);
    // cos + sin of the same signal peaks at √2 in the middle and never drops below 1.
    for (let i = 60; i < 100; i++) expect(out[i]).toBeGreaterThanOrEqual(0.999);
  });
  it('never overlaps more than the shorter piece', () => {
    expect(crossfadeJoin(new Float32Array(10), new Float32Array(5), 50).length).toBe(10);
  });
});

describe('a file that cannot be decoded', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('names itself to the person, and carries the name apart so that analytics can take it out', async () => {
    vi.stubGlobal('AudioContext', class {
      decodeAudioData() { return Promise.reject(new DOMException('Decoding failed', 'EncodingError')); }
      close() {}
    });
    const files = ['Anna birthday.mp3', 'b.mp3'].map((name) => new File(['not a song'], name, { type: 'audio/mpeg' }));
    const error = await joinAudio(files, { crossfade: 0, format: 'wav' }).catch((e: unknown) => e);
    expect(error).toMatchObject({ message: expect.stringContaining('Anna birthday.mp3'), fileNames: ['Anna birthday.mp3'] });
  });
});
