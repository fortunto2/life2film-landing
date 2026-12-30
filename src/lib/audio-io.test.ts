import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputAudioTrack } from 'mediabunny';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shotStereo } from './sound/shot';
import { RATE, placeBuffer, isVideoFile, decodeAnyAudio, decodedUntilFailure, firstThatWorks, hasPackets, requireSound, streamStereo, trackStereo, type Sound } from './audio-io';
import { splitScreen } from './split-screen';
import { laySong } from './holiday-video-maker';
import { insideBorder, redrawVideo } from './redraw';
import { WINDOW, heard, removeSilence, renderRanges } from './silence';
import { replaceBackground } from './video-background';

describe('insideBorder', () => {
  it('keeps the proportions, an even border and the middle of the picture', () => {
    for (const [w, h] of [[1080, 1920], [1920, 1080], [1080, 1080], [720, 960]]) for (const share of [0.02, 0.05, 0.09]) {
      const m = Math.round(Math.min(w, h) * share);
      const [x, y, sw, sh, dx, dy, dw, dh] = insideBorder(w, h, m);
      expect([dx, dy, dw, dh]).toEqual([m, m, w - 2 * m, h - 2 * m]);
      expect(sw / dw).toBeCloseTo(sh / dh, 9);
      expect([x * 2 + sw, y * 2 + sh].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([w, h]);
      expect(Math.min(x, y)).toBeCloseTo(0, 9);
      expect(Math.max(x / w, y / h)).toBeLessThan(0.045);
    }
  });
});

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

/** Adds every started source at its time, with linear interpolation for the rate conversion. */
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
        const from = Math.round(offset * node.buffer!.sampleRate), to = Math.round(when * RATE);
        for (let c = 0; c < 2; c++) {
          const src = node.buffer!.getChannelData(Math.min(c, node.buffer!.numberOfChannels - 1));
          const dst = this.out.getChannelData(c);
          for (let i = to; i < dst.length; i++) {
            const pos = from + (i - to) * node.buffer!.sampleRate / RATE;
            if (pos >= src.length) break;
            const k = Math.floor(pos);
            dst[i] += src[k] + ((src[k + 1] ?? src[k]) - src[k]) * (pos - k);
          }
        }
      },
    };
    return node;
  }
  async startRendering() { return this.out; }
  async decodeAudioData() { if (!fake.whole) throw new DOMException('Decoding failed', 'EncodingError'); return fake.whole; }
}

/** A buffer of constant sound: [timestamp, seconds]. */
type Piece = [number, number];
const fake = { signal: null as null | ((index: number) => FakeBuffer), collect: null as null | ((b: FakeBuffer) => void), reads: 0, closed: 0, opens: 0, pieces: [] as Piece[], fails: false, duration: 10, copy: null as ArrayBuffer | null, decodes: true, first: 0, whole: null as FakeBuffer | null, silent: false, packets: 0, tracks: 1, film: 0, list: null as null | { timestamp: number; duration: number }[] };

const pieceBuffer = (seconds: number) => {
  const b = new FakeBuffer({ length: Math.round(seconds * RATE), numberOfChannels: 2, sampleRate: RATE });
  b.data.forEach((d) => d.fill(LEVEL));
  return b;
};

const track = { canDecode: async () => fake.decodes, getFirstTimestamp: async () => fake.first, computeDuration: async () => fake.duration, sampleRate: RATE } as unknown as InputAudioTrack;
/** The sound of a film, with the file its second way reads. */
const sound = (): Sound => ({ track: Object.assign(Object.create(null), track) as InputAudioTrack, file: new File(['x'], 'clip.mov', { type: 'video/quicktime' }) });

vi.mock('./encode', async (original) => ({
  ...(await original<typeof import('./encode')>()),
  loadMediabunny: async () => ({
    ALL_FORMATS: [],
    BlobSource: class {},
    Input: class {
      getPrimaryAudioTrack = async () => track;
      getMimeType = async () => 'video/mp4';
      getAudioTracks = async () => Array(fake.tracks).fill(track);
      getPrimaryVideoTrack = async () => null;
      computeDuration = async () => fake.film || fake.duration; // the film, which may be longer than its sound
    },
    Output: class {},
    Mp4OutputFormat: class {},
    BufferTarget: class { buffer = fake.copy; },
    Conversion: { init: async () => ({ isValid: fake.copy !== null, execute: async () => {} }) },
    /** One packet a second over the first `packets` seconds. */
    EncodedPacketSink: class {
      // A sound that cannot be read has packets all the same.
      private n = () => fake.packets || (fake.decodes && !fake.fails ? 0 : Math.ceil(fake.duration));
      private at = (t: number) => (t >= 0 && t < this.n() ? { timestamp: t, duration: 1 } : null);
      getPacket = async (t: number) => fake.list ? fake.list.findLast((p) => p.timestamp <= t + 1e-9) ?? null : this.at(Math.min(Math.floor(t), this.n() - 1));
      getFirstPacket = async () => this.at(0);
      getNextPacket = async (p: { timestamp: number }) => fake.list ? fake.list.find((q) => q.timestamp > p.timestamp) ?? null : this.at(p.timestamp + 1);
    },
    AudioBufferSink: class {
      async *buffers() {
        fake.opens++;
        try {
          for (const [timestamp, seconds] of fake.pieces) {
            fake.reads++;
            yield { buffer: fake.signal?.(fake.reads - 1) ?? pieceBuffer(seconds), timestamp, duration: seconds };
          }
        } finally { fake.closed++; }
        if (fake.fails) throw new DOMException('Decoder failure', 'EncodingError');
      }
    },
  }),
}));

/** Sound level at a second of the result. */
const at = (x: Float32Array, second: number) => x[Math.round(second * RATE)];

beforeEach(() => {
  Object.assign(fake, { signal: null, collect: null, reads: 0, closed: 0, opens: 0, pieces: [], fails: false, duration: 10, copy: null, decodes: true, first: 0, whole: null, packets: 0, tracks: 1, film: 0, list: null });
  vi.stubGlobal('AudioBuffer', FakeBuffer);
  vi.stubGlobal('OfflineAudioContext', FakeOffline);
});
afterEach(() => vi.unstubAllGlobals());

describe('streamStereo matches joined runs', () => {
  async function compare(buffers: [number, FakeBuffer][], duration: number, fails = false) {
    fake.pieces = buffers.map(([t, b]) => [t, b.duration]);
    fake.signal = i => buffers[i][1];
    fake.fails = fails;
    fake.reads = 0;
    const reference = (await trackStereo(sound(), duration))!;
    fake.reads = 0;
    const stream = (await streamStereo(sound(), duration))!;
    let peak = 0;
    for (let n = 0; n < reference[0].length;) {
      const chunk = await stream.read();
      for (let c = 0; c < 2; c++) for (let i = 0; i < chunk[c].length; i++)
        peak = Math.max(peak, Math.abs(chunk[c][i] - reference[c][n + i]));
      n += chunk[0].length;
    }
    expect(stream.stopped?.at).toBe(reference.stopped?.at);
    await stream.close();
    expect(peak).toBeLessThanOrEqual(1e-6);
  }

  function mono(ms: number, length: number, level = LEVEL): [number, FakeBuffer] {
    const b = new FakeBuffer({ length: length * 48, numberOfChannels: 1, sampleRate: RATE });
    b.data[0].fill(level);
    return [ms / 1000, b];
  }

  it('extends a fully covered open run across 15 ms of jitter', async () => {
    await compare([mono(970, 60), mono(995, 30), ...Array.from({ length: 10 }, (_, i) => mono(1040 + i * 10, 10))], 1.2);
  });

  it('keeps the original rounding at the 20 ms boundary after trimming', async () => {
    await compare([...Array.from({ length: 206 }, (_, i) => mono(2 + i * 10, 10, 0)), mono(2082, 10)], 2.1);
  });

  it('matches 50 seeded tracks including partial decodes', async () => {
    let seed = 2727;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    for (let k = 0; k < 50; k++) {
      const sampleRate = [22050, 44100, 48000, 96000][k % 4], numberOfChannels = 1 + ((k >> 2) & 1);
      const buffers: [number, FakeBuffer][] = [];
      let t = random() * 0.1;
      for (let j = 0; j < 60; j++) {
        const seconds = j === 8 ? 0 : j === 12 && k % 11 === 0 ? 12 : 0.03 + random() * 0.06;
        const b = new FakeBuffer({ length: Math.round(seconds * sampleRate), sampleRate, numberOfChannels });
        for (const channel of b.data) for (let i = 0; i < b.length; i++) channel[i] = random() * 2 - 1;
        buffers.push([t, b]);
        const shift = j % 13 === 3 ? 0.15 : j % 13 === 7 ? -0.06 : random() * 0.05 - 0.025;
        t += Math.max(0, b.duration + shift);
      }
      const fails = k % 5 === 0;
      await compare(fails ? buffers.slice(0, 30) : buffers, t + 0.1, fails);
    }
  }, 20_000); // 50 renders: over the 5 s limit on a busy machine
});

const halfRead = () => Object.assign(fake, { pieces: [[0, 1], [1, 1]], fails: true });

describe('a decoder that stops at 2 s of 10 s', () => {
  it('is reported with the second it stopped at and its error', async () => {
    halfRead();
    const pcm = await trackStereo(sound(), 10);
    expect(pcm?.stopped?.at).toBeCloseTo(2);
    expect(pcm?.stopped?.error).toMatchObject({ name: 'EncodingError' });
    expect(pcm?.[0].length).toBe(10 * RATE);
  });

  it('a healthy track shorter than the picture is not a stop', async () => {
    fake.pieces = [[0, 1], [1, 1]];
    const pcm = await trackStereo(sound(), 10);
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

  it('is refused when no door opens and the sound is to be saved; a clipped last moment is not', async () => {
    halfRead();
    const closed = context(async () => { throw new Error('Decoding failed'); });
    await expect(decodeAnyAudio(video, closed)).rejects.toMatchObject({ name: 'EncodingError' });
    fake.duration = 2.5;
    expect((await decodeAnyAudio(video, closed)).duration).toBeCloseTo(2.5);
  });

  it('a film with several sound tracks is not handed over whole: the browser picks a track of its own', async () => {
    Object.assign(fake, { pieces: [], tracks: 2 });
    const reads = vi.fn(async () => pieceBuffer(10));
    await expect(decodeAnyAudio(video, context(reads))).rejects.toThrow();
    expect(reads).not.toHaveBeenCalled();
  });

  it('keeps the part it read for who only listens to it', async () => {
    halfRead();
    const got = await decodeAnyAudio(video, context(async () => { throw new Error('Decoding failed'); }), true);
    expect(got.duration).toBeCloseTo(10);
    expect(at(got.getChannelData(0), 1.5)).toBe(LEVEL);
    expect(at(got.getChannelData(0), 5)).toBe(0);
  });

  it('is refused by Remove Silence in the page’s language, not cut as a pause', async () => {
    halfRead();
    await expect(removeSilence(video, -40, 0.5)).rejects.toThrow(/clip\.mov.*silent/);
  });

  it('a last moment left unread is kept, and a track read whole is left as measured', () => {
    const rms = () => new Float32Array(100);
    const kept = heard(rms(), { at: 1.5, lost: 0.2, error: new Error('x'), clipped: true });
    expect(kept[74]).toBe(0);
    expect(kept.slice(75, 85).every((v) => v > 1)).toBe(true);
    expect(kept.slice(86).every((v) => v === 0)).toBe(true); // the sound had ended: a quiet end of the film is a pause
    expect(heard(rms(), undefined).every((v) => v === 0)).toBe(true);
  });
});

describe('sound goes at its own second of the track', () => {
  const left = async (pieces: Piece[], from = 0) => {
    fake.pieces = pieces;
    return (await trackStereo(sound(), 4, undefined, from))![0];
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
const levels: number[] = [];
const given: Array<{ picture: number } | { sound: number } | 'closed'> = [];
const canvas = { drawImage() {}, fillRect() {}, putImageData() {}, createImageData: () => ({ data: [] }) };

vi.mock('./canvas-out', async (original) => {
  const real = await original<typeof import('./canvas-out')>();
  return {
    ...real,
    openVideo: async (...args: Parameters<typeof real.openVideo>) =>
      args[0].name === 'clip.mov' ? real.openVideo(...args) : { audio: fake.silent ? null : sound(), duration: fake.duration, width: 64, height: 36 },
    canvasMp4: async (_w: number, _h: number, withAudio: boolean) => ({
      ctx: canvas,
      vsource: { add: async (picture: number) => { given.push({ picture }); }, close() {} },
      asource: withAudio ? { add: async (b: FakeBuffer) => { fake.collect?.(b); levels.push(b.getChannelData(0)[0]); given.push({ sound: b.duration }); }, close: () => given.push('closed') } : null,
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
    levels.length = given.length = 0;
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

  it('reads only a bounded prefix of 45 minutes and returns the decoder on cancellation', async () => {
    fake.duration = 2700;
    fake.pieces = Array.from({ length: 2700 }, (_, i) => [i, 1] as Piece);
    vi.stubGlobal('OfflineAudioContext', class extends FakeOffline {
      constructor(channels: number, length: number, rate: number) {
        expect(length).toBeLessThanOrEqual(30 * RATE);
        super(channels, length, rate);
      }
    });
    await expect(redrawVideo(film, { decorate(_, t) { if (t >= 3) throw new Error('cancel'); } })).rejects.toThrow('cancel');
    expect(fake.reads).toBeGreaterThan(0);
    expect(fake.reads).toBeLessThan(30);
    expect(fake.closed).toBe(1);
  });

  it('keeps the run clock over jittered joins, then leaves a real gap', async () => {
    fake.duration = 9.125;
    fake.pieces = Array.from({ length: 7 }, (_, i) => [i ? i + 0.001 : 0, 1] as Piece);
    fake.pieces.push([8, 1]);
    await redrawVideo(film, {});
    expect(fake.opens).toBe(1);
    expect(levels).toEqual([...Array(7).fill(LEVEL), 0, LEVEL, 0]);
    expect(given).toContainEqual({ sound: 0.125 });
  });

  it.each([44100, RATE])('matches a continuous %i Hz mono render with fades across joins', async rate => {
    fake.duration = 8.37;
    fake.pieces = Array.from({ length: 340 }, (_, i) =>
      [0.073 + i * 1024 / rate + (i > 150 ? 0.18 : 0) + (i % 2) * 0.001, 1024 / rate] as Piece);
    fake.signal = index => {
      const b = new FakeBuffer({ length: 1024, numberOfChannels: 1, sampleRate: rate });
      for (let i = 0; i < b.length; i++) b.data[0][i] = 0.7 * Math.sin((index * 1024 + i) * 2 * Math.PI * 997 / rate);
      return b;
    };
    const reference = (await trackStereo(sound(), fake.duration))![0];
    fake.reads = 0;
    let n = 0, error = 0, power = 0, peak = 0;
    fake.collect = b => {
      for (let i = 0; i < b.length; i++, n++) {
        const t = n / RATE;
        const want = reference[n] * Math.min(1, t / 2.4, (fake.duration - t) / 3.1);
        for (const ch of b.data) {
          const diff = ch[i] - want;
          peak = Math.max(peak, Math.abs(diff));
          error += diff * diff;
          power += want * want;
        }
      }
    };
    await redrawVideo(film, { fin: 2.4, fout: 3.1 });
    expect(n).toBe(reference.length);
    expect(peak).toBeLessThan(1e-6);
    expect(error / power).toBeLessThan(1e-12);
  });

  it('mixes both split-screen tracks beside their pictures at the original levels', async () => {
    await splitScreen(film, film, 'side', 'both');
    expect(fake.opens).toBe(2);
    expect(given[0]).toEqual({ sound: 1 });
    expect(levels).toHaveLength(4);
    for (const level of levels) expect(level).toBeCloseTo(LEVEL * 1.4);
    expect(given).toContainEqual({ sound: 0.5 });
    expect(fake.closed).toBe(2);
  });

  it('split screen says which film lost its sound, and where; one that never began is refused', async () => {
    expect((await splitScreen(film, film, 'side', 'both')).soundEnds).toEqual([]);
    Object.assign(fake, { pieces: [[0, 1]], fails: true });
    expect((await splitScreen(film, film, 'side', 'both')).soundEnds).toEqual([{ film: 0, soundEndsAt: 1 }, { film: 1, soundEndsAt: 1 }]);
    fake.pieces = [];
    await expect(splitScreen(film, film, 'side', 'b')).rejects.toThrow(/clip\.mov.*silent/);
  });

  it.each(Object.entries(renderers))('%s: a sound no way can read is refused by name before a picture is drawn', async (_name, render) => {
    for (const broken of [{ decodes: false }, { pieces: [], fails: true }]) {
      Object.assign(fake, { decodes: true, ...broken });
      await expect(render()).rejects.toMatchObject({ message: expect.stringMatching(/clip\.mov.*silent/), fileNames: ['clip.mov'] });
    }
    expect(given).toEqual([]);
  });
});

it('split screen of two silent films asks for no sound encoder', async () => {
  fake.silent = true;
  given.length = 0;
  await splitScreen(new File(['x'], 'a.mp4'), new File(['x'], 'b.mp4'), 'side', 'both');
  expect(given.some((g) => g === 'closed')).toBe(false);
  fake.silent = false;
});

describe('sound WebCodecs cannot read (Safari before 26 has no AudioDecoder)', () => {
  beforeEach(() => { Object.assign(fake, { decodes: false, first: 0.5, whole: pieceBuffer(1.25), copy: new ArrayBuffer(8) }); });

  it('comes through decodeAudioData, at its own second of the film', async () => {
    const x = (await trackStereo(sound(), 4))![0];
    expect([0.25, 0.75, 1.6, 2].map((s) => at(x, s))).toEqual([0, LEVEL, LEVEL, 0]);
  });
  it('a shot from the middle gets the sound of its own second', async () => {
    const x = (await trackStereo(sound(), 1, undefined, 1.5))![0];
    expect([0.1, 0.2, 0.3].map((s) => at(x, s))).toEqual([LEVEL, LEVEL, 0]);
  });
  it('a shot whose first packet fails gets its sound the other way too, or is refused', async () => {
    Object.assign(fake, { decodes: true, pieces: [], fails: true });
    const x = (await trackStereo(sound(), 1, undefined, 1.5))![0];
    expect(at(x, 0.1)).toBe(LEVEL);
    fake.whole = null;
    await expect(trackStereo(sound(), 1, undefined, 1.5)).rejects.toThrow(/clip\.mov.*silent/);
  });
  it('a decoder that gives nothing and says nothing is a failure where the track has packets, and only there', async () => {
    Object.assign(fake, { decodes: true, pieces: [], packets: 2, whole: pieceBuffer(3) });
    expect(at((await trackStereo(sound(), 1, undefined, 1))![0], 0.5)).toBe(LEVEL);
    fake.whole = null;
    await expect(trackStereo(sound(), 1, undefined, 1)).rejects.toThrow(/clip\.mov.*silent/);
    expect(await trackStereo(sound(), 1, undefined, 5)).toBeNull();
  });
  it('a second decoder that stops where the first did is not the whole sound', async () => {
    Object.assign(fake, { decodes: true, first: 0, pieces: [[0, 1], [1, 1]], fails: true, whole: pieceBuffer(2) });
    expect((await trackStereo(sound(), 10))!.stopped!.at).toBeCloseTo(2);
    Object.assign(fake, { decodes: false });
    expect((await trackStereo(sound(), 10))!.stopped!.at).toBeCloseTo(2);
    const song = new File(['x'], 'song.mp3', { type: 'audio/mpeg' });
    await expect(laySong({ add: async () => {}, close() {} } as never, song, 10)).rejects.toThrow(/song\.mp3.*Nothing was saved/);
  });
  it('a shot past the second both decoders stop at is refused, not left out', async () => {
    Object.assign(fake, { decodes: false, first: 0, packets: 10, whole: pieceBuffer(2) });
    await expect(shotStereo(sound(), 3, 5)).rejects.toThrow(/clip\.mov.*silent/);
    await expect(streamStereo(sound(), 3, undefined, undefined, 5)).rejects.toThrow(/clip\.mov.*silent/);
  });
  it('even a short one: no sound at all is not a clipped tail', async () => {
    Object.assign(fake, { decodes: false, first: 0, packets: 10, whole: pieceBuffer(2) });
    await expect(shotStereo(sound(), 1, 5)).rejects.toThrow(/clip\.mov.*silent/);
    fake.whole = pieceBuffer(2.3);
    await expect(shotStereo(sound(), 0.5, 2.6)).rejects.toThrow(/clip\.mov.*silent/); // the second before it was read
    fake.packets = 2; // nothing to hear at second 5
    expect(await shotStereo(sound(), 1, 5)).toBeNull();
    fake.whole = null; // and no way to read the rest: still no loss, before the render and in it
    await expect(requireSound(sound(), 5, 6)).resolves.toBeUndefined();
    expect(await shotStereo(sound(), 1, 5)).toBeNull();
    await expect(requireSound(sound(), 1, 6)).rejects.toThrow(/clip\.mov.*silent/);
  });
  it('a decoder that gives only what is before the shot, then fails, has given nothing', async () => {
    Object.assign(fake, { decodes: true, fails: true, first: 0, pieces: [[4, 0.5]], packets: 10, whole: pieceBuffer(2) });
    await expect(shotStereo(sound(), 1, 5)).rejects.toThrow(/clip\.mov.*silent/);
  });
  it('a decoder that ends early without an error is a failed door for a file to save', async () => {
    Object.assign(fake, { decodes: true, first: 0, pieces: [[0, 1], [1, 1]], packets: 10 });
    const film = new File(['x'], 'clip.mov', { type: 'video/quicktime' });
    await expect(decodeAnyAudio(film, { decodeAudioData: async () => { throw new Error('no'); } } as unknown as BaseAudioContext)).rejects.toThrow(/ended before/);
  });
  it('a decoder that ends early without an error is noticed by the packets it left', async () => {
    Object.assign(fake, { decodes: true, first: 0, pieces: [[0, 1], [1, 1]], packets: 10, whole: pieceBuffer(10) });
    const x = (await trackStereo(sound(), 10))!;
    expect(at(x[0], 7)).toBe(LEVEL);
    expect(x.stopped).toBeUndefined();
    fake.packets = 2; // the track is quiet from there on
    expect(at((await trackStereo(sound(), 10))![0], 7)).toBe(0);
  });
  it('a film whose only decoder stops short is refused for a file to save, and given to a listener', async () => {
    Object.assign(fake, { decodes: false, first: 0 });
    const film = new File(['x'], 'clip.mov', { type: 'video/quicktime' });
    const ctx = { decodeAudioData: async () => pieceBuffer(2) } as unknown as BaseAudioContext;
    await expect(decodeAnyAudio(film, ctx)).rejects.toThrow();
    expect((await decodeAnyAudio(film, ctx, true)).duration).toBe(2);
  });
  it('a long film with a moment of sound, most of it lost, is refused for a file to save', async () => {
    Object.assign(fake, { decodes: true, fails: true, first: 0, duration: 0.8, film: 10, pieces: [[0, 0.1]] });
    const film = new File(['x'], 'clip.mov', { type: 'video/quicktime' });
    const ctx = { decodeAudioData: async () => { throw new Error('no'); } } as unknown as BaseAudioContext;
    await expect(decodeAnyAudio(film, ctx)).rejects.toThrow();
    expect((await decodeAnyAudio(film, ctx, true)).duration).toBe(10);
  });
  it('exactly a quarter unread is the last of what is forgiven, whatever the seconds subtract to', async () => {
    Object.assign(fake, { decodes: true, fails: true, first: 2.2, duration: 3, whole: null, pieces: [[2.3, 0.5]] });
    expect((await trackStereo(sound(), 3))!.stopped?.clipped).toBe(true);
    fake.pieces = [[2.2, 0.55]];
    expect((await trackStereo(sound(), 3))!.stopped?.clipped).toBe(false);
  });
  it('short packets left are counted together', async () => {
    const packets = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ timestamp: i / 50, duration: 1 / 50 }));
    fake.list = packets;
    expect(await hasPackets(track, 0.11, 0.135)).toBe(true);
    expect(await hasPackets(track, 0.11, 0.125)).toBe(false);
    fake.list = Array.from({ length: 300 }, (_, i) => ({ timestamp: i / 200, duration: 1 / 200 })); // 5 ms Opus
    expect(await hasPackets(track, 1, 1.024)).toBe(true);
    expect(await hasPackets(track, 1, 1.015)).toBe(false);
  });
  it('a song under a second that came out as a moment of itself is refused too', async () => {
    Object.assign(fake, { decodes: false, first: 0, duration: 0.8 });
    const ctx = { decodeAudioData: async () => pieceBuffer(0.1) } as unknown as BaseAudioContext;
    await expect(decodeAnyAudio(new File(['x'], 'song.m4a', { type: 'audio/mp4' }), ctx)).rejects.toThrow();
  });
  it('a montage shot that loses its sound midway is refused, and read another way when it can be', async () => {
    Object.assign(fake, { decodes: true, pieces: [[1.5, 0.2]], fails: true, whole: pieceBuffer(3) });
    expect(at((await shotStereo(sound(), 1, 1.5))![0], 0.6)).toBe(LEVEL);
    fake.whole = null;
    await expect(shotStereo(sound(), 1, 1.5)).rejects.toThrow(/clip\.mov.*silent/);
  });
  it('is the same through the streaming reader', async () => {
    const stream = (await streamStereo(sound(), 2))!;
    const x = [...(await stream.read())[0], ...(await stream.read())[0]];
    expect([0.25, 0.75, 1.6, 1.9].map((s) => x[Math.round(s * RATE)])).toEqual([0, LEVEL, LEVEL, 0]);
  });
  it('a file the browser lost keeps its own error', async () => {
    const gone = sound();
    gone.track.getFirstTimestamp = async () => { throw new DOMException('gone', 'NotReadableError'); };
    await expect(trackStereo(gone, 4)).rejects.toMatchObject({ name: 'NotReadableError' });
  });
  it('the music of a film that cannot be read is refused, not left out', async () => {
    fake.whole = null;
    const song = new File(['x'], 'song.mp3', { type: 'audio/mpeg' });
    const written: string[] = [];
    await expect(laySong({ add: async () => { written.push('sound'); }, close: () => written.push('closed') } as never, song, 4)).rejects.toThrow(/song\.mp3.*Nothing was saved/);
    expect(written).toEqual([]);
  });
});
