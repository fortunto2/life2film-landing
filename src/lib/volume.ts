/**
 * Make a video (or audio file) louder or quieter. The picture is copied packet for packet; only the
 * sound is decoded, multiplied, and re-encoded. Above full scale a soft limiter bends the peaks
 * instead of clipping them, so "4x" on a quiet phone clip does not crackle.
 */
import type { AudioSample } from 'mediabunny';
import { PieceSink } from './sink';
import { decodedUntilFailure } from './audio-io';
import { isFileLost, loadMediabunny } from './encode';
import { cannotDecodeVideoMessage } from './failure-text';
import { noteInput } from './source-facts';

/** `auto` raises the loudest peak to just under full scale (at most 8x). */
export type Gain = number | 'auto';

/** Soft knee at 0.8: linear below, tanh-shaped above, never past 1. */
export function limit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  return Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
}

export async function changeVolume(
  file: File,
  gain: Gain,
  onProgress?: (fraction: number) => void,
): Promise<{ blob: Blob; ext: string; factor: number }> {
  const { Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, WebMOutputFormat, Conversion, AudioSample, AudioBufferSink, AudioSampleSink, AudioSampleSource, getFirstEncodableAudioCodec } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const audio = await input.getPrimaryAudioTrack();
  if (!audio) throw new Error('That file has no sound to make louder.');
  if (!(await audio.canDecode())) throw new Error('This browser cannot decode that sound. Chrome or Edge usually can.');

  let factor = typeof gain === 'number' ? gain : 1;
  if (gain === 'auto') {
    let peak = 0;
    for await (const { buffer } of decodedUntilFailure(new AudioBufferSink(audio).buffers())) {
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const d = buffer.getChannelData(c);
        for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
      }
    }
    factor = peak > 0 ? Math.min(8, 0.97 / peak) : 1;
    onProgress?.(0.3);
  }

  const webm = /webm$/i.test(file.name) || (await input.getMimeType()).includes('webm');
  const fresh = () => {
    const sink = new PieceSink();
    const format = webm ? new WebMOutputFormat() : new Mp4OutputFormat();
    return { sink, format, output: new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) }) };
  };
  let heard = false;
  const louder = (sample: AudioSample) => {
    heard = true;
    const n = sample.numberOfFrames;
    const ch = sample.numberOfChannels;
    const data = new Float32Array(n * ch);
    for (let c = 0; c < ch; c++) {
      const plane = data.subarray(c * n, (c + 1) * n);
      sample.copyTo(plane, { planeIndex: c, format: 'f32-planar' });
      for (let i = 0; i < n; i++) plane[i] = limit(plane[i] * factor);
    }
    return new AudioSample({ data, format: 'f32-planar', numberOfChannels: ch, sampleRate: sample.sampleRate, timestamp: sample.timestamp });
  };
  const base = gain === 'auto' ? 0.3 : 0;
  const progress = (p: number) => onProgress?.(base + p * (1 - base));

  let { sink, format, output } = fresh();
  const conversion = await Conversion.init({ input, output, audio: { process: louder } });
  if (!conversion.isValid) throw new Error('This file cannot be rewritten in this browser.');
  // Valid with the sound alone: MPEG-4 Part 2 and Motion JPEG have no codec here, and the film came out without its picture.
  const picture = await input.getPrimaryVideoTrack();
  if (picture && conversion.discardedTracks.some(({ track }) => track.id === picture.id)) throw new Error(cannotDecodeVideoMessage());
  conversion.onProgress = progress;
  try {
    await conversion.execute();
  } catch (error) {
    if (!heard || isFileLost(error)) throw error;
    // The decoder gave up part-way (see `decodedUntilFailure`), which ends a Conversion. Once more, with
    // the sound fed by hand up to that point; the picture is copied again, whole.
    ({ sink, format, output } = fresh());
    const codec = await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), { numberOfChannels: 2, sampleRate: 48_000, bitrate: 192_000 });
    if (!codec) throw error;
    const start = Math.max(0, await input.getFirstTimestamp());
    const again = await Conversion.init({ input, output, composable: true, trim: { start }, audio: { discard: true } });
    again.onProgress = progress;
    const source = new AudioSampleSource({ codec, bitrate: 192_000, transform: { numberOfChannels: 2, sampleRate: 48_000, process: louder } });
    output.addAudioTrack(source);
    await output.start();
    for await (const sample of decodedUntilFailure(new AudioSampleSink(audio).samples(start))) {
      const at = sample.timestamp - start;
      if (at >= 0) {
        // In step with the picture, so neither waits whole in memory for the other.
        await again.execute({ until: at });
        sample.setTimestamp(at);
        await source.add(sample);
      }
      sample.close();
    }
    source.close();
    await again.execute();
    await output.finalize();
  }
  if (!sink.size) throw new Error('Nothing was written.');
  return { blob: sink.blob(webm ? 'video/webm' : 'video/mp4'), ext: webm ? 'webm' : 'mp4', factor };
}
