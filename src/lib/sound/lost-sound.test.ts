/** The converter, the compressor and the trimmer on films whose sound or picture this browser cannot read. Node has no AudioDecoder, like Safari before 26. */
import { BufferSource, BufferTarget, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, EncodedVideoPacketSource, Input, ALL_FORMATS, Mp4OutputFormat, Output } from 'mediabunny';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as encodeLib from '../encode';
import { encode } from '../encode';
import * as extractLib from '../audio-tools/extract-sound';
import type { PieceSink } from '../sink';
import { addMusic } from '../add-music';
import { CANNOT_DECODE_VIDEO, cannotDecodeVideoError, DECODE_HINTS, NO_SOUND_ENCODER, SONG_LOST, SOUND_LOST, soundLostError } from '../failure-text';
import { toolFailedProps } from '../track';
import { changeVolume } from '../volume';
import { languages } from '../../i18n';

async function film(sound: 'aac' | 'opus', seconds = 1, lateCommentary = false, picture: 'avc' | 'vp9' = 'avc'): Promise<File> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new EncodedVideoPacketSource(picture);
  const audio = new EncodedAudioPacketSource(sound);
  output.addVideoTrack(video);
  output.addAudioTrack(audio);
  const second = lateCommentary ? new EncodedAudioPacketSource(sound) : null;
  if (second) output.addAudioTrack(second, { disposition: { default: false } });
  await output.start();
  const avcC = new Uint8Array([1, 0x42, 0, 0x1e, 0xff, 0xe1, 0, 4, 0x67, 0x42, 0, 0x1e, 1, 0, 2, 0x68, 0xce]);
  const idr = new Uint8Array([0, 0, 0, 2, 0x65, 0x88]);
  await video.add(new EncodedPacket(idr, 'key', 0, 1), { decoderConfig: { codedWidth: 64, codedHeight: 64, ...(picture === 'avc' ? { codec: 'avc1.42001e', description: avcC } : { codec: 'vp09.00.10.08' }) } });
  const config = sound === 'aac'
    ? { codec: 'mp4a.40.2', description: new Uint8Array([0x11, 0x90]) }
    : { codec: 'opus', description: new Uint8Array([...new TextEncoder().encode('OpusHead'), 1, 2, 0x38, 1, 0x80, 0xbb, 0, 0, 0, 0, 0]) };
  for (let t = 1; t < seconds; t++) await video.add(new EncodedPacket(idr, 'key', t, 1));
  await audio.add(new EncodedPacket(new Uint8Array([7, 7, 7, 7]), 'key', 0, 1), { decoderConfig: { numberOfChannels: 2, sampleRate: 48_000, ...config } });
  await second?.add(new EncodedPacket(new Uint8Array([9, 9, 9, 9]), 'key', seconds - 1, 1), { decoderConfig: { numberOfChannels: 2, sampleRate: 48_000, ...config } });
  await output.finalize();
  return new File([target.buffer!], 'Anna.mp4', { type: 'video/mp4' });
}

const soundOf = async (blob: Blob) => {
  const track = await new Input({ source: new BufferSource(await blob.arrayBuffer()), formats: ALL_FORMATS }).getPrimaryAudioTrack();
  return track && [...(await new EncodedPacketSink(track).getFirstPacket())!.data];
};

beforeEach(() => {
  vi.stubGlobal('OfflineAudioContext', class { async decodeAudioData() { throw new DOMException('Decoding failed', 'EncodingError'); } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('a film whose sound cannot be decoded here', () => {
  it('keeps the sound as it is when a bitrate was asked for (the compressor and the trimmer always do)', async () => {
    expect(await soundOf(await encode(await film('aac'), { container: 'mp4', audioBitrate: 128_000 }))).toEqual([7, 7, 7, 7]);
    expect(await soundOf(await encode(await film('aac'), { container: 'mov', mono: true }))).toEqual([7, 7, 7, 7]);
  });

  it('is refused by name when the sound cannot be copied either, and the name stays out of analytics', async () => {
    const file = await film('opus');
    const error = await encode(file, { container: 'mp4' }).catch((e: unknown) => e) as Error;
    expect(error.message).toBe(SOUND_LOST.en.replace('{name}', 'Anna.mp4'));
    expect(JSON.stringify(toolFailedProps('run', error, file))).not.toContain('Anna');
  });

  it('is copied also when a commentary has nothing in the part asked for', async () => {
    const blob = await encode(await film('aac', 4, true), { container: 'mp4', audioBitrate: 128_000, trim: { start: 0, end: 1 } });
    expect(await soundOf(blob)).toEqual([7, 7, 7, 7]);
  });

  it('is saved when the part asked for has no sound to lose', async () => {
    const file = await film('opus', 4);
    vi.stubGlobal('VideoEncoder', undefined);
    const cut = (start: number) => encode(file, { container: 'mp4', trim: { start, end: start + 1 } });
    await expect(cut(0)).rejects.toThrow(/silent/);
    expect(await soundOf(await cut(2))).toBeNull();
  });

  it('is saved so also when the converter leaves the sound out by itself (WebM)', async () => {
    const file = await film('aac', 4, false, 'vp9');
    const cut = (start: number) => encode(file, { container: 'webm', trim: { start, end: start + 1 } });
    await expect(cut(0)).rejects.toThrow(/silent/);
    expect(await soundOf(await cut(2))).toBeNull();
  });

  it('is still converted when the person asked for no sound', async () => {
    expect(await soundOf(await encode(await film('opus'), { container: 'mp4', discardAudio: true }))).toBeNull();
  });
});

vi.mock('../encode', { spy: true });
vi.mock('../audio-tools/extract-sound', { spy: true });

describe('a film whose picture has no codec here (MPEG-4 Part 2, Motion JPEG)', () => {
  const strange = async () => {
    const bytes = new Uint8Array(await (await film('aac')).arrayBuffer());
    const at = new TextDecoder('latin1').decode(bytes).indexOf('avc1', 60);
    bytes.set(new TextEncoder().encode('mp4v'), at);
    return new File([bytes], 'old.mp4', { type: 'video/mp4' });
  };
  it('is refused, not saved as sound alone', async () => {
    await expect(encode(await strange(), { container: 'mp4' })).rejects.toThrow(/cannot decode that video/);
  });
  it('is refused by the volume booster too', async () => {
    const conversion = { isValid: true, discardedTracks: [{ track: { id: 1 }, reason: 'unknown_source_codec' }], execute: async () => {} };
    vi.spyOn(encodeLib, 'loadMediabunny').mockResolvedValueOnce({
      ALL_FORMATS: [], BlobSource: class {}, Output: class {}, StreamTarget: class {}, Mp4OutputFormat: class {},
      Input: class {
        getPrimaryVideoTrack = async () => ({ id: 1 });
        getPrimaryAudioTrack = async () => ({ id: 2, canDecode: async () => true });
        getMimeType = async () => 'video/mp4';
      },
      Conversion: { init: async () => conversion },
    } as never);
    await expect(changeVolume(new File(['x'], 'old.mp4'), 2)).rejects.toThrow(/cannot decode that video/);
  });
});

describe('MP3 out of a file whose sound decoder stops midway (canDecode said yes)', () => {
  const stopping = () => {
    vi.stubGlobal('EncodedAudioChunk', class {});
    vi.stubGlobal('AudioDecoder', class {
      static isConfigSupported = async () => ({ supported: true });
      state = 'unconfigured'; decodeQueueSize = 0;
      constructor(private o: { error: (e: unknown) => void }) {}
      configure() { this.state = 'configured'; }
      decode() { queueMicrotask(() => { this.state = 'closed'; this.o.error(new DOMException('Decoding error.', 'EncodingError')); }); }
      async flush() { throw new DOMException('Decoding error.', 'EncodingError'); }
      close() { this.state = 'closed'; }
      reset() {}
    });
  };
  it('is read whole through the browser\u2019s other decoder', async () => {
    stopping();
    vi.spyOn(extractLib, 'extractSound').mockResolvedValueOnce({ size: 3, blob: () => new Blob(['mp3']) } as unknown as PieceSink);
    expect((await encode(await film('aac'), { container: 'wav' })).size).toBe(3);
  });
  it('is refused when no decoder reads all of it', async () => {
    stopping();
    await expect(encode(await film('aac'), { container: 'wav' })).rejects.toThrow(/^This browser cannot process that video/);
  });
});

describe('Add Music', () => {
  it('refuses to drop the film\u2019s own sound the person asked to keep', async () => {
    vi.stubGlobal('AudioDecoder', class { static isConfigSupported = async ({ codec }: { codec: string }) => ({ supported: codec !== 'opus' }); });
    const music = new File([await film('aac')], 'song.mp4', { type: 'video/mp4' });
    await expect(addMusic(await film('opus'), music, { musicStart: 0, fadeOut: 0, keepOwn: 1 })).rejects.toThrow(/^Anna\.mp4.*silent/);
  });
});

describe('the refusals', () => {
  it('are counted in English, whatever the page speaks', () => {
    vi.stubGlobal('document', { documentElement: { lang: 'ar' } });
    const video = cannotDecodeVideoError(), sound = soundLostError({ name: 'Anna.mp4' }) as Error;
    expect(video.message).toContain(CANNOT_DECODE_VIDEO.ar);
    expect(toolFailedProps('run', video).reason).toContain(CANNOT_DECODE_VIDEO.en);
    expect(toolFailedProps('run', sound).reason).toMatch(/this browser cannot read the sound/);
    expect(JSON.stringify(toolFailedProps('run', sound))).not.toContain('Anna');
  });
  it('exist in every language, name the file once, and say that nothing was saved', () => {
    const langs = Object.keys(languages).sort();
    for (const texts of [SOUND_LOST, SONG_LOST]) {
      expect(Object.keys(texts).sort()).toEqual(langs);
      for (const text of Object.values(texts)) expect(text.split('{name}')).toHaveLength(2);
    }
    for (const table of [NO_SOUND_ENCODER, CANNOT_DECODE_VIDEO, ...Object.values(DECODE_HINTS)]) {
      expect(Object.keys(table).sort()).toEqual(langs);
      expect(new Set(Object.values(table)).size).toBe(langs.length);
    }
    expect(new Set(Object.values(SOUND_LOST)).size).toBe(langs.length);
  });
  it('are in the language of the page', () => {
    vi.stubGlobal('document', { documentElement: { lang: 'ru' } });
    expect((soundLostError({ name: '$&.mp4' }) as Error).message).toBe(SOUND_LOST.ru.replace('{name}', () => '$&.mp4'));
  });
});
