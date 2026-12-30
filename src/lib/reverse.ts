/**
 * Play a video backwards. The picture is read in short pieces from the end: inside a piece the
 * timestamps ascend, so the decoder reads each packet once, and the piece's frames are written out
 * last-to-first. (A descending list made every frame decode again from its keyframe: a minute was
 * the most that finished in reasonable time.) The sound, if kept, is decoded into one buffer per
 * channel and reversed in place: 5 minutes of stereo at 48 kHz is ~115 MB.
 */
import { requireSound, soundPieces } from './audio-io';
import { cannotDecodeVideoMessage, noSoundEncoderError } from './failure-text';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { noteInput } from './source-facts';

export const REVERSE_LIMIT = 300;
/** Frames held at once: 12 at 1920x1080 is ~100 MB of canvases. */
const PIECE_FRAMES = 12;

/**
 * The frame times of a reversed clip, grouped into pieces that are each read forwards. Concatenating
 * every piece reversed gives `duration - (i + 0.5) / fps` for i = 0..count-1: the result's frame i
 * shows the source at that time.
 */
export function reversePieces(duration: number, fps: number, perPiece = PIECE_FRAMES): number[][] {
  const count = Math.max(1, Math.floor(duration * fps));
  const pieces: number[][] = [];
  for (let start = 0; start < count; start += perPiece) {
    const piece: number[] = [];
    for (let i = Math.min(count, start + perPiece) - 1; i >= start; i--) piece.push(Math.max(0, duration - (i + 0.5) / fps));
    pieces.push(piece);
  }
  return pieces;
}
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export async function reverseVideo(
  file: File,
  keepSound: boolean,
  onProgress?: (fraction: number) => void,
): Promise<{ blob: Blob; duration: number }> {
  const {
    Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, CanvasSink, CanvasSource,
    AudioBufferSource, getFirstEncodableAudioCodec, QUALITY_HIGH,
  } = await loadMediabunny();

  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error('That file has no picture.');
  if (!(await video.canDecode())) throw new Error(cannotDecodeVideoMessage());
  const duration = await input.computeDuration();
  if (duration > REVERSE_LIMIT + 0.5) throw new Error(`Reversing works on clips up to ${REVERSE_LIMIT / 60} minutes; trim this one first.`);

  const stats = await video.computePacketStats(300).catch(() => null);
  const fps = Math.min(30, Math.max(1, Math.round(stats?.averagePacketRate ?? 30)));

  const scale = Math.min(1, 1920 / Math.max(video.displayWidth, video.displayHeight));
  const width = even(video.displayWidth * scale);
  const height = even(video.displayHeight * scale);
  const format = new Mp4OutputFormat();
  const vcodec = await encodableCodec('mp4', { width, height });
  if (!vcodec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');

  const track = keepSound ? await input.getPrimaryAudioTrack() : null;
  const audio = track && { track, file };
  await requireSound(audio);
  const rate = track?.sampleRate ?? 48_000;
  const acodec = audio
    ? await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), { numberOfChannels: 2, sampleRate: rate, bitrate: 192_000 })
    : null;
  if (audio && !acodec) throw noSoundEncoderError();

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  const sink = new PieceSink();
  const output = new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) });
  const vsource = new CanvasSource(canvas, { codec: vcodec, bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(vsource);
  const asource = acodec ? new AudioBufferSource({ codec: acodec, bitrate: 192_000 }) : null;
  if (asource) output.addAudioTrack(asource);
  await output.start();

  const pieces = reversePieces(duration, fps);
  const count = pieces.reduce((n, p) => n + p.length, 0);
  const held = Array.from({ length: PIECE_FRAMES }, () => new OffscreenCanvas(width, height));
  const reader = new CanvasSink(video, { width, height, fit: 'fill', poolSize: 2 });
  let i = 0;
  for (const piece of pieces) {
    // `piece` ascends; frame k of it lands at position piece.length - 1 - k of the output.
    let k = 0;
    for await (const wrapped of reader.canvasesAtTimestamps(piece)) {
      const hold = held[k]!.getContext('2d');
      if (wrapped && hold) hold.drawImage(wrapped.canvas as CanvasImageSource, 0, 0);
      k++;
    }
    for (let j = piece.length - 1; j >= 0; j--) {
      ctx.drawImage(held[j]!, 0, 0);
      await vsource.add(i / fps, 1 / fps);
      i++;
    }
    onProgress?.(Math.min(0.95, (i / count) * (asource ? 0.8 : 0.95)));
  }
  vsource.close();

  if (asource && audio) {
    // Gather the whole sound as stereo at `rate` into one buffer per channel, then reverse in place.
    const cap = Math.ceil((duration + 1) * rate);
    let L = new Float32Array(cap);
    let R = new Float32Array(cap);
    let n = 0;
    for await (const { buffer } of soundPieces(audio, 0, duration)) {
      const m = Math.min(buffer.length, cap - n);
      if (m <= 0) break;
      L.set(buffer.getChannelData(0).subarray(0, m), n);
      R.set(buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1)).subarray(0, m), n);
      n += m;
    }
    // The whole length of the film, not what was decoded: sound that stops early in the source (or whose
    // decoder gave up) starts late in the result, under the pictures it belongs to.
    const whole = n && Math.round(duration * rate);
    L = L.subarray(0, whole).reverse();
    R = R.subarray(0, whole).reverse();
    for (let o = 0; o < L.length; o += rate) {
      const n = Math.min(rate, L.length - o);
      const b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate });
      b.getChannelData(0).set(L.subarray(o, o + n));
      b.getChannelData(1).set(R.subarray(o, o + n));
      await asource.add(b);
    }
    asource.close();
  }
  await output.finalize();
  onProgress?.(1);
  if (!sink.size) throw new Error('Nothing was written.');
  return { blob: sink.blob('video/mp4'), duration: count / fps };
}
