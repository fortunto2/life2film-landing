import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputAudioTrack } from 'mediabunny';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RATE, placeBuffer, isVideoFile, decodeAnyAudio, decodedUntilFailure, firstThatWorks, trackStereo } from './audio-io';
import { redrawVideo } from './redraw';
import { WINDOW, heard, removeSilence, renderRanges } from './silence';
import { replaceBackground } from './video-background';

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

/* trackStereo and its callers on a fake decoder and a fake Web Audio: node has neither. */
const LEVEL = 0.5;

class FakeBuffer {
  readonly data: Float32Array[];
  readonly length: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  constructor(o: { length: number; numberOfChannels: number; sampleRate: number }) {
    this.length = o.length;
    this.numberOfChannels = o.numberOfChannels;
    this.sampleRate = o.sampleRate;
    this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
}

/** Adds every started source at its time, as the real one does at one rate. */
class FakeOffline {
  destination = {};
  declare createGain: () => unknown;
  private readonly out: FakeBuffer;
  constructor(channels: number, length: number, sampleRate: number) {
    this.out = new FakeBuffer({ length, numberOfChannels: channels, sampleRate });
  }
  createBufferSource() {
    const node = {
      buffer: null as FakeBuffer | null,
      connect() {},
      start: (when: number, offset = 0) => {
        const from = Math.round(offset * RATE), to = Math.round(when * RATE);
        for (let c = 0; c < 2; c++) {
          const src = node.buffer!.getChannelData(Math.min(c, node.buffer!.numberOfChannels - 1));
          const dst = this.out.getChannelData(c);
          for (let i = from; i < src.length && to + i - from < dst.length; i++) dst[to + i - from] += src[i];
        }
      },
    };
    return node;
  }
  async startRendering() { return this.out; }
}

/** A buffer of constant sound: [timestamp, seconds]. */
type Piece = [number, number];
const fake = { pieces: [] as Piece[], fails: false, duration: 10, copy: null as ArrayBuffer | null };

const pieceBuffer = (seconds: number) => {
  const b = new FakeBuffer({ length: Math.round(seconds * RATE), numberOfChannels: 2, sampleRate: RATE });
  b.data.forEach((d) => d.fill(LEVEL));
  return b;
};

const track = { canDecode: async () => true } as unknown as InputAudioTrack;

vi.mock('./encode', async (original) => ({
  ...(await original<typeof import('./encode')>()),
  loadMediabunny: async () => ({
    ALL_FORMATS: [],
    BlobSource: class {},
    Input: class {
      getPrimaryAudioTrack = async () => track;
      getPrimaryVideoTrack = async () => null;
      computeDuration = async () => fake.duration;
    },
    Output: class {},
    Mp4OutputFormat: class {},
    BufferTarget: class { buffer = fake.copy; },
    Conversion: { init: async () => ({ isValid: fake.copy !== null, execute: async () => {} }) },
    AudioBufferSink: class {
      async *buffers() {
        for (const [timestamp, seconds] of fake.pieces) yield { buffer: pieceBuffer(seconds), timestamp, duration: seconds };
        if (fake.fails) throw new DOMException('Decoder failure', 'EncodingError');
      }
    },
  }),
}));

/** Sound level at a second of the result. */
const at = (x: Float32Array, second: number) => x[Math.round(second * RATE)];

beforeEach(() => {
  Object.assign(fake, { pieces: [], fails: false, duration: 10, copy: null });
  vi.stubGlobal('AudioBuffer', FakeBuffer);
  vi.stubGlobal('OfflineAudioContext', FakeOffline);
});
afterEach(() => vi.unstubAllGlobals());

const halfRead = () => Object.assign(fake, { pieces: [[0, 1], [1, 1]], fails: true });

describe('a decoder that stops at 2 s of 10 s', () => {
  it('is reported with the second it stopped at and its error', async () => {
    halfRead();
    const pcm = await trackStereo(track, 10);
    expect(pcm?.stopped?.at).toBeCloseTo(2);
    expect(pcm?.stopped?.error).toMatchObject({ name: 'EncodingError' });
    expect(pcm?.[0].length).toBe(10 * RATE);
  });

  it('a healthy track shorter than the picture is not a stop', async () => {
    fake.pieces = [[0, 1], [1, 1]];
    const pcm = await trackStereo(track, 10);
    expect(pcm).not.toBeNull();
    expect(pcm?.stopped).toBeUndefined();
  });

  const video = new File(['x'], 'clip.mov', { type: 'video/quicktime' });
  const context = (decodeAudioData: (b: ArrayBuffer) => Promise<unknown>) => ({ decodeAudioData }) as unknown as BaseAudioContext;

  it('sends the file to the next door, which reads all of it', async () => {
    halfRead();
    fake.copy = new ArrayBuffer(8);
    const whole = pieceBuffer(10);
    const seen: ArrayBuffer[] = [];
    const got = await decodeAnyAudio(video, context(async (b) => { seen.push(b); return whole; }));
    expect(got === (whole as unknown)).toBe(true); // toBe would print every sample when it fails
    expect(seen).toEqual([fake.copy]);
  });

  it('keeps the part it read when no door opens', async () => {
    halfRead();
    const got = await decodeAnyAudio(video, context(async () => { throw new Error('Decoding failed'); }));
    expect(got.duration).toBeCloseTo(10);
    expect(at(got.getChannelData(0), 1.5)).toBe(LEVEL);
    expect(at(got.getChannelData(0), 5)).toBe(0);
  });

  it('is refused by Remove Silence with the decoder error, not cut as a pause', async () => {
    halfRead();
    await expect(removeSilence(video, -40, 0.5)).rejects.toMatchObject({ name: 'EncodingError' });
  });

  it('a last moment left unread is kept, and a track read whole is left as measured', () => {
    const rms = () => new Float32Array(100);
    const kept = heard(rms(), 100 * WINDOW, { at: 1.5, error: new Error('x') });
    expect(kept[74]).toBe(0);
    expect(kept.slice(75).every((v) => v > 1)).toBe(true);
    expect(heard(rms(), 100 * WINDOW, undefined).every((v) => v === 0)).toBe(true);
  });
});

describe('sound goes at its own second of the track', () => {
  const left = async (pieces: Piece[], from = 0) => {
    fake.pieces = pieces;
    return (await trackStereo(track, 4, undefined, from))![0];
  };

  it('sound that starts late, and sound after a hole, are not pulled forward', async () => {
    const x = await left([[0.5, 0.5], [2, 0.5]]);
    expect([0.25, 0.75, 1.5, 2.25, 2.75].map((s) => at(x, s))).toEqual([0, LEVEL, 0, LEVEL, 0]);
  });

  it('where two buffers overlap, the sound is not doubled', async () => {
    const x = await left([[0, 1], [0.5, 1], [0.6, 0.2]]);
    expect([0.25, 0.75, 1.25, 1.75].map((s) => at(x, s))).toEqual([LEVEL, LEVEL, LEVEL, 0]);
  });

  it('timestamps rounded to the millisecond leave no hole and no overlap', async () => {
    const x = await left([[0, 0.5], [0.503, 0.5], [0.999, 0.5]]);
    expect(x.subarray(0, 1.5 * RATE).every((v) => v === LEVEL)).toBe(true);
  });

  it('a render from a later second takes the sound of that second', async () => {
    const x = await left([[0.5, 1], [2, 0.5]], 1);
    expect([0.25, 0.75, 1.25, 1.75].map((s) => at(x, s))).toEqual([LEVEL, 0, LEVEL, 0]);
  });
});

/** What the encoder was given, in order: the second a picture is for, or how much sound came. */
const given: Array<{ picture: number } | { sound: number } | 'closed'> = [];
const canvas = { drawImage() {}, fillRect() {}, putImageData() {}, createImageData: () => ({ data: [] }) };

vi.mock('./canvas-out', async (original) => {
  const real = await original<typeof import('./canvas-out')>();
  return {
    ...real,
    openVideo: async (...args: Parameters<typeof real.openVideo>) =>
      args[0].name === 'clip.mov' ? real.openVideo(...args) : { audio: track, duration: fake.duration, width: 64, height: 36 },
    canvasMp4: async (_w: number, _h: number, withAudio: boolean) => ({
      ctx: canvas,
      vsource: { add: async (picture: number) => { given.push({ picture }); }, close() {} },
      asource: withAudio ? { add: async (b: FakeBuffer) => { given.push({ sound: b.duration }); }, close: () => given.push('closed') } : null,
      finish: async () => new Blob(['x']),
    }),
  };
});
vi.mock('./decode/frames-at', () => ({ canvasesAt: async function* (_clip: unknown, times: number[]) { for (const _ of times) yield null; } }));
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  ImageSegmenter: { createFromOptions: async () => ({}) },
}));

describe('the renderers hand sound over beside the picture', () => {
  const film = new File(['x'], 'film.mp4');
  const renderers = {
    'redraw (fade, border, progress bar)': () => redrawVideo(film, {}),
    'ranges (remove silence, cut a part)': () => renderRanges(film, [[0, 1.5], [2, 3.5]]),
    'background': () => replaceBackground(film, { kind: 'color', color: '#fff' }),
  };
  beforeEach(() => {
    given.length = 0;
    Object.assign(fake, { duration: 3.5, pieces: [[0, 3.5]] });
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return canvas; } });
    FakeOffline.prototype.createGain = () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} });
  });

  it.each(Object.entries(renderers))('%s', async (_name, render) => {
    await render();
    let sound = 0, last = 0;
    for (const g of given) {
      if (g === 'closed') continue;
      if ('sound' in g) { sound += g.sound; continue; }
      last = g.picture;
      // The writer can let go of a picture only once the sound has reached it; a second ahead is enough.
      expect(sound).toBeGreaterThan(g.picture);
      expect(sound).toBeLessThanOrEqual(g.picture + 1.001);
    }
    expect(sound).toBeCloseTo(last + 1 / 30, 1);
    expect(given.filter((g) => g === 'closed')).toHaveLength(1);
  });

  it.each(Object.entries(renderers))('%s: says where the sound ends when the decoder gave up, and only then', async (name, render) => {
    expect((await render()).soundEndsAt).toBeUndefined();
    Object.assign(fake, { pieces: [[0, 1], [1, 1]], fails: true });
    // 2 s of the source; the cut took out 1.5 to 2, so its result is silent from 1.5
    expect((await render()).soundEndsAt).toBeCloseTo(name.startsWith('ranges') ? 1.5 : 2);
    fake.fails = false; // the same short track, ended by itself: not a fault
    expect((await render()).soundEndsAt).toBeUndefined();
    Object.assign(fake, { pieces: [[0, 3]], fails: true }); // a clipped last moment
    expect((await render()).soundEndsAt).toBeUndefined();
  });

  it('a clip whose sound cannot be read gets no sound track', async () => {
    Object.assign(fake, { pieces: [], fails: true });
    await redrawVideo(film, {});
    expect(given.every((g) => g !== 'closed' && 'picture' in g)).toBe(true);
    expect(given).toHaveLength(105);
  });
});
