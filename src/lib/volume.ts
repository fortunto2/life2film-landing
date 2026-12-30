/**
 * Make a video (or audio file) louder or quieter. The picture is copied packet for packet; only the
 * sound is decoded, multiplied, and re-encoded. Above full scale a soft limiter bends the peaks
 * instead of clipping them, so "4x" on a quiet phone clip does not crackle.
 */
import type { AudioSample, InputTrack } from 'mediabunny';
import { discardResult, PieceSink } from './sink';
import { forgivenTail, hasPackets, soundPieces, type Stereo } from './audio-io';
import { isFileLost, loadMediabunny } from './encode';
import { cannotDecodeVideoError, noSoundEncoderError, soundLostError } from './failure-text';
import { soundCodec } from './sound/sound-codec';
import { soundEnd, type SoundEnd } from './sound/sound-end';
import { gaplessFrom } from './sound/timed';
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
): Promise<{ blob: Blob; ext: string; factor: number } & SoundEnd> {
  const { Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, WebMOutputFormat, Conversion, AudioSample, AudioSampleSource } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const audio = await input.getPrimaryAudioTrack();
  if (!audio) throw new Error('That file has no sound to make louder.');
  if (!(await audio.canDecode())) throw soundLostError(file);

  let factor = typeof gain === 'number' ? gain : 1;
  if (gain === 'auto') {
    let peak = 0;
    for await (const { buffer } of soundPieces({ track: audio, file })) {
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
    return { sink, output: new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) }) };
  };
  let stopped: Stereo['stopped'];
  /** The second of the film its sound was read to; before that, nothing was. */
  let heard = -1;
  /** Whether any soundtrack gave anything: then a film can be saved without the decoder that died. */
  let any = false;
  const louder = (sample: AudioSample) => {
    any = true;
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

  let { sink, output } = fresh();
  const codec = await soundCodec(webm ? 'webm' : 'mp4');
  const loud = (track: InputTrack) => ({
    codec,
    process: (sample: AudioSample) => {
      if (track.id === audio.id) heard = Math.max(heard, sample.timestamp + sample.duration);
      return louder(sample);
    },
  });
  const conversion = await Conversion.init({ input, output, audio: loud });
  if (!conversion.isValid && !conversion.discardedTracks.length) throw new Error('This file cannot be rewritten in this browser.');
  // Valid with the sound alone: MPEG-4 Part 2 and Motion JPEG have no codec here, and the film came out without its picture.
  const picture = await input.getPrimaryVideoTrack();
  const dropped = (id?: number) => conversion.discardedTracks.some(({ track }) => track.id === id);
  if (dropped(picture?.id)) throw cannotDecodeVideoError();
  // And with the picture alone, when no encoder takes the sound.
  if (dropped(audio.id)) throw noSoundEncoderError();
  conversion.onProgress = progress;
  const first = Math.max(0, await input.getFirstTimestamp()), length = (await audio.computeDuration()) - first;
  /** The film again, its main sound fed by hand, the other soundtracks through the conversion or left out. */
  const byHand = async (others: boolean) => {
    ({ sink, output } = fresh());
    stopped = undefined;
    const source = new AudioSampleSource({ codec, bitrate: 192_000, transform: { numberOfChannels: 2, sampleRate: 48_000, process: louder } });
    // Before the conversion adds its own: the main sound stays ahead of a commentary.
    output.addAudioTrack(source, { languageCode: await audio.getLanguageCode(), disposition: await audio.getDisposition() });
    const again = await Conversion.init({
      input, output, composable: true, trim: { start: first },
      audio: (track) => (others && track.id !== audio.id ? loud(track) : { discard: true }),
    });
    again.onProgress = progress;
    await output.start();
    try {
      for await (const { buffer, timestamp } of gaplessFrom(soundPieces({ track: audio, file }, first, Infinity, (stop) => { stopped = { ...stop, at: stop.at - first }; }), first)) {
        // In step with the picture, so neither waits whole in memory for the other.
        await again.execute({ until: timestamp });
        for (const sample of AudioSample.fromAudioBuffer(buffer, timestamp)) { try { await source.add(sample); } finally { sample.close(); } }
      }
      source.close();
      await again.execute();
      await output.finalize();
    } catch (failed) {
      await again.cancel().catch(() => {});
      await output.cancel().catch(() => {});
      throw failed;
    }
  };
  // A decoder may end early and say nothing.
  const quiet = new Error('the decoder ended before the sound did');
  try {
    await conversion.execute();
    if ((heard < 0 || length - heard > await forgivenTail(audio, first, Infinity)) && await hasPackets(audio, first + Math.max(0, heard), Infinity)) throw quiet;
  } catch (error) {
    if ((!any && error !== quiet) || isFileLost(error)) throw error;
    // The decoder gave up part-way (see `decodedUntilFailure`), which ends a Conversion. Once more, with
    // the sound fed by hand, the rest of it read another way; the picture is copied again, whole.
    const type = webm ? 'video/webm' : 'video/mp4';
    if (error === quiet) await discardResult(sink.blob(type)); // a big one lies on the disk, where the next needs the room
    try {
      await byHand(true);
    } catch (failed) {
      // The decoder that died may be the commentary's: the film keeps its main sound.
      if (isFileLost(failed) || (await input.getAudioTracks()).length < 2) throw failed;
      await byHand(false);
    }
  }
  if (!sink.size) throw new Error('Nothing was written.');
  return { blob: sink.blob(webm ? 'video/webm' : 'video/mp4'), ext: webm ? 'webm' : 'mp4', factor, ...soundEnd(stopped, length) };
}
