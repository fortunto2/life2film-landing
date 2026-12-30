/**
 * The tools that copy the picture and rewrite the sound, run on real files through the real mediabunny:
 * the codecs are stand-ins (vitest has no WebCodecs) whose packets hold one number, the level of the
 * sound, and whose decoder can be told to give up in the middle, as Safari's and Android's do.
 */
import {
  ALL_FORMATS, AudioSample, BlobSource, BufferTarget, CustomAudioDecoder, CustomAudioEncoder, EncodedAudioPacketSource, EncodedPacket,
  EncodedPacketSink, EncodedVideoPacketSource, Input, InputTrack, Mp4OutputFormat, Output, registerDecoder, registerEncoder, WebMOutputFormat,
} from 'mediabunny';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addMusic } from '../add-music';
import { encode } from '../encode';
import { changeVolume, limit } from '../volume';
import { PieceSink } from '../sink';
import { soundCutShort } from '../sound/cut-short';

const RATE = 48_000;
const FRAME = 1024;
const packetOf = (level: number) => new Uint8Array(Float32Array.of(level).buffer);
const levelOf = (data: Uint8Array) => new Float32Array(data.slice(0, 4).buffer)[0];

/** Seconds of a track after which its decoder throws; a level in the file picks the track. */
const dies = new Map<number, number>();
/** The second after which the decoder of the clip's own sound gives nothing more, and no error. */
let fallsSilent = Infinity;
/** The level of another track it is true of. */
let silentIs: number | null = null;
/** How many decoders it happens to; the ones after them read everything. */
let silentDecoders = Infinity;
beforeEach(() => { dies.clear(); fallsSilent = Infinity; silentIs = null; silentDecoders = Infinity; });

registerDecoder(class extends CustomAudioDecoder {
  static override supports() { return true; }
  private fails?: boolean;
  init() {}
  decode(packet: EncodedPacket) {
    const level = levelOf(packet.data);
    for (const [of, at] of dies) if (Math.abs(level - of) < 1e-3 && packet.timestamp >= at) throw new DOMException('Decoder failure', 'EncodingError');
    if (packet.timestamp >= fallsSilent && Math.abs(level - (silentIs ?? CLIP)) < 1e-3 && (this.fails ??= silentDecoders-- > 0)) return;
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
    for (let i = 0; i < plane.length; i += FRAME) {
      this.onPacket(new EncodedPacket(packetOf(plane[i]), 'key', sample.timestamp + i / RATE, Math.min(FRAME, plane.length - i) / RATE), { decoderConfig: soundConfig(this.codec) });
    }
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

/** A second soundtrack: its level, whether it comes before the main one, and the seconds it is heard at. */
interface Commentary { level: number; first?: boolean; at?: (t: number) => boolean; third?: number /* the level of one more, whole */ }
afterEach(() => { vi.restoreAllMocks(); });

/** An MP4 (a WebM when the picture is VP9 and there is a commentary) of `seconds`: ten pictures a second (none without `picture`), sound at a constant `level`. */
async function mp4(seconds: number, level: number, picture?: keyof typeof PICTURE, hole?: [number, number] /* its sound left out between two seconds */, commentary?: Commentary): Promise<File> {
  const target = new BufferTarget();
  const webm = picture === 'vp9' && !!commentary, codec = webm ? 'opus' : 'aac';
  const output = new Output({ format: webm ? new WebMOutputFormat() : new Mp4OutputFormat(), target });
  const video = picture && new EncodedVideoPacketSource(picture);
  if (video) output.addVideoTrack(video);
  const audio = new EncodedAudioPacketSource(codec);
  const second = !commentary ? null : new EncodedAudioPacketSource(codec);
  if (second && commentary?.first) output.addAudioTrack(second, { disposition: { default: false } });
  output.addAudioTrack(audio);
  if (second && !commentary?.first) output.addAudioTrack(second);
  const third = commentary?.third ? new EncodedAudioPacketSource(codec) : null;
  if (third) output.addAudioTrack(third);
  await output.start();
  if (video) {
    for (let i = 0; i < seconds * 10; i++) await video.add(new EncodedPacket(new Uint8Array([0, 0, 0, 1, 0x65]), 'key', i / 10, 0.1), { decoderConfig: PICTURE[picture] });
    video.close();
  }
  for (let t = 0; t < seconds; t += FRAME / RATE) if (!hole || t < hole[0] || t >= hole[1]) await audio.add(new EncodedPacket(packetOf(level), 'key', t, FRAME / RATE), { decoderConfig: soundConfig(codec) });
  audio.close();
  if (second) {
    for (let t = 0; t < seconds; t += FRAME / RATE) if (commentary!.at?.(t) ?? true) await second.add(new EncodedPacket(packetOf(commentary!.level), 'key', t, FRAME / RATE), { decoderConfig: soundConfig(codec) });
    second.close();
  }
  if (third) {
    for (let t = 0; t < seconds; t += FRAME / RATE) await third.add(new EncodedPacket(packetOf(commentary!.third!), 'key', t, FRAME / RATE), { decoderConfig: soundConfig(codec) });
    third.close();
  }
  await output.finalize();
  return new File([target.buffer!], webm ? 'clip.webm' : picture ? 'clip.mp4' : 'song.m4a', { type: webm ? 'video/webm' : 'video/mp4' });
}

/** What a result holds: its container, pictures, and the level of its sound in each packet with the second it ends at. */
async function inside(blob: Blob) {
  const input = new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  const sound: Array<{ until: number; level: number }> = [];
  if (audio) for await (const p of new EncodedPacketSink(audio).packets()) sound.push({ until: p.timestamp + p.duration, level: levelOf(p.data) });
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
/** What decodeAudioData reads: a level for the whole of a sound, or nothing. */
let otherDoor: { level: number; seconds: number } | null = null;
beforeEach(() => { otherDoor = null; });
/** Lays its sources out by the second; everything here is 48 kHz. */
class FakeContext {
  destination = {};
  private readonly nodes: Array<{ buffer: FakeAudioBuffer | null; when: number; offset: number }> = [];
  constructor(private readonly channels: number, private readonly length: number) {}
  async decodeAudioData() {
    if (!otherDoor) throw new DOMException('Decoding failed', 'EncodingError');
    const b = new FakeAudioBuffer({ length: otherDoor.seconds * RATE, numberOfChannels: 2, sampleRate: RATE });
    for (const c of [0, 1]) b.getChannelData(c).fill(otherDoor.level);
    return b;
  }
  createBufferSource() {
    const node = { buffer: null as FakeAudioBuffer | null, when: 0, offset: 0, connect() {}, start(when = 0, offset = 0) { node.when = when; node.offset = offset; } };
    this.nodes.push(node);
    return node;
  }
  async startRendering() {
    const out = new FakeAudioBuffer({ length: this.length, numberOfChannels: this.channels, sampleRate: RATE });
    for (const { buffer, when, offset } of this.nodes) for (let c = 0; c < this.channels; c++) {
      const from = buffer!.getChannelData(c).subarray(Math.round(offset * RATE)), to = out.getChannelData(c), at = Math.round(when * RATE);
      for (let i = 0; i < from.length && at + i < to.length; i++) to[at + i] += from[i];
    }
    return out;
  }
}
Object.assign(globalThis, { AudioBuffer: FakeAudioBuffer, OfflineAudioContext: FakeContext });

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

  it('music whose decoder gives up part-way is kept to that point, and the clip’s own sound goes on', async () => {
    dies.set(SONG, 1);
    const r = await addMusic(await mp4(2, CLIP, 'avc'), await mp4(3, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 1 });
    expect(r.covered).toBeGreaterThan(0.9);
    expect(r.covered).toBeLessThan(1.1);
    const { pictures, sound } = await inside(r.blob);
    expect(pictures).toBe(20);
    expect(sound[10].level).toBeCloseTo(SONG + CLIP, 3);
    expect(sound.at(-1)!.level).toBeCloseTo(CLIP, 3);
    expect(sound.at(-1)!.until).toBeGreaterThan(0.95);
  });

  it('the clip’s own sound that ends early is refused, and nothing is lost when another decoder reads it', async () => {
    dies.set(CLIP, 0.5);
    const clip = await mp4(2, CLIP, 'avc');
    await expect(addMusic(clip, await mp4(3, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 1 })).rejects.toThrow(/^clip\.mp4.*silent/);
    otherDoor = { level: CLIP, seconds: 2 };
    const { sound } = await inside((await addMusic(clip, await mp4(3, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 1 })).blob);
    for (const { level, until } of sound) if (until < 2) expect(level).toBeCloseTo(SONG + CLIP, 3);
  });

  it('of a clip under a second too: most of its sound is not a clipped end', async () => {
    dies.set(CLIP, 0.1);
    await expect(addMusic(await mp4(0.8, CLIP, 'avc'), await mp4(3, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 1 })).rejects.toThrow(/^clip\.mp4.*silent/);
  });

  it.each([
    ['most of a short song is lost', 1, 1, 0.6, true],
    ['the last moment of a long one is clipped', 10, 10, 9.2, false],
    ['the song is shorter than the film', 3, 1, Infinity, true],
    ['the song is shorter than the film, and clipped', 5, 4, 3.8, true],
    ['the song is whole', 2, 3, Infinity, false],
  ] as const)('says that the music ends early or keeps quiet: %s', async (_case, film, song, dead, short) => {
    dies.set(SONG, dead);
    expect((await addMusic(await mp4(film, CLIP, 'avc'), await mp4(song, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 0 })).short).toBe(short);
  });

  it('keeps quiet too when the decoder clips the last moment and says nothing', async () => {
    fallsSilent = 9.2; silentIs = SONG;
    expect((await addMusic(await mp4(10, CLIP, 'avc'), await mp4(10, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 0 })).short).toBe(false);
  });

  it('sound that comes late is measured by its own length, not by the silence before it', async () => {
    dies.set(CLIP, 2.3);
    await expect(addMusic(await mp4(3, CLIP, 'avc', [0, 2.2]), await mp4(3, SONG), { musicStart: 0, fadeOut: 0, keepOwn: 1 })).rejects.toThrow(/^clip\.mp4.*silent/);
  });

  it('a start past the end of the song is refused, not saved without music', async () => {
    await expect(addMusic(await mp4(2, CLIP, 'avc'), await mp4(3, SONG), { musicStart: 60, fadeOut: 0 })).rejects.toThrow(/shorter than the start/);
  });

  it('a start inside a pause longer than the film is refused, not saved without music', async () => {
    await expect(addMusic(await mp4(1, CLIP, 'avc'), await mp4(5, SONG, undefined, [1, 4]), { musicStart: 2, fadeOut: 0 })).rejects.toThrow(/^song\.m4a.*no music/);
  });

  it('a hole in the music stays a hole, with the clip’s own sound under it', async () => {
    const r = await addMusic(await mp4(3, CLIP, 'avc'), await mp4(3, SONG, undefined, [1, 2]), { musicStart: 0, fadeOut: 0, keepOwn: 1 });
    const { sound } = await inside(r.blob);
    const at = (t: number) => sound.find((s) => s.until > t)!.level;
    expect(at(0.5)).toBeCloseTo(SONG + CLIP, 3);
    expect(at(1.5)).toBeCloseTo(CLIP, 3);
    expect(at(2.5)).toBeCloseTo(SONG + CLIP, 3);
  });

  it('music that gives no sound at all is a failure, not a clip saved without it', async () => {
    dies.set(SONG, 0);
    await expect(addMusic(await mp4(2, CLIP, 'avc'), await mp4(3, SONG), { musicStart: 0, fadeOut: 0 })).rejects.toThrow(/^song\.m4a.*no music/);
  });
});

describe('volume', () => {
  it('rewrites the whole sound of a healthy clip', async () => {
    const { pictures, sound } = await inside((await changeVolume(await mp4(2, CLIP, 'avc'), 2)).blob);
    expect(pictures).toBe(20);
    expect(sound.at(-1)!.until).toBeGreaterThan(1.9);
    for (const { level } of sound) expect(level).toBeCloseTo(CLIP * 2, 3);
  });

  it.each([0, 1])('a decoder that says nothing after second %s is noticed: the rest is read another way, or the film is refused or told', async (second) => {
    fallsSilent = second;
    otherDoor = { level: CLIP, seconds: 3 };
    const { sound } = await inside((await changeVolume(await mp4(3, CLIP, 'avc'), 2)).blob);
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    otherDoor = null;
    const without = changeVolume(await mp4(3, CLIP, 'avc'), 2);
    if (second) expect(Math.abs((await without).soundEndsAt! - 1)).toBeLessThan(0.1);
    else await expect(without).rejects.toThrow(/clip\.mp4.*silent/);
  });

  it('a clip under a second that lost most of its sound says so', async () => {
    fallsSilent = 0.1;
    expect((await changeVolume(await mp4(0.8, CLIP, 'avc'), 2)).soundEndsAt).toBeLessThan(0.2);
  });

  it.each(['says nothing', 'throws'])('sound that comes late and is mostly lost says so, when the decoder %s', async (how) => {
    if (how === 'throws') dies.set(CLIP, 2.3); else fallsSilent = 2.3;
    expect((await changeVolume(await mp4(3, CLIP, 'avc', [0, 2.2]), 2)).soundEndsAt).toBeCloseTo(2.3, 0);
  });

  it('a second soundtrack read whole does not cover for the first that was not', async () => {
    fallsSilent = 1;
    const r = await changeVolume(await mp4(3, CLIP, 'avc', undefined, { level: 0.4 }), 2);
    expect(Math.abs(r.soundEndsAt! - 1)).toBeLessThan(0.1);
  });

  it('a decoder that gives up part-way hands over to the other one, and the whole sound is louder', async () => {
    dies.set(CLIP, 1);
    otherDoor = { level: CLIP, seconds: 3 };
    const r = await changeVolume(await mp4(3, CLIP, 'avc'), 2);
    const { sound } = await inside(r.blob);
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    for (const { level } of sound) expect(level).toBeCloseTo(CLIP * 2, 2);
    expect(r.soundEndsAt).toBeUndefined();
  });

  it('a decoder that gives up part-way costs the rest of the sound, not the film', async () => {
    dies.set(CLIP, 1);
    for (const gain of [2, 'auto'] as const) {
      const done: number[] = [];
      const r = await changeVolume(await mp4(3, CLIP, 'avc'), gain, (f) => done.push(f));
      expect(Math.abs(r.soundEndsAt! - 1)).toBeLessThan(0.1);
      const { pictures, sound } = await inside(r.blob);
      expect(pictures).toBe(30);
      expect(sound.at(-1)!.until).toBeGreaterThan(0.9);
      expect(sound.at(-1)!.until).toBeLessThanOrEqual(1);
      for (const { level } of sound) expect(level).toBeCloseTo(gain === 2 ? CLIP * 2 : limit(0.97), 2);
      expect(done.at(-1)).toBe(1);
    }
  });

  it('a song with no picture is saved up to that point too', async () => {
    dies.set(SONG, 1);
    const progress: number[] = [];
    const r = await changeVolume(await mp4(3, SONG), 0.5, (f) => progress.push(f));
    const { pictures, sound } = await inside(r.blob);
    expect(pictures).toBe(0);
    expect(sound.at(-1)!.until).toBeGreaterThan(0.9);
    expect(sound[0].level).toBeCloseTo(SONG / 2, 3);
    expect(progress.every((f) => f >= 0 && f <= 1)).toBe(true);
  });

  it('a decoder that gives nothing fails, as there is no sound to change', async () => {
    dies.set(CLIP, 0);
    await expect(changeVolume(await mp4(2, CLIP, 'avc'), 2)).rejects.toThrow('Decoder failure');
  });
});

it.each(['volume', 'converter'])('a language of two letters is no reason to lose the film: %s', async (tool) => {
  vi.spyOn(InputTrack.prototype, 'getLanguageCode').mockResolvedValue('en');
  fallsSilent = 1; otherDoor = { level: CLIP, seconds: 3 };
  const film = await mp4(3, CLIP, 'avc');
  const blob = tool === 'volume' ? (await changeVolume(film, 1)).blob : await encode(film, { container: 'mp4', audioBitrate: 96_000 });
  expect((await inside(blob)).sound.at(-1)!.until).toBeGreaterThan(2.9);
});

describe('volume of a film with two soundtracks', () => {
  const tracksOf = (blob: Blob) => new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS }).getAudioTracks();

  it.each([false, true])('a main sound read the second way stays the main one, and the commentary stays (commentary first: %s)', async (first) => {
    fallsSilent = 1; otherDoor = { level: CLIP, seconds: 3 };
    const { blob } = await changeVolume(await mp4(3, CLIP, 'avc', undefined, { level: 0.4, first }), 0.5);
    const { sound } = await inside(blob);
    expect(sound[0].level).toBeCloseTo(CLIP / 2, 2);
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    const tracks = await tracksOf(blob);
    expect(tracks).toHaveLength(2);
    expect(await tracks[1].computeDuration()).toBeGreaterThan(2.9);
  });

  it.each([false, true])('a commentary whose decoder dies does not cost the film its main sound (nothing of it read by then: %s)', async (early) => {
    dies.set(0.4, 1);
    if (early) { fallsSilent = 0; silentDecoders = 1; }
    const { blob } = await changeVolume(await mp4(3, CLIP, 'avc', undefined, { level: 0.4 }), 0.5);
    const { sound } = await inside(blob);
    expect(sound[0].level).toBeCloseTo(CLIP / 2, 2);
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
  });
});

describe('compress and convert', () => {
  it.each(['mp4', 'wav'] as const)('a decoder that ends early and says nothing: %s is read another way, or refused', async (container) => {
    fallsSilent = 1;
    const film = await mp4(3, CLIP, 'avc');
    const run = () => encode(film, { container, audioBitrate: 96_000 });
    await expect(run()).rejects.toThrow(/sound/);
    otherDoor = { level: CLIP, seconds: 3 };
    expect((await inside(await run())).sound.at(-1)!.until).toBeGreaterThan(2.9);
  });

  it('sound that comes late and is mostly lost is refused', async () => {
    fallsSilent = 2.3;
    await expect(encode(await mp4(3, CLIP, 'avc', [0, 2.2]), { container: 'mp4', audioBitrate: 96_000 })).rejects.toThrow(/sound/);
  });

  it.each([[0, false], [1, false], [0, true], [1, true]])('a second soundtrack does not cover for the first, silent from second %s (commentary first: %s)', async (second, before) => {
    fallsSilent = second;
    const film = await mp4(3, CLIP, 'avc', undefined, { level: 0.4, first: before });
    const run = () => encode(film, { container: 'mp4', audioBitrate: 96_000 });
    await expect(run()).rejects.toThrow(/sound/);
  });

  it.each([undefined, { level: 0.4 }, { level: 0.4, first: true }])('a decoder that says nothing once, and reads the file the next time, leaves no silent film (commentary: %o)', async (commentary) => {
    fallsSilent = 0; silentDecoders = 1;
    const { sound } = await inside(await encode(await mp4(3, CLIP, 'avc', undefined, commentary), { container: 'mp4', audioBitrate: 96_000 }));
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    expect(sound[0].level).toBeCloseTo(CLIP, 2);
  });

  it.each([false, true])('a main sound read the second way stays the main one, and the commentary stays (commentary first: %s)', async (first) => {
    fallsSilent = 1; otherDoor = { level: CLIP, seconds: 3 };
    const blob = await encode(await mp4(3, CLIP, 'avc', undefined, { level: 0.4, first }), { container: 'mp4', audioBitrate: 96_000 });
    const { sound } = await inside(blob);
    expect(sound[0].level).toBeCloseTo(CLIP, 2);
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    const tracks = await new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS }).getAudioTracks();
    expect(tracks).toHaveLength(2);
    expect(await tracks[1].computeDuration()).toBeGreaterThan(2.9);
  });

  it.each([[1, true], [3, false]])('a big film refused for its lost sound is off the disk before the next one is written: %s s of 3', async (seconds, refused) => {
    const removed = () => new Promise<void>((done) => setTimeout(() => { gone = true; done(); }, 5));
    let gone = false;
    const written = await mp4(seconds, CLIP, 'avc');
    const sink = new PieceSink({ spillAt: 1, openDisk: async () => ({ write: async () => {}, close: async () => written, remove: removed }) });
    const writer = sink.stream().getWriter();
    await writer.write({ data: new Uint8Array(await written.arrayBuffer()), position: 0 });
    await writer.close();
    const input = new Input({ source: new BlobSource(await mp4(3, CLIP, 'avc'), { useStreamReader: false }), formats: ALL_FORMATS });
    const source = (await input.getPrimaryAudioTrack())!;
    expect(await soundCutShort(sink.blob('video/mp4'), source, [source], 0)).toBe(refused);
    expect(gone).toBe(refused);
  });

  it.each([0.4, 0])('a healthy film keeps both its soundtracks, the second at level %s', async (level) => {
    const blob = await encode(await mp4(3, CLIP, 'avc', undefined, { level }), { container: 'mp4', audioBitrate: 96_000 });
    const input = new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS });
    expect(await input.getAudioTracks()).toHaveLength(2);
  });

  it('a second soundtrack of a moment is no loss of the first, and stays', async () => {
    const film = await mp4(3, CLIP, 'avc', undefined, { level: 0.4, first: true, at: (t) => t < 0.01 });
    // its one packet is 21 ms: 16 of it are left after the cut
    const blob = await encode(film, { container: 'mp4', audioBitrate: 96_000, trim: { start: 0.005, end: 3 } });
    expect(await new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS }).getAudioTracks()).toHaveLength(2);
  });

  it.each(['mp4', 'webm'] as const)('a commentary whose decoder says nothing does not cost the film its main sound: %s', async (container) => {
    fallsSilent = 0; silentIs = 0.4;
    const { sound } = await inside(await encode(await mp4(3, CLIP, 'vp9', undefined, { level: 0.4 }), { container, audioBitrate: 96_000 }));
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    expect(sound[0].level).toBeCloseTo(CLIP, 2);
  });

  it.each([[true, 'webm'], [false, 'webm'], [true, 'mp4']] as const)('a commentary whose decoder says nothing once does not cost the film its main sound (commentary first: %s, %s)', async (first, container) => {
    fallsSilent = 0; silentIs = 0.4; silentDecoders = 1;
    const { sound } = await inside(await encode(await mp4(3, CLIP, 'vp9', undefined, { level: 0.4, first }), { container, audioBitrate: 96_000 }));
    expect(sound.at(-1)!.until).toBeGreaterThan(2.9);
    expect(sound[0].level).toBeCloseTo(CLIP, 2);
  });

  it.each([undefined, { start: 1, end: 3 }])('a silent commentary costs neither the main sound nor a third one (cut: %o)', async (trim) => {
    fallsSilent = 0; silentIs = 0.4;
    const run = async () => encode(await mp4(4, CLIP, 'vp9', undefined, { level: 0.4, third: 0.3 }), { container: 'webm', audioBitrate: 96_000, trim });
    const blob = await run();
    const { sound } = await inside(blob);
    expect(sound[0].level).toBeCloseTo(CLIP, 2);
    expect(sound.at(-1)!.until).toBeGreaterThan(trim ? 1.9 : 3.9);
    expect(await new Input({ source: new BlobSource(blob, { useStreamReader: false }), formats: ALL_FORMATS }).getAudioTracks()).toHaveLength(2);
    silentIs = null; fallsSilent = trim ? 1.5 : 1; // and the main one's loss is still seen
    dies.clear();
    await expect(run()).rejects.toThrow(/sound/);
  });

  it('a cut that copies the sound copies it also when a commentary begins later', async () => {
    dies.set(CLIP, 0); // nothing may decode it
    const film = await mp4(4, CLIP, 'avc', undefined, { level: 0.4, at: (t) => t > 3 });
    const { sound } = await inside(await encode(film, { container: 'mp4', trim: { start: 0, end: 2 } }));
    expect(sound.at(-1)!.until).toBeGreaterThan(1.9);
  });

  it('a commentary of a moment at the end of the cut is not taken for the main sound', async () => {
    fallsSilent = 0;
    const film = await mp4(3, CLIP, 'avc', undefined, { level: 0.4, at: (t) => t > 1.98 });
    await expect(encode(film, { container: 'mp4', audioBitrate: 96_000, trim: { start: 0, end: 2 } })).rejects.toThrow(/sound/);
  });

  it('a commentary that is quiet inside the cut is not a lost one', async () => {
    const film = await mp4(8, CLIP, 'vp9', undefined, { level: 0.4, at: (t) => t < 2 || t > 6 });
    const { sound } = await inside(await encode(film, { container: 'webm', audioBitrate: 96_000, trim: { start: 3, end: 5 } }));
    expect(sound.at(-1)!.until).toBeGreaterThan(1.9);
  });

  it('a short clip that lost most of its sound is refused by the second way too', async () => {
    fallsSilent = 0.1;
    await expect(encode(await mp4(3, CLIP, 'avc'), { container: 'mp4', trim: { start: 0, end: 0.8 }, audioBitrate: 96_000 })).rejects.toThrow(/sound/);
  });

  it('a sound file is made of the film’s own soundtrack, not of the commentary before it', async () => {
    const wav = await encode(await mp4(3, CLIP, 'avc', undefined, { level: 0.4, first: true }), { container: 'wav' });
    const samples = new Int16Array(await wav.slice(-200).arrayBuffer());
    expect(samples[0] / 32_768).toBeCloseTo(CLIP, 2);
  });
});
