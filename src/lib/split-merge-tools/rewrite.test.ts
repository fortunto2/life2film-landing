/**
 * Merge, Speed and Reverse run whole against a stand-in for mediabunny and Web Audio (vitest has
 * neither codecs nor audio contexts). The sound of a fake clip says its own time: the sample at second
 * t has the value t, so a result shows which moment of the clip is heard when.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeVideos } from '../merge';
import { reverseVideo } from '../reverse';
import { changeSpeed } from '../speed';

const FRAME = 1024;

interface Clip {
  /** Seconds of the film. */
  duration: number;
  picture?: boolean;
  /** The second of its first picture; the sound may start before it. */
  pictureFrom?: number;
  decodes?: boolean;
  /** Seconds of sound decoded before the track ends or, with `error`, before the decoder throws it. */
  sound?: { rate: number; until: number; channels?: number; error?: Error; hole?: [number, number]; decodes?: boolean };
}

/** What the film written last holds: the start of every picture, and its sound sample by sample. */
let pictures: number[];
/** The most seconds by which the picture ran ahead of the sound handed over with it. */
let ahead: number;
let refuseHardware: boolean;
/** Pictures asked for before the first one there is. */
let missing = 0;
let cancelled: number;
/** decodeAudioData cannot read the sound either. */
let noOtherDoor: boolean;
/** Whole soundtracks being decoded at once, now and at most. */
let decoding: number, most: number;
let sound: { rate: number; samples: number[]; closed: boolean };
/** Audio contexts opened for resampling. */
let contexts: number;

class FakeAudioBuffer {
  readonly length: number; readonly sampleRate: number; readonly numberOfChannels: number;
  private readonly data: Float32Array[];
  constructor(o: { length: number; sampleRate: number; numberOfChannels: number }) {
    this.length = o.length; this.sampleRate = o.sampleRate; this.numberOfChannels = o.numberOfChannels;
    this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
}

/** Sources played into the destination, each at its second and from its offset: nearest sample, silence elsewhere. */
class FakeOfflineContext {
  destination = {};
  private sources: { buffer: FakeAudioBuffer; playbackRate: { value: number }; when: number; offset: number }[] = [];
  constructor(readonly channels: number, readonly length: number, readonly sampleRate: number) { contexts++; }
  createBufferSource() {
    const source = { buffer: null as never, playbackRate: { value: 1 }, when: 0, offset: 0, connect() {}, start(when = 0, offset = 0) { Object.assign(source, { when, offset }); } };
    this.sources.push(source);
    return source;
  }
  /** The whole sound by the browser's own decoder: its sample at second t has the value t. */
  async decodeAudioData() {
    if (noOtherDoor) throw new DOMException('Decoding failed', 'EncodingError');
    most = Math.max(most, ++decoding);
    await new Promise((r) => setTimeout(r, 2));
    decoding--;
    const b = new FakeAudioBuffer({ length: 2 * 48_000, numberOfChannels: 2, sampleRate: 48_000 });
    for (let c = 0; c < 2; c++) b.getChannelData(c).forEach((_, i, d) => { d[i] = i / 48_000; });
    return b;
  }
  async startRendering() {
    const out = new FakeAudioBuffer({ length: this.length, numberOfChannels: this.channels, sampleRate: this.sampleRate });
    for (const { buffer, playbackRate, when, offset } of this.sources) for (let c = 0; c < this.channels; c++) {
      const from = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
      const to = out.getChannelData(c);
      for (let i = 0; i < to.length; i++) if (i / this.sampleRate >= when - 1e-9) to[i] += from[Math.floor(((i / this.sampleRate - when) * playbackRate.value + offset) * buffer.sampleRate + 1e-6)] ?? 0;
    }
    return out;
  }
}

const clips = new Map<unknown, Clip>();
function file(name: string, clip: Clip): File {
  const f = new File(['film'], name, { type: 'video/mp4' });
  clips.set(f, clip);
  return f;
}

const mediabunny = {
  ALL_FORMATS: [], QUALITY_HIGH: 1, Mp4OutputFormat: class { getSupportedAudioCodecs() { return ['aac']; } },
  getFirstEncodableAudioCodec: async () => 'aac',
  BlobSource: class { constructor(readonly file: File) {} },
  Input: class {
    clip: Clip;
    constructor(o: { source: { file: File } }) { this.clip = clips.get(o.source.file)!; }
    async getPrimaryVideoTrack() {
      const { picture = true, decodes = true } = this.clip;
      return picture ? { clip: this.clip, codec: 'hevc', displayWidth: 64, displayHeight: 36, canDecode: async () => decodes, getFirstTimestamp: async () => this.clip.pictureFrom ?? 0, computePacketStats: async () => ({ averagePacketRate: 10 }) } : null;
    }
    async getPrimaryAudioTrack() {
      const { sound } = this.clip;
      return sound ? { clip: this.clip, sampleRate: sound.rate, getFirstTimestamp: async () => 0, computeDuration: async () => this.clip.duration, canDecode: async () => sound.decodes ?? true } : null;
    }
    async getAudioTracks() { return [await this.getPrimaryAudioTrack()].filter(Boolean); }
    async computeDuration() { return this.clip.duration; }
  },
  CanvasSink: class {
    constructor(readonly track: { clip: Clip }) {}
    async *canvases() { for (let i = 0; i < Math.round(this.track.clip.duration * 10); i++) yield { canvas: {}, timestamp: i / 10, duration: 0.1 }; }
    async *canvasesAtTimestamps(times: number[]) {
      const from = this.track.clip.pictureFrom ?? 0;
      for (const timestamp of times) { if (timestamp < from) missing++; yield timestamp < from ? null : { canvas: {}, timestamp }; }
    }
  },
  /** The file has sound to the end of the film, whatever its decoder gives. */
  EncodedPacketSink: class {
    constructor(readonly track: { clip: Clip }) {}
    async getPacket(at: number) { return { timestamp: Math.min(at, this.track.clip.duration), duration: Math.max(0, Math.min(0.1, this.track.clip.duration - at)) }; }
    async getNextPacket() { return null; }
    async getFirstPacket() { return { timestamp: 0, duration: 0.1 }; }
  },
  AudioBufferSink: class {
    constructor(readonly track: { clip: Clip }) {}
    async *buffers() {
      const { rate, until, channels = 2, error, hole = [0, 0] } = this.track.clip.sound!;
      for (let at = 0; at + FRAME <= until * rate; at += FRAME) {
        if (at / rate >= hole[0] && at / rate < hole[1]) continue;
        const buffer = new FakeAudioBuffer({ length: FRAME, numberOfChannels: channels, sampleRate: rate });
        for (let c = 0; c < channels; c++) buffer.getChannelData(c).forEach((_, i, d) => { d[i] = (at + i) / rate; });
        yield { buffer, timestamp: at / rate };
      }
      if (error) throw error;
    }
  },
  CanvasSource: class {
    constructor(_: unknown, readonly o: { hardwareAcceleration?: string }) {}
    async add(at: number) {
      if (refuseHardware && this.o.hardwareAcceleration !== 'prefer-software') throw new Error('Encoding error.');
      pictures.push(at);
      ahead = Math.max(ahead, at - sound.samples.length / (sound.rate || 1));
    }
    close() {}
  },
  AudioBufferSource: class {
    async add(b: FakeAudioBuffer) { sound.rate = b.sampleRate; for (const v of b.getChannelData(1)) sound.samples.push(v); }
    close() { sound.closed = true; }
  },
  StreamTarget: class { constructor(readonly stream: WritableStream) {} },
  Output: class {
    constructor(readonly o: { target: { stream: WritableStream } }) {}
    addVideoTrack() {}
    addAudioTrack() {}
    async start() {}
    async cancel() { cancelled++; }
    async finalize() {
      const w = this.o.target.stream.getWriter();
      await w.write({ type: 'write', data: new Uint8Array([1]), position: 0 });
      await w.close();
    }
  },
};
vi.mock('../encode', async (original) => ({ ...(await original<object>()), loadMediabunny: async () => mediabunny, encodableCodec: async () => 'avc' }));

beforeEach(() => {
  pictures = []; ahead = 0; refuseHardware = false; cancelled = decoding = most = 0; noOtherDoor = false; sound = { rate: 0, samples: [], closed: false }; contexts = 0;
  vi.stubGlobal('AudioBuffer', FakeAudioBuffer);
  vi.stubGlobal('OfflineAudioContext', FakeOfflineContext);
  vi.stubGlobal('OffscreenCanvas', class { getContext() { return { drawImage() {}, fillRect() {} }; } });
});
afterEach(() => vi.unstubAllGlobals());

const gaveUp = () => new DOMException('Decoder failure', 'EncodingError');
/** The sound at `second` of the result: the moment of the clip it comes from, 0 for silence. */
const heard = (second: number) => sound.samples[Math.round(second * sound.rate)];

describe('merge', () => {
  it('a sound decoder that gives up costs the rest of that clip’s sound, not the film: the next clip keeps its place', async () => {
    const r = await mergeVideos([
      file('a.mp4', { duration: 3, sound: { rate: 48_000, until: 1, error: gaveUp() } }),
      file('b.mp4', { duration: 2, sound: { rate: 48_000, until: 2 } }),
    ]);
    expect(r.blob.size).toBeGreaterThan(0);
    expect(pictures).toHaveLength(50);
    expect(sound.samples).toHaveLength(5 * 48_000);
    expect(heard(0.5)).toBeCloseTo(0.5, 3);
    expect(heard(2)).toBe(0);
    expect(heard(3.5)).toBeCloseTo(0.5, 3);
  });

  it('a file the browser lost still fails: silence would hide it', async () => {
    const lost = file('a.mp4', { duration: 3, sound: { rate: 48_000, until: 1, error: new TypeError('network error') } });
    await expect(mergeVideos([lost, lost])).rejects.toThrow('network error');
  });

  it('sound at another rate is resampled in long blocks to 48 kHz, without drift over the film', async () => {
    const minute = { duration: 60, sound: { rate: 44_100, until: 60, channels: 1 } };
    await mergeVideos([file('a.mp4', { duration: 60, sound: { rate: 32_000, until: 60 } }), file('b.mp4', minute)]);
    expect(sound.rate).toBe(48_000);
    expect(sound.samples).toHaveLength(120 * 48_000);
    // To the sample: the last packet of a minute is some 0.02 s from its end.
    expect(Math.abs(heard(59.9) - 59.9)).toBeLessThan(2 / 32_000);
    expect(Math.abs(heard(119.9) - 59.9)).toBeLessThan(2 / 44_100);
    expect(contexts).toBeLessThanOrEqual(8);
  });
});

describe('speed', () => {
  it('plays the sound with the picture, in long blocks at 48 kHz', async () => {
    const clip = file('a.mp4', { duration: 60, sound: { rate: 44_100, until: 60 } });
    await changeSpeed(clip, 2, true);
    expect(sound.rate).toBe(48_000);
    expect(Math.abs(heard(29.9) - 59.8)).toBeLessThan(4 / 44_100);
    expect(contexts).toBeLessThanOrEqual(4);
  });

  it('a missing end is measured in the slowed film: 0.6 s of it is 2.4 s there, and is told', async () => {
    noOtherDoor = true;
    const clip = () => file('a.mp4', { duration: 4, sound: { rate: 48_000, until: 3.4 } });
    expect((await changeSpeed(clip(), 0.25, true)).soundEndsAt).toBeCloseTo(13.6, 0);
    expect((await changeSpeed(clip(), 2, true)).soundEndsAt).toBeUndefined();
  });

  it('a clip under a second that lost most of its sound says so', async () => {
    noOtherDoor = true;
    const r = await changeSpeed(file('a.mp4', { duration: 0.8, sound: { rate: 48_000, until: 0.1 } }), 2, true);
    expect(r.soundEndsAt).toBeLessThan(0.1);
  });

  it('a decoder that gives up ends the sound, not the film', async () => {
    const r = await changeSpeed(file('a.mp4', { duration: 4, sound: { rate: 48_000, until: 2, error: gaveUp() } }), 2, true);
    expect(r.blob.size).toBeGreaterThan(0);
    expect(pictures.length).toBeGreaterThan(30);
    expect(sound.closed).toBe(true);
    expect(sound.samples.length / sound.rate).toBeCloseTo(1, 1);
    expect(heard(0.5)).toBeCloseTo(1, 3);
  });
});

describe('reverse', () => {
  it('sound that starts before the picture ends over the first picture, not over one of another piece', async () => {
    missing = 0;
    await reverseVideo(file('a.mp4', { duration: 4, pictureFrom: 1.5 }), false);
    expect(missing).toBe(0);
  });
  it('a decoder that gives up leaves the sound that was decoded under its own pictures', async () => {
    const r = await reverseVideo(file('a.mp4', { duration: 4, sound: { rate: 48_000, until: 1, error: gaveUp() } }), true);
    expect(r.blob.size).toBeGreaterThan(0);
    expect(sound.samples).toHaveLength(4 * 48_000);
    expect(heard(1)).toBe(0); // the clip's second 3, never decoded
    expect(heard(3.5)).toBeCloseTo(0.5, 3);
  });
});

describe('Speed, Merge and Reverse', () => {
  const holed = (name = 'a.mp4') => file(name, { duration: 6, sound: { rate: 48_000, until: 6, hole: [2, 3] } });
  const tools: Record<string, (onProgress?: (f: number) => void) => Promise<unknown>> = {
    speed: (p) => changeSpeed(holed(), 1, true, p),
    merge: (p) => mergeVideos([holed(), holed('b.mp4')], p),
    reverse: (p) => reverseVideo(holed(), true, p),
  };
  it.each(['speed', 'merge'])('%s: a hole in the sound stays a hole, and what follows stays under its picture', async (name) => {
    await tools[name]();
    expect(heard(1)).toBeCloseTo(1, 1);
    expect(heard(2.5)).toBe(0);
    expect(heard(5)).toBeCloseTo(5, 1);
    if (name === 'merge') expect(heard(6 + 5)).toBeCloseTo(5, 1);
  });
  it('reverse: the same, backwards', async () => {
    await tools.reverse();
    expect(heard(1)).toBeCloseTo(5, 1);
    expect(heard(3.5)).toBe(0);
    expect(heard(5)).toBeCloseTo(1, 1);
  });
  it.each(Object.entries(tools))('%s: the sound goes in beside the picture, not after it', async (_name, run) => {
    await run();
    expect(ahead).toBeLessThanOrEqual(0.2);
    expect(sound.closed).toBe(true);
  });
  it.each(Object.entries(tools))('%s: starts over in software when the video encoder fails, and the bar only grows', async (_name, run) => {
    refuseHardware = true;
    const seen: number[] = [];
    await run((f) => seen.push(f));
    expect(pictures.length).toBeGreaterThan(50);
    expect(seen.every((f, i) => !i || f >= seen[i - 1])).toBe(true);
    expect(seen.at(-1)).toBe(1);
    expect(cancelled).toBe(1); // the first attempt's file is let go
  });
  it('read the rest another way when the decoder gives up', async () => {
    const r = await changeSpeed(file('a.mp4', { duration: 2, sound: { rate: 48_000, until: 1, error: gaveUp() } }), 1, true);
    expect(r.soundEndsAt).toBeUndefined();
    expect(heard(0.5)).toBeCloseTo(0.5, 2);
    expect(heard(1.5)).toBeCloseTo(1.5, 2);
  });
  it('say where the sound ends when nothing reads the rest', async () => {
    noOtherDoor = true;
    const broken = (name: string) => file(name, { duration: 6, sound: { rate: 48_000, until: 2, error: gaveUp() } });
    expect((await changeSpeed(broken('a.mp4'), 2, true)).soundEndsAt).toBeCloseTo(1, 1);
    expect(await reverseVideo(broken('a.mp4'), true)).toMatchObject({ soundStartsAt: expect.closeTo(4, 1) }); // 0-2 s of 6, played last
    const { soundEnds } = await mergeVideos([holed(), broken('b.mp4')]);
    expect(soundEnds).toEqual([{ film: 1, soundEndsAt: expect.closeTo(2, 1) }]);
    expect((await changeSpeed(holed(), 2, true)).soundEndsAt).toBeUndefined();
  });
  it('merge without WebCodecs sound decodes one film at a time, and each is heard in its place', async () => {
    const old = (name: string) => file(name, { duration: 2, sound: { rate: 48_000, until: 2, decodes: false } });
    await mergeVideos([old('a.mp4'), old('b.mp4'), old('c.mp4')]);
    expect(most).toBe(1);
    expect(heard(1)).toBeCloseTo(1, 1);
    expect(heard(5.5)).toBeCloseTo(1.5, 1);
  });
});

describe('a failed merge', () => {
  it('an error that names a file says which name, so it can be kept out of analytics', async () => {
    const good = file('a.mp4', { duration: 1 });
    await expect(mergeVideos([good, file('Anna.mov', { duration: 1, decodes: false })]))
      .rejects.toMatchObject({ message: expect.stringMatching(/^Anna\.mov: This browser cannot decode that video\./), fileNames: ['Anna.mov'] });
    await expect(mergeVideos([good, file('voice.mp4', { duration: 1, picture: false })]))
      .rejects.toMatchObject({ message: 'voice.mp4 has no picture.', fileNames: ['voice.mp4'] });
  });
});
