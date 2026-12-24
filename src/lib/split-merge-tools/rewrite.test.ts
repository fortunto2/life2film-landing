/**
 * Merge, Speed and Reverse run whole against a stand-in for mediabunny and Web Audio (vitest has
 * neither codecs nor audio contexts). The sound of a fake clip says its own time: the sample at second
 * t has the value t, so a result shows which moment of the clip is heard when.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeVideos } from '../merge';

const FRAME = 1024;

interface Clip {
  /** Seconds of the film. */
  duration: number;
  picture?: boolean;
  decodes?: boolean;
  /** Seconds of sound decoded before the track ends or, with `error`, before the decoder throws it. */
  sound?: { rate: number; until: number; channels?: number; error?: Error };
}

/** What the film written last holds: the start of every picture, and its sound sample by sample. */
let pictures: number[];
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

/** One source played from 0 into the destination, nearest sample, silence after its end. */
class FakeOfflineContext {
  destination = {};
  private source?: { buffer: FakeAudioBuffer; playbackRate: { value: number } };
  constructor(readonly channels: number, readonly length: number, readonly sampleRate: number) { contexts++; }
  createBufferSource() { return (this.source = { buffer: null as never, playbackRate: { value: 1 }, ...{ connect() {}, start() {} } }); }
  async startRendering() {
    const out = new FakeAudioBuffer({ length: this.length, numberOfChannels: this.channels, sampleRate: this.sampleRate });
    const { buffer, playbackRate } = this.source!;
    for (let c = 0; c < this.channels; c++) {
      const from = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
      const to = out.getChannelData(c);
      for (let i = 0; i < to.length; i++) to[i] = from[Math.floor((i / this.sampleRate) * buffer.sampleRate * playbackRate.value + 1e-6)] ?? 0;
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
      return picture ? { clip: this.clip, codec: 'hevc', displayWidth: 64, displayHeight: 36, canDecode: async () => decodes, computePacketStats: async () => ({ averagePacketRate: 10 }) } : null;
    }
    async getPrimaryAudioTrack() {
      const { sound } = this.clip;
      return sound ? { clip: this.clip, sampleRate: sound.rate, canDecode: async () => true } : null;
    }
    async computeDuration() { return this.clip.duration; }
  },
  CanvasSink: class {
    constructor(readonly track: { clip: Clip }) {}
    async *canvases() { for (let i = 0; i < Math.round(this.track.clip.duration * 10); i++) yield { canvas: {}, timestamp: i / 10, duration: 0.1 }; }
    async *canvasesAtTimestamps(times: number[]) { for (const timestamp of times) yield { canvas: {}, timestamp }; }
  },
  AudioBufferSink: class {
    constructor(readonly track: { clip: Clip }) {}
    async *buffers() {
      const { rate, until, channels = 2, error } = this.track.clip.sound!;
      for (let at = 0; at + FRAME <= until * rate; at += FRAME) {
        const buffer = new FakeAudioBuffer({ length: FRAME, numberOfChannels: channels, sampleRate: rate });
        for (let c = 0; c < channels; c++) buffer.getChannelData(c).forEach((_, i, d) => { d[i] = (at + i) / rate; });
        yield { buffer, timestamp: at / rate };
      }
      if (error) throw error;
    }
  },
  CanvasSource: class { async add(at: number) { pictures.push(at); } close() {} },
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
    async finalize() {
      const w = this.o.target.stream.getWriter();
      await w.write({ type: 'write', data: new Uint8Array([1]), position: 0 });
      await w.close();
    }
  },
};
vi.mock('../encode', async (original) => ({ ...(await original<object>()), loadMediabunny: async () => mediabunny, encodableCodec: async () => 'avc' }));

beforeEach(() => {
  pictures = []; sound = { rate: 0, samples: [], closed: false }; contexts = 0;
  vi.stubGlobal('AudioBuffer', FakeAudioBuffer);
  vi.stubGlobal('OfflineAudioContext', FakeOfflineContext);
  vi.stubGlobal('OffscreenCanvas', class { getContext() { return { drawImage() {}, fillRect() {} }; } });
});
afterEach(() => vi.unstubAllGlobals());

describe('merge', () => {
  it('an error that names a file says which name, so it can be kept out of analytics', async () => {
    const good = file('a.mp4', { duration: 1 });
    await expect(mergeVideos([good, file('Anna.mov', { duration: 1, decodes: false })]))
      .rejects.toMatchObject({ message: 'This browser cannot decode Anna.mov (hevc).', fileNames: ['Anna.mov'] });
    await expect(mergeVideos([good, file('voice.mp4', { duration: 1, picture: false })]))
      .rejects.toMatchObject({ message: 'voice.mp4 has no picture.', fileNames: ['voice.mp4'] });
  });
});
