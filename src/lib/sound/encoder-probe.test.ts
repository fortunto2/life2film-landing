/**
 * Before it encodes sound, mediabunny encodes a click and decodes it back to learn the encoder's delay. On some
 * Android phones that decoder refuses («EncodingError: Decoding error.»), and until 1.66.7 the probe's error ended
 * the whole render, and the person read that the video decoder had stopped. 12 Android people had that text in
 * the 40 days to 2 Jan 2027, on border, fade, snow, montage, split screen and audio-to-video. The probe
 * may fail; the sound must still be written.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { AudioSample, AudioSampleSource, BufferTarget, Mp4OutputFormat, Output } from 'mediabunny';

afterEach(() => vi.unstubAllGlobals());

it('writes the sound when the phone cannot decode the encoder probe', async () => {
  let probed = 0;
  class Chunk {
    type = 'key';
    duration = 21_333;
    byteLength = 4;
    constructor(public timestamp: number) {}
    copyTo(to: Uint8Array) { to.set([1, 2, 3, 4]); }
  }
  class Encoder {
    static isConfigSupported = async (config: object) => ({ supported: true, config });
    state = 'unconfigured';
    encodeQueueSize = 0;
    constructor(private on: { output: (chunk: object, meta: object) => void }) {}
    configure() { this.state = 'configured'; }
    encode(data: { timestamp: number }) {
      this.on.output(
        new Chunk(data.timestamp),
        { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 1, sampleRate: 48_000, description: new Uint8Array([0x11, 0x88]) } },
      );
    }
    async flush() {}
    close() { this.state = 'closed'; }
    addEventListener() {}
  }
  class Decoder {
    static isConfigSupported = async (config: object) => ({ supported: true, config });
    state = 'unconfigured';
    constructor(private on: { error: (error: Error) => void }) {}
    configure() { this.state = 'configured'; }
    decode() { probed++; this.on.error(new DOMException('Decoding error.', 'EncodingError')); }
    async flush() { throw new DOMException('Decoding error.', 'EncodingError'); }
    close() { this.state = 'closed'; }
  }
  class Data {
    timestamp: number;
    constructor(init: { timestamp: number }) { this.timestamp = init.timestamp; }
    close() {}
  }
  vi.stubGlobal('AudioEncoder', Encoder);
  vi.stubGlobal('AudioDecoder', Decoder);
  vi.stubGlobal('AudioData', Data);
  vi.stubGlobal('EncodedAudioChunk', Chunk);
  vi.stubGlobal('EncodedVideoChunk', class {});
  vi.spyOn(console, 'error').mockImplementation(() => {});

  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const source = new AudioSampleSource({ codec: 'aac', bitrate: 128_000 });
  output.addAudioTrack(source);
  await output.start();
  await source.add(new AudioSample({ data: new Float32Array(1024), format: 'f32-planar', numberOfChannels: 1, sampleRate: 48_000, timestamp: 0 }));
  source.close();
  await output.finalize();

  expect(probed).toBeGreaterThan(0);
  expect(output.target.buffer!.byteLength).toBeGreaterThan(100);
});
