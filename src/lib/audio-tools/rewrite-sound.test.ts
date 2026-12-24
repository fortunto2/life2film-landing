/**
 * The tools that copy the picture and rewrite the sound, run on real files through the real mediabunny:
 * the codecs are stand-ins (vitest has no WebCodecs) whose packets hold one number, the level of the
 * sound, and whose decoder can be told to give up in the middle, as Safari's and Android's do.
 */
import {
  ALL_FORMATS, AudioSample, BlobSource, BufferTarget, CustomAudioDecoder, CustomAudioEncoder, EncodedAudioPacketSource, EncodedPacket,
  EncodedPacketSink, EncodedVideoPacketSource, Input, Mp4OutputFormat, Output, registerDecoder, registerEncoder,
} from 'mediabunny';
import { beforeEach, describe, expect, it } from 'vitest';
import { addMusic } from '../add-music';

const RATE = 48_000;
const FRAME = 1024;
const packetOf = (level: number) => new Uint8Array(Float32Array.of(level).buffer);
const levelOf = (data: Uint8Array) => new Float32Array(data.slice(0, 4).buffer)[0];

/** Seconds of a track after which its decoder throws; a level in the file picks the track. */
const dies = new Map<number, number>();
beforeEach(() => dies.clear());

registerDecoder(class extends CustomAudioDecoder {
  static override supports() { return true; }
  init() {}
  decode(packet: EncodedPacket) {
    const level = levelOf(packet.data);
    for (const [of, at] of dies) if (Math.abs(level - of) < 1e-3 && packet.timestamp >= at) throw new DOMException('Decoder failure', 'EncodingError');
    this.onSample(new AudioSample({
      data: new Float32Array(FRAME * 2).fill(level), format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: packet.timestamp,
    }));
  }
  flush() {}
  close() {}
});
registerEncoder(class extends CustomAudioEncoder {
  static override supports(codec: string) { return codec === 'aac' || codec === 'opus'; }
  init() {}
  encode(sample: AudioSample) {
    const plane = new Float32Array(sample.numberOfFrames);
    sample.copyTo(plane, { planeIndex: 0, format: 'f32-planar' });
    this.onPacket(new EncodedPacket(packetOf(plane[0]), 'key', sample.timestamp, sample.duration), { decoderConfig: soundConfig(this.codec) });
  }
  flush() {}
  close() {}
});
const soundConfig = (codec: string) => codec === 'opus'
  ? { codec: 'opus', numberOfChannels: 2, sampleRate: RATE }
  : { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: RATE, description: new Uint8Array([0x11, 0x90]) };

const PICTURE = {
  avc: { codec: 'avc1.42c00a', codedWidth: 64, codedHeight: 64, description: new Uint8Array(Buffer.from('0142c00affe100176742c00ad90426c044000003000400000300503c48992001000568cb83cb20', 'hex')) },
  vp9: { codec: 'vp09.00.10.08', codedWidth: 64, codedHeight: 64 },
};

/** An MP4 of `seconds`: ten pictures a second (none without `picture`), sound at a constant `level`. */
async function mp4(seconds: number, level: number, picture?: keyof typeof PICTURE): Promise<File> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = picture && new EncodedVideoPacketSource(picture);
  if (video) output.addVideoTrack(video);
  const audio = new EncodedAudioPacketSource('aac');
  output.addAudioTrack(audio);
  await output.start();
  if (video) {
    for (let i = 0; i < seconds * 10; i++) await video.add(new EncodedPacket(new Uint8Array([0, 0, 0, 1, 0x65]), 'key', i / 10, 0.1), { decoderConfig: PICTURE[picture] });
    video.close();
  }
  for (let t = 0; t < seconds; t += FRAME / RATE) await audio.add(new EncodedPacket(packetOf(level), 'key', t, FRAME / RATE), { decoderConfig: soundConfig('aac') });
  audio.close();
  await output.finalize();
  return new File([target.buffer!], picture ? 'clip.mp4' : 'song.m4a', { type: 'video/mp4' });
}

/** What a result holds: its container, pictures, and the level of its sound at each packet. */
async function inside(blob: Blob) {
  const input = new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  const sound: Array<{ at: number; level: number }> = [];
  if (audio) for await (const p of new EncodedPacketSink(audio).packets()) sound.push({ at: p.timestamp, level: levelOf(p.data) });
  let pictures = 0;
  if (video) for await (const _ of new EncodedPacketSink(video).packets()) pictures++;
  return { mime: await input.getMimeType(), picture: video?.codec, pictures, sound };
}

/** The part of the Web Audio AudioBuffer mediabunny and the tools use. */
class FakeAudioBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  private readonly data: Float32Array[];
  constructor(o: { length: number; sampleRate: number; numberOfChannels: number }) {
    this.length = o.length;
    this.sampleRate = o.sampleRate;
    this.numberOfChannels = o.numberOfChannels;
    this.data = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
  copyToChannel(from: Float32Array, c: number) { this.data[c].set(from); }
  copyFromChannel(to: Float32Array, c: number, at = 0) { to.set(this.data[c].subarray(at, at + to.length)); }
}
Object.assign(globalThis, { AudioBuffer: FakeAudioBuffer });

const CLIP = 0.2, SONG = 0.5;

describe('add music', () => {
  it('an H.264 clip stays MP4; VP9, which iPhone and QuickTime refuse in an MP4, is saved as the WebM it is', async () => {
    const song = await mp4(2, SONG);
    const h264 = await addMusic(await mp4(2, CLIP, 'avc'), song, { musicStart: 0, fadeOut: 0 });
    expect(h264.extension).toBe('mp4');
    expect(await inside(h264.blob)).toMatchObject({ mime: expect.stringContaining('video/mp4'), picture: 'avc', pictures: 20 });
    const vp9 = await addMusic(await mp4(2, CLIP, 'vp9'), song, { musicStart: 0, fadeOut: 0 });
    expect(vp9.extension).toBe('webm');
    expect(vp9.blob.type).toBe('video/webm');
    expect(await inside(vp9.blob)).toMatchObject({ mime: expect.stringContaining('video/webm'), picture: 'vp9', pictures: 20 });
  });
});
