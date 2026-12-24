import {
  BufferTarget, CustomAudioEncoder, EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource,
  Mp4OutputFormat, Output, registerEncoder,
} from 'mediabunny';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FRAME, SLICE, denoise, denoiseChannel, denoiseChannelSliced, type FrameDenoiser } from './denoise';
import { toolFailedProps } from './track';

const { decodeAnyAudio, addMusic } = vi.hoisted(() => ({ decodeAnyAudio: vi.fn(), addMusic: vi.fn() }));
vi.mock('./audio-io', async (real) => ({ ...(await real<typeof import('./audio-io')>()), decodeAnyAudio }));
vi.mock('./add-music', () => ({ addMusic }));
vi.mock('@shiguredo/rnnoise-wasm', () => ({
  Rnnoise: { load: async () => ({ createDenoiseState: () => ({ processFrame: () => 0.9, destroy() {} }) }) },
}));
vi.mock('@mediabunny/mp3-encoder', () => ({
  // Silent 192 kbit/s, 48 kHz MP3 frames: vitest has no encoder, and only the container matters here.
  registerMp3Encoder: () => registerEncoder(class extends CustomAudioEncoder {
    static override supports(codec: string) { return codec === 'mp3'; }
    init() {}
    encode(sample: { timestamp: number; duration: number }) {
      const frame = new Uint8Array(576);
      frame.set([0xff, 0xfb, 0xb4, 0x00]);
      this.onPacket(new EncodedPacket(frame, 'key', sample.timestamp, sample.duration), { decoderConfig: { codec: 'mp3', numberOfChannels: 1, sampleRate: 48_000 } });
    }
    flush() {}
    close() {}
  }),
}));

/** A fake with RNNoise's timing: it returns the frame from two calls ago, scaled by `gain`. */
function delayed(gain: number): FrameDenoiser & { calls: number; maxIn: number } {
  const queue = [new Float32Array(FRAME), new Float32Array(FRAME)];
  const s = {
    calls: 0,
    maxIn: 0,
    processFrame(f: Float32Array) {
      s.calls++;
      for (const v of f) s.maxIn = Math.max(s.maxIn, Math.abs(v));
      const out = queue.shift()!;
      queue.push(f.slice());
      f.set(out.map((v) => v * gain));
      return 0.5;
    },
  };
  return s;
}

const ramp = (n: number) => Float32Array.from({ length: n }, (_, i) => Math.sin(i / 7) * 0.5);

describe('denoiseChannel', () => {
  it('compensates the two-frame latency, so output lines up with input', () => {
    const x = ramp(FRAME * 5 + 123);
    const y = denoiseChannel(x, delayed(1), 1);
    expect(y.length).toBe(x.length);
    for (let i = 0; i < x.length; i += 97) expect(y[i]).toBeCloseTo(x[i], 4);
  });
  it('feeds RNNoise 16-bit scale and processes the tail frame', () => {
    const x = ramp(FRAME * 2 + 10);
    const st = delayed(1);
    denoiseChannel(x, st, 1);
    expect(st.maxIn).toBeGreaterThan(16_000);
    expect(st.calls).toBe(5); // ceil((970 + 960) / 480)
  });
  it('mixes clean and original by strength', () => {
    const x = ramp(FRAME * 4);
    const y = denoiseChannel(x, delayed(0), 0.75); // a «denoiser» that silences everything
    for (let i = 0; i < x.length; i += 53) expect(y[i]).toBeCloseTo(0.25 * x[i], 4);
  });
});

describe('denoiseChannelSliced', () => {
  it('matches denoiseChannel sample for sample and reports progress up to 1', async () => {
    const x = Float32Array.from({ length: SLICE * FRAME * 2 + 123 }, (_, i) => Math.sin(i / 7) * 0.3);
    const fracs: number[] = [];
    const y = await denoiseChannelSliced(x, delayed(2), 0.6, (f) => fracs.push(f));
    expect(Array.from(y)).toEqual(Array.from(denoiseChannel(x, delayed(2), 0.6)));
    expect(fracs.length).toBe(3);
    expect(fracs[fracs.length - 1]).toBe(1);
  });
});

/** The part of Web Audio `denoise` touches. */
class FakeBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  private readonly data: Float32Array[];
  constructor(o: { length: number; sampleRate: number; numberOfChannels: number }) {
    ({ length: this.length, sampleRate: this.sampleRate, numberOfChannels: this.numberOfChannels } = o);
    this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
  copyFromChannel(to: Float32Array, c: number, from = 0) { to.set(this.data[c].subarray(from, from + to.length)); }
}

/** A real MP4 of one second: sound always, a picture on request. */
async function mp4(name: string, picture: boolean): Promise<File> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new EncodedVideoPacketSource('vp9');
  const audio = new EncodedAudioPacketSource('aac');
  if (picture) output.addVideoTrack(video);
  output.addAudioTrack(audio);
  await output.start();
  if (picture) await video.add(new EncodedPacket(new Uint8Array(8), 'key', 0, 1), { decoderConfig: { codec: 'vp09.00.10.08', codedWidth: 64, codedHeight: 64 } });
  await audio.add(new EncodedPacket(new Uint8Array(8), 'key', 0, 1), { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 1, sampleRate: 48_000, description: new Uint8Array([0x11, 0x88]) } });
  await output.finalize();
  return new File([target.buffer!], name, { type: 'video/mp4' });
}

describe('denoise', () => {
  beforeEach(() => {
    const sound = new FakeBuffer({ length: 48_000, sampleRate: 48_000, numberOfChannels: 1 });
    decodeAnyAudio.mockReset().mockResolvedValue(sound);
    addMusic.mockReset().mockResolvedValue({ blob: new Blob(['film']), extension: 'mp4', duration: 1 });
    vi.stubGlobal('AudioBuffer', FakeBuffer);
    vi.stubGlobal('AudioContext', class { close() { return Promise.resolve(); } });
    vi.stubGlobal('OfflineAudioContext', class {
      createBufferSource() { return { connect() {}, start() {} }; }
      startRendering() { return Promise.resolve(sound); }
    });
    return () => vi.unstubAllGlobals();
  });

  it('saves a video container that holds only sound in the audio format asked for', async () => {
    const r = await denoise(await mp4('voice.mp4', false), { strength: 1, format: 'mp3' });
    expect(addMusic).not.toHaveBeenCalled();
    expect([r.extension, r.blob.type]).toEqual(['mp3', 'audio/mpeg']);
  });

  it('puts the cleaned sound back under a picture', async () => {
    const film = await mp4('film.mp4', true);
    const r = await denoise(film, { strength: 1, format: 'mp3' });
    expect(addMusic.mock.calls[0][0]).toBe(film);
    expect(r.extension).toBe('mp4');
  });

  it('reports the real decode error behind the sentence the person reads', async () => {
    decodeAnyAudio.mockRejectedValue(new DOMException('Unable to decode audio data', 'EncodingError'));
    const file = new File(['x'], 'talk.mp3', { type: 'audio/mpeg' });
    const error = await denoise(file, { strength: 1, format: 'mp3' }).catch((e: unknown) => e);
    const props = toolFailedProps('run', error, file);
    expect(props.reason).toMatch(/^This browser cannot decode the sound/);
    expect(props.cfg).toContain('EncodingError: Unable to decode audio data');
  });

  it.each([
    ['a lost file', new DOMException('gone', 'NotReadableError')],
    ['a full memory', new RangeError('Array buffer allocation failed')],
    ['a page from before a deploy', new TypeError('Failed to fetch dynamically imported module: /_astro/x.js')],
  ])('keeps the error of %s, which has its own way out', async (_, cause) => {
    decodeAnyAudio.mockRejectedValue(cause);
    await expect(denoise(new File(['x'], 'talk.mp3'), { strength: 1, format: 'mp3' })).rejects.toBe(cause);
  });
});
