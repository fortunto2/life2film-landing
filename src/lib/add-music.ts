/**
 * Put a music track under a video: the picture is copied packet for packet, the music is decoded,
 * cut to the video's length from a chosen offset, faded out at the end, and encoded to AAC (or
 * whatever audio codec the browser can encode for the container). The video's own sound is dropped,
 * or kept under the music at `keepOwn` (and carried on alone where the music runs out).
 */
import { PieceSink } from './sink';
import { copyableCodecs, loadMediabunny } from './encode';
import { AudioPuller, mixInto, type PcmChunk } from './audio-mix';
import { decodedUntilFailure } from './audio-io';
import { noteInput } from './source-facts';

async function* ownBuffers(wrapped: AsyncIterable<{ buffer: AudioBuffer }>): AsyncGenerator<PcmChunk> {
  for await (const { buffer } of decodedUntilFailure(wrapped)) yield buffer;
}

export interface AddMusicOptions {
  /** Seconds into the music where the film's sound begins. */
  musicStart: number;
  /** Seconds of fade-out at the end; 0 for none. */
  fadeOut: number;
  /** Level of the video's own sound under the music, 0 (dropped) to 1 (as recorded). */
  keepOwn?: number;
  onProgress?: (fraction: number) => void;
}

export interface AddMusicResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  /** Seconds of the video with music under it (shorter than the video when the music runs out). */
  covered: number;
  /** The video's own sound was mixed in (false when asked but the video has none or it cannot be decoded). */
  keptOwn: boolean;
  duration: number;
}

export async function addMusic(video: File, music: File, options: AddMusicOptions): Promise<AddMusicResult> {
  const mb = await loadMediabunny();
  const {
    Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, WebMOutputFormat,
    EncodedPacketSink, EncodedVideoPacketSource, AudioBufferSink, AudioBufferSource, getFirstEncodableAudioCodec,
  } = mb;

  const vin = new Input({ source: new BlobSource(video), formats: ALL_FORMATS });
  noteInput(vin);
  const min = new Input({ source: new BlobSource(music), formats: ALL_FORMATS });
  const vtrack = await vin.getPrimaryVideoTrack();
  if (!vtrack) throw new Error('That video file has no picture.');
  const atrack = await min.getPrimaryAudioTrack();
  if (!atrack) throw new Error('That music file has no sound.');
  const cannotDecode = `This browser cannot decode ${atrack.codec ?? 'that audio'}. Try MP3 or M4A.`;
  if (!(await atrack.canDecode())) throw new Error(cannotDecode);

  const duration = await vin.computeDuration();
  const vcodec = vtrack.codec;
  if (!vcodec) throw new Error('The video codec is not one this tool can copy.');
  // The picture is copied, so its codec picks the container: VP8, VP9 and AV1 go into WebM (an MP4 with
  // them does not play on iPhone or in QuickTime), H.264 and HEVC into MP4, which plays everywhere.
  const webm = copyableCodecs('webm').includes(vcodec);
  const format = webm ? new WebMOutputFormat() : new Mp4OutputFormat();
  const acodec = await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), {
    numberOfChannels: Math.min(2, atrack.numberOfChannels),
    sampleRate: atrack.sampleRate,
    bitrate: 192_000,
  });
  if (!acodec) throw new Error('This browser cannot encode audio for this file. Chrome or Edge usually can.');

  // Written in pieces, not one ArrayBuffer: Chrome refuses a single buffer past ~2 GB (see sink.ts).
  const sink = new PieceSink();
  const output = new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) });
  const vsource = new EncodedVideoPacketSource(vcodec);
  output.addVideoTrack(vsource, { rotation: vtrack.rotation });
  const asource = new AudioBufferSource({ codec: acodec, bitrate: 192_000 });
  output.addAudioTrack(asource);
  await output.start();

  // Picture: copied as is, so quality and length are untouched.
  const decoderConfig = (await vtrack.getDecoderConfig()) ?? undefined;
  let first = true;
  for await (const packet of new EncodedPacketSink(vtrack).packets()) {
    await vsource.add(packet, first && decoderConfig ? { decoderConfig } : undefined);
    first = false;
    options.onProgress?.(Math.min(0.5, (packet.timestamp / duration) * 0.5));
  }
  vsource.close();

  // The video's own sound, read alongside the music at the music's rate.
  const keep = Math.max(0, Math.min(1, options.keepOwn ?? 0));
  const vaudio = keep > 0 ? await vin.getPrimaryAudioTrack() : null;
  const keptOwn = !!vaudio && (await vaudio.canDecode());
  const outChannels = Math.min(2, atrack.numberOfChannels);
  const own = keptOwn && vaudio
    ? new AudioPuller(ownBuffers(new AudioBufferSink(vaudio).buffers(0, duration)), atrack.sampleRate, outChannels)
    : null;
  const fade = (dst: Float32Array, startAt: number, rate: number) => {
    if (options.fadeOut <= 0) return;
    for (let i = 0; i < dst.length; i++) {
      const left = duration - (startAt + i / rate);
      if (left < options.fadeOut) dst[i] *= Math.max(0, left / options.fadeOut);
    }
  };

  // Sound: the music from `musicStart`, as long as the video, faded out at the end.
  const from = Math.max(0, options.musicStart);
  const until = from + duration;
  let covered = 0;
  for await (const { buffer, timestamp } of decodedUntilFailure(new AudioBufferSink(atrack).buffers(from, until))) {
    const local = timestamp - from;
    if (local + buffer.duration <= 0) continue;
    const end = Math.min(buffer.duration, duration - local);
    if (end <= 0) break;
    const frames = Math.max(1, Math.floor(end * buffer.sampleRate));
    const channels = outChannels;
    const out = new AudioBuffer({ length: frames, numberOfChannels: channels, sampleRate: buffer.sampleRate });
    const ownPart = own ? await own.pull(frames) : null;
    for (let c = 0; c < channels; c++) {
      const src = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)).subarray(0, frames);
      const dst = out.getChannelData(c);
      dst.set(src);
      if (ownPart) mixInto(dst, ownPart[c], keep);
      fade(dst, local, buffer.sampleRate);
    }
    await asource.add(out);
    covered = Math.max(covered, local + end);
    options.onProgress?.(0.5 + Math.min(0.5, (covered / duration) * 0.5));
  }
  // A decoder that gives up part-way leaves the music it gave; one that gives none leaves nothing to add.
  if (!covered && from < (await atrack.computeDuration())) throw new Error(cannotDecode);
  // The music ran out: the video's own sound goes on alone to the end.
  if (own && covered < duration - 0.01) {
    const rate = atrack.sampleRate;
    let at = covered;
    while (at < duration - 0.5 / rate) {
      const frames = Math.max(1, Math.min(rate, Math.round((duration - at) * rate)));
      const part = await own.pull(frames);
      const out = new AudioBuffer({ length: frames, numberOfChannels: outChannels, sampleRate: rate });
      for (let c = 0; c < outChannels; c++) {
        const dst = out.getChannelData(c);
        mixInto(dst, part[c], keep);
        fade(dst, at, rate);
      }
      await asource.add(out);
      at += frames / rate;
      options.onProgress?.(0.5 + Math.min(0.5, (at / duration) * 0.5));
    }
  }
  asource.close();
  await output.finalize();

  if (!sink.size) throw new Error('Nothing was written.');
  return {
    blob: sink.blob(webm ? 'video/webm' : 'video/mp4'),
    extension: webm ? 'webm' : 'mp4',
    covered,
    duration,
    keptOwn,
  };
}
