import { readFileSync } from 'node:fs';
import * as mediabunny from 'mediabunny';
import { describe, expect, test, vi } from 'vitest';
import { codecPreference, copyTrimmed, playableAudio } from './encode';
import { PieceSink } from './sink';

describe('which video codec a container should get', () => {
  // Measured on production, 16 Oct 2026: WebM in, "MP4" out, and the MP4 held VP9. Chrome can
  // encode VP9 and mediabunny takes the first codec the browser offers, so the file played in
  // Chrome and nowhere else: not in QuickTime, not in Photos on the iPhone it was made for.
  test('mp4 and mov ask for H.264 first', () => {
    expect(codecPreference('mp4')[0]).toBe('avc');
    expect(codecPreference('mov')[0]).toBe('avc');
  });

  test('webm asks for VP9 first and never H.264', () => {
    expect(codecPreference('webm')[0]).toBe('vp9');
    expect(codecPreference('webm')).not.toContain('avc');
  });

  test('audio containers want no video codec at all', () => {
    expect(codecPreference('mp3')).toEqual([]);
    expect(codecPreference('wav')).toEqual([]);
  });
});

describe('what may be copied without re-encoding', async () => {
  const { copyableCodecs } = await import('./encode');
  test('MP4 copies H.264 and HEVC only; VP9 must be transcoded', () => {
    expect(copyableCodecs('mp4')).toEqual(['avc', 'hevc']);
    expect(copyableCodecs('mp4')).not.toContain('vp9');
  });
  test('WebM copies the WebM codecs and never H.264', () => {
    expect(copyableCodecs('webm')).not.toContain('avc');
    expect(copyableCodecs('webm')).toContain('vp9');
  });
});

describe('what to try after an encode fails', async () => {
  const { nextAttempt, isCodecRefusal } = await import('./encode');
  const hardware = { acceleration: 'prefer-hardware' as const, nudgeStart: false };

  // The exact sentence production logged 30 times in four weeks (Oct 2026).
  const refused = new Error(
    'This specific encoder configuration (avc1.640028, quantizer 22 / 6111000 bps, 1920x1080, ' +
      'hardware acceleration: prefer-hardware) is not supported by this browser',
  );

  test('a refused hardware configuration is retried in software', () => {
    expect(nextAttempt(refused, hardware)).toEqual({ acceleration: 'no-preference', nudgeStart: false });
  });

  test('software refusing too is final, not a loop', () => {
    expect(nextAttempt(refused, { acceleration: 'no-preference', nudgeStart: false })).toBeNull();
  });

  // The sentence as the installed mediabunny writes it, so a reworded release turns this red instead of
  // switching the retry off in silence (1.54 -> 1.66.2 did, 19 Nov to 24 Dec 2026).
  const refusals = [...readFileSync('node_modules/mediabunny/dist/bundles/mediabunny.mjs', 'utf8')
    .matchAll(/`(This specific encoder configuration \([^\n]*)`\n/g)].map((m) => m[1]);
  const worded = (template: string) =>
    new Error(template.replace(/\$\{[^}]*hardwareAcceleration[^}]*\}/, 'prefer-hardware').replace(/\$\{[^}]*\}/g, '1'));

  test('the installed library still words its refusals the way the retry reads them', () => {
    const video = refusals.filter((t) => t.includes('hardware acceleration'));
    expect(video.length).toBeGreaterThan(0);
    for (const t of video) {
      expect(nextAttempt(worded(t), hardware)).toEqual({ acceleration: 'no-preference', nudgeStart: false });
      expect(nextAttempt(worded(t), { acceleration: 'no-preference', nudgeStart: false })).toBeNull();
    }
    // Video or sound, whoever reads the final refusal gets a sentence, not codec strings.
    expect(refusals.length).toBeGreaterThan(video.length);
    for (const t of refusals) expect(isCodecRefusal(worded(t))).toBe(true);
  });

  test('no encoder at all for that size: a cut that changes no pixel is copied instead', () => {
    const software = { acceleration: 'no-preference' as const, nudgeStart: false };
    expect(nextAttempt(refused, software, true)).toEqual({ ...software, copy: true });
  });

  test('a sample rounded below zero starts the file a millisecond in, once', () => {
    const negative = new Error('Timestamps must be non-negative (got -0.0000022675736961463855s).');
    expect(nextAttempt(negative, hardware)).toEqual({ acceleration: 'prefer-hardware', nudgeStart: true });
    expect(nextAttempt(negative, { ...hardware, nudgeStart: true })).toBeNull();
  });

  test('anything else is not retried', () => {
    expect(nextAttempt(new Error('The browser could not decode that video.'), hardware)).toBeNull();
  });
});

describe('the size the capability check asks about', async () => {
  const { outputSize } = await import('./encode');
  test('no box: the source size, made even', () => {
    expect(outputSize({ width: 1920, height: 1081 }, {})).toEqual({ width: 1920, height: 1082 });
  });
  test('a width keeps the aspect', () => {
    expect(outputSize({ width: 1920, height: 1080 }, { width: 1280 })).toEqual({ width: 1280, height: 720 });
  });
  test('a portrait source sized by height', () => {
    expect(outputSize({ width: 1080, height: 1920 }, { height: 1280 })).toEqual({ width: 720, height: 1280 });
  });
  test('no source size, no claim', () => {
    expect(outputSize({ width: 0, height: 0 }, { width: 1280 })).toBeUndefined();
  });
});

describe('a codec that passes the probe and fails on the first frame', async () => {
  const { nextAttempt, canCopyTrim, describeAttempt, isCodecRefusal } = await import('./encode');
  // The exact reason production logged 109 times in 28 days (two people, /ru/tools/video-splitter/).
  const refused = new DOMException('Unsupported configuration. Check isConfigSupported() prior to calling configure().', 'OperationError');
  const hardware = { acceleration: 'prefer-hardware' as const, nudgeStart: false };
  const software = { acceleration: 'no-preference' as const, nudgeStart: false };

  test('the order is hardware, software, copy, then give up', () => {
    const second = nextAttempt(refused, hardware, true);
    expect(second).toEqual(software);
    const third = nextAttempt(refused, second!, true);
    expect(third).toEqual({ ...software, copy: true });
    expect(nextAttempt(refused, third!, true)).toBeNull();
  });

  test('without a copy that fits (resize, bitrate) software is the last try', () => {
    expect(nextAttempt(refused, software, false)).toBeNull();
  });

  test('a decoder dying mid-stream skips the encoder retry and goes to copy', () => {
    const dying = new DOMException('Decoding error.', 'EncodingError');
    expect(nextAttempt(dying, hardware, true)).toEqual({ ...hardware, copy: true });
  });

  test('"Failed to initialize video encode accelerator" is a hardware refusal like the older sentence', () => {
    const accel = new Error('Encoding error. (Failed to initialize video encode accelerator.)');
    expect(nextAttempt(accel, hardware, true)).toEqual(software);
  });

  test("Safari's «Decoder failure» is the same refusal as Chrome's «Decoding error»", () => {
    const safari = new DOMException('Decoder failure', 'EncodingError');
    expect(isCodecRefusal(safari)).toBe(true);
    expect(nextAttempt(safari, hardware, true)).toEqual({ ...hardware, copy: true });
  });

  test('a hardware encoder dying mid-stream is retried once, in software by name', () => {
    const dying = new DOMException('Encoding error.', 'OperationError');
    const next = nextAttempt(dying, hardware, false);
    expect(next).toEqual({ ...hardware, acceleration: 'prefer-software' });
    expect(nextAttempt(dying, next!, false)).toBeNull();
  });

  test('a network error is not a codec problem', () => {
    expect(nextAttempt(new TypeError('network error'), hardware, true)).toBeNull();
    expect(isCodecRefusal(new TypeError('network error'))).toBe(false);
    expect(isCodecRefusal(refused)).toBe(true);
  });

  const aac = (c: string) => c === 'aac';
  const copyable = { videoCodec: 'avc', audioCodec: 'aac', audioSupported: aac };
  test('a plain trim of H.264 + AAC into MP4 can be copied', () => {
    expect(canCopyTrim({ container: 'mp4' }, copyable)).toBe(true);
  });
  test('anything that changes the picture cannot', () => {
    expect(canCopyTrim({ container: 'mp4', width: 1080, height: 1920, fit: 'cover' }, copyable)).toBe(false);
    expect(canCopyTrim({ container: 'mp4', videoBitrate: 1e6 }, copyable)).toBe(false);
    expect(canCopyTrim({ container: 'mp4', mono: true }, copyable)).toBe(false);
  });
  test('VP9 into MP4, or audio the container refuses, cannot', () => {
    expect(canCopyTrim({ container: 'mp4' }, { ...copyable, videoCodec: 'vp9' })).toBe(false);
    expect(canCopyTrim({ container: 'mp4' }, { ...copyable, audioCodec: 'ac3' })).toBe(false);
    expect(canCopyTrim({ container: 'mp4' }, { ...copyable, audioCodec: null })).toBe(true);
  });
  test('audio containers never copy video', () => {
    expect(canCopyTrim({ container: 'mp3' }, copyable)).toBe(false);
  });

  test('the event line names the attempt and the codecs, nothing else', () => {
    expect(describeAttempt({ ...software, copy: true }, { src: 'hvc1.1.6.L120 3840x2160 a=aac', out: 'avc 3840x2160' })).toBe(
      'copy src=hvc1.1.6.L120 3840x2160 a=aac out=avc 3840x2160',
    );
    expect(describeAttempt(hardware, {})).toBe('enc/hw');
  });
});

describe('which sound an MP4 may keep as it is', () => {
  // Tester, 7 Dec 2026: WebM to MP4 kept Vorbis; QuickTime and iPhone played it silent.
  test('mp4 and mov keep AAC and MP3 only', () => {
    for (const c of ['mp4', 'mov'] as const) {
      expect(playableAudio(c, 'aac')).toBe(true);
      expect(playableAudio(c, 'mp3')).toBe(true);
      expect(playableAudio(c, 'opus')).toBe(false);
      expect(playableAudio(c, 'vorbis')).toBe(false);
    }
  });
  test('webm keeps opus', () => expect(playableAudio('webm', 'opus')).toBe(true));
});

/* The copy fallback on a real MP4, written and read back by mediabunny: it needs no WebCodecs. */
const base64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** 320x240 baseline H.264, enough for a header; the pictures themselves are never decoded. */
const SPS = base64('Z0LAHtkBQfsBEAAAAwAQAAADAyDxYuSA'), PPS = base64('aMuMsg==');
const avcC = new Uint8Array([1, SPS[1], SPS[2], SPS[3], 0xff, 0xe1, 0, SPS.length, ...SPS, 1, 0, PPS.length, ...PPS]);
const FPS = 30, SECONDS = 6, AUDIO_FRAME = 1024 / 48_000;

/** Six seconds, a keyframe each second, AAC beside the picture. */
async function clip(metadata: mediabunny.VideoTrackMetadata, pictureBytes = 1000): Promise<File> {
  const { Output, BufferTarget, Mp4OutputFormat, EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket } = mediabunny;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new EncodedVideoPacketSource('avc'), audio = new EncodedAudioPacketSource('aac');
  output.addVideoTrack(video, metadata);
  output.addAudioTrack(audio);
  await output.start();
  for (let i = 0; i < SECONDS * FPS; i++) {
    const key = i % FPS === 0;
    const data = new Uint8Array(4 + pictureBytes);
    data.set([0, pictureBytes >> 16, (pictureBytes >> 8) & 255, pictureBytes & 255, key ? 0x65 : 0x41]);
    await video.add(new EncodedPacket(data, key ? 'key' : 'delta', i / FPS, 1 / FPS), {
      decoderConfig: { codec: 'avc1.42c01e', codedWidth: 320, codedHeight: 240, description: avcC },
    });
  }
  for (let i = 0; i * AUDIO_FRAME < SECONDS; i++) {
    await audio.add(new EncodedPacket(new Uint8Array(200), 'key', i * AUDIO_FRAME, AUDIO_FRAME), {
      decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48_000, description: new Uint8Array([0x11, 0x90]) },
    });
  }
  await output.finalize();
  return new File([target.buffer!], 'clip.mp4', { type: 'video/mp4' });
}

const open = (file: Blob) => new mediabunny.Input({ source: new mediabunny.BlobSource(file), formats: mediabunny.ALL_FORMATS });
const copy = (file: File, onProgress?: (f: number) => void) =>
  copyTrimmed(file, { container: 'mp4', trim: { start: 1, end: 5 }, onProgress }, () => new mediabunny.Mp4OutputFormat(), mediabunny);

describe('a cut copied without decoding', () => {
  test('keeps the turn of a portrait phone clip', async () => {
    const source = await clip({ rotation: 90 });
    expect(await (await open(source).getPrimaryVideoTrack())!.getRotation()).toBe(90);
    const track = await open((await copy(source)).buffer.blob('video/mp4')).getPrimaryVideoTrack();
    expect(await track!.getRotation()).toBe(90);
    expect([await track!.getDisplayWidth(), await track!.getDisplayHeight()]).toEqual([240, 320]);
  });

  test('reaches the file while it is being copied, with all its sound', async () => {
    // 24 MB of picture: the writer hands over 16 MB at a time, once the sound has caught up.
    const source = await clip({}, 200_000);
    const write = vi.spyOn(PieceSink.prototype, 'write');
    let written = 0;
    const { buffer } = await copy(source, (f) => { if (f < 1) written = write.mock.calls.length; });
    write.mockRestore();
    expect(written).toBeGreaterThan(0);
    const audio = await open(buffer.blob('video/mp4')).getPrimaryAudioTrack();
    const packets: number[] = [];
    for await (const p of new mediabunny.EncodedPacketSink(audio!).packets()) packets.push(p.timestamp);
    expect(packets.length).toBeGreaterThan(4 / AUDIO_FRAME - 2);
    expect(packets.at(-1)).toBeGreaterThan(4 - 2 * AUDIO_FRAME);
  });

  test('keeps a mirrored picture mirrored', async () => {
    const track = await open((await copy(await clip({ flip: true }))).buffer.blob('video/mp4')).getPrimaryVideoTrack();
    expect(await track!.getFlip()).toBe(true);
  });
});

describe('a plain trim from the middle of a film', () => {
  test('is a copy from the keyframe before the cut, and says so', async () => {
    const { encodeDetailed } = await import('./encode');
    const source = await clip({});
    const { blob, copiedVideo } = await encodeDetailed(source, { container: 'mp4', trim: { start: 1.5, end: 5 } });
    expect(copiedVideo).toBe(true);
    const track = await open(blob).getPrimaryVideoTrack();
    const packets: number[] = [];
    for await (const p of new mediabunny.EncodedPacketSink(track!).packets()) packets.push(p.timestamp);
    expect(packets[0]).toBeCloseTo(-0.5, 2); // the lead-in stays in the file, before its zero
  });
});
