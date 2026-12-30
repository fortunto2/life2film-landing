import { BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from 'mediabunny';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encode } from '../encode';
import { mixdown, NO_OGG_MESSAGE } from './extract-sound';
import { toolFailedProps } from '../track';

const { decodeAnyAudio } = vi.hoisted(() => ({ decodeAnyAudio: vi.fn() }));
vi.mock('../audio-io', async (real) => ({ ...(await real<typeof import('../audio-io')>()), decodeAnyAudio }));

class FakeBuffer {
  readonly length: number; readonly sampleRate: number; readonly numberOfChannels: number;
  private readonly data: Float32Array[];
  constructor(o: { length: number; sampleRate: number; numberOfChannels: number }) {
    ({ length: this.length, sampleRate: this.sampleRate, numberOfChannels: this.numberOfChannels } = o);
    this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
  copyFromChannel(to: Float32Array, c: number, from = 0) { to.set(this.data[c].subarray(from, from + to.length)); }
}

/** A film with an AAC track. Node has no AudioDecoder, like Safari before 26, so mediabunny refuses it. */
async function film(): Promise<File> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new EncodedVideoPacketSource('vp9');
  const audio = new EncodedAudioPacketSource('aac');
  output.addVideoTrack(video);
  output.addAudioTrack(audio);
  await output.start();
  await video.add(new EncodedPacket(new Uint8Array(8), 'key', 0, 1), { decoderConfig: { codec: 'vp09.00.10.08', codedWidth: 64, codedHeight: 64 } });
  await audio.add(new EncodedPacket(new Uint8Array(8), 'key', 0, 1), { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48_000, description: new Uint8Array([0x11, 0x90]) } });
  await output.finalize();
  return new File([target.buffer!], 'film.mp4', { type: 'video/mp4' });
}

const SECONDS = 2.5;

describe('the sound of a video in a browser without AudioDecoder', () => {
  beforeEach(() => {
    const sound = new FakeBuffer({ length: 48_000 * SECONDS, sampleRate: 48_000, numberOfChannels: 2 });
    sound.getChannelData(0).fill(0.5);
    sound.getChannelData(1).fill(-0.25);
    decodeAnyAudio.mockReset().mockResolvedValue(sound);
    vi.stubGlobal('AudioBuffer', FakeBuffer);
    vi.stubGlobal('OfflineAudioContext', class {});
  });
  afterEach(() => vi.unstubAllGlobals());

  const wav = async (options: { mono?: boolean } = {}) => {
    const blob = await encode(await film(), { container: 'wav', discardVideo: true, ...options });
    return { blob, view: new DataView(await blob.arrayBuffer()) };
  };

  it('is read through the other doors and written whole', async () => {
    const { blob, view } = await wav();
    expect(blob.type).toBe('audio/wav');
    expect(view.getUint16(22, true)).toBe(2);
    const end = view.byteLength;
    expect(view.getInt16(end - 4, true) / 32768).toBeCloseTo(0.5, 2);
    expect(view.getInt16(end - 2, true) / 32768).toBeCloseTo(-0.25, 2);
    expect(end - 48_000 * SECONDS * 4).toBeLessThan(200); // nothing but a header beside the samples
    expect(end).toBeGreaterThan(48_000 * SECONDS * 4);
  });

  it('is mixed to one channel when mono is asked for', async () => {
    const { view } = await wav({ mono: true });
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getInt16(view.byteLength - 2, true) / 32768).toBeCloseTo(0.125, 2);
  });

  it('says which formats are left when OGG is asked for', async () => {
    await expect(encode(await film(), { container: 'ogg', discardVideo: true })).rejects.toThrow(NO_OGG_MESSAGE);
  });

  it('a sound no door can read gets a sentence, and the event keeps the browser\'s words', async () => {
    decodeAnyAudio.mockRejectedValue(new DOMException('Unable to decode audio data', 'EncodingError'));
    const file = await film();
    const error = await encode(file, { container: 'wav', discardVideo: true }).catch((e: unknown) => e);
    const props = toolFailedProps('run', error, file);
    expect(props.reason).toMatch(/^This browser cannot decode the sound/);
    expect(props.cfg).toContain('EncodingError: Unable to decode audio data');
  });

  it('a picture this browser cannot decode is not told in the library\'s code words', async () => {
    const error = await encode(await film(), { container: 'mp4', width: 32, forceTranscode: true }).catch((e: Error) => e);
    expect((error as Error).message).toMatch(/^This browser cannot decode that video\./);
  });
});

it('mixdown leaves channels alone unless mono is asked for', () => {
  const pair = [Float32Array.of(1, 0), Float32Array.of(0, 1)];
  expect(mixdown(pair, false)).toBe(pair);
  expect([...mixdown(pair, true)[0]]).toEqual([0.5, 0.5]);
});
