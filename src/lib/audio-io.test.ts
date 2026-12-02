import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { placeBuffer, isVideoFile, decodedUntilFailure, firstThatWorks } from './audio-io';

describe('placeBuffer', () => {
  it('a buffer that starts before the render start is cut at its head', () => {
    expect(placeBuffer(9.9, 10)).toEqual({ when: 0, offset: expect.closeTo(0.1) as unknown as number });
  });
  it('a later buffer goes at its own time, relative to the start', () => {
    expect(placeBuffer(10.5, 10)).toEqual({ when: 0.5, offset: 0 });
    expect(placeBuffer(0, 0)).toEqual({ when: 0, offset: 0 });
  });
});

describe('isVideoFile', () => {
  it('sends an iPhone .mov through the demuxer, whatever type the picker gives it', () => {
    expect(isVideoFile({ type: 'video/quicktime', name: 'IMG_0001.MOV' })).toBe(true);
    expect(isVideoFile({ type: '', name: 'IMG_0001.MOV' })).toBe(true);
    expect(isVideoFile({ type: 'video/mp4', name: 'clip' })).toBe(true);
  });
  it('leaves audio files to decodeAudioData first', () => {
    expect(isVideoFile({ type: 'audio/mpeg', name: 'song.mp3' })).toBe(false);
    expect(isVideoFile({ type: 'audio/x-m4a', name: 'voice.m4a' })).toBe(false);
    expect(isVideoFile({ type: 'audio/wav', name: 'loop.wav' })).toBe(false);
  });
});

describe('decodedUntilFailure', () => {
  async function* failsAfter(n: number) {
    for (let i = 0; i < n; i++) yield i;
    throw new DOMException('Decoder failure', 'EncodingError');
  }
  const all = async (it: AsyncIterable<number>) => { const r: number[] = []; for await (const x of it) r.push(x); return r; };

  it('keeps what decoded before the decoder threw, and does not throw', async () => {
    expect(await all(decodedUntilFailure(failsAfter(3)))).toEqual([0, 1, 2]);
  });
  it('a decoder that fails at the first packet gives nothing, not an error', async () => {
    expect(await all(decodedUntilFailure(failsAfter(0)))).toEqual([]);
  });
  it('a file the browser lost still fails: that is not a decoder fault', async () => {
    async function* lost() { yield 1; throw new TypeError('network error'); }
    await expect(all(decodedUntilFailure(lost()))).rejects.toThrow('network error');
  });
  it('passes a healthy track through untouched', async () => {
    async function* ok() { yield 1; yield 2; }
    expect(await all(decodedUntilFailure(ok()))).toEqual([1, 2]);
  });
});

describe('firstThatWorks', () => {
  const fail = (m: string) => async (): Promise<string> => { throw new Error(m); };
  it('stops at the first door that opens and never tries the rest', async () => {
    let tried = 0;
    const r = await firstThatWorks([fail('a'), async () => 'ok', async () => { tried++; return 'late'; }]);
    expect(r).toBe('ok');
    expect(tried).toBe(0);
  });
  it('when every door fails, throws the first error, not the last', async () => {
    await expect(firstThatWorks([fail('first'), fail('second')])).rejects.toThrow('first');
  });
});

describe('every tool reads sound through decodeAnyAudio', () => {
  // 7 people, 26 Nov - 1 Dec 2026: «this browser cannot decode it» from tools that handed the file
  // straight to decodeAudioData, which refuses video containers on Safari and some mp4s.
  it('no module in src/lib but audio-io calls decodeAudioData itself', () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'audio-io.ts' && f !== 'tools.ts')
      .filter((f) => /\.decodeAudioData\(/.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
