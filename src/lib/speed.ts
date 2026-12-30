/**
 * Play a video faster or slower: every frame keeps its picture and gets a new time (t / speed), so
 * nothing is invented or blended; slow motion shows each frame longer. Sound is either dropped or
 * resampled with the picture (pitch moves with speed, like a tape), through OfflineAudioContext.
 */
import { RATE, requireSound, soundPieces, type Stereo } from './audio-io';
import { cannotDecodeVideoError, noSoundEncoderError, renderTwice, type Acceleration } from './failure-text';
import { soundEnd, type SoundEnd } from './sound/sound-end';
import { gapless, soundAhead, type Piece } from './sound/timed';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { noteInput } from './source-facts';

export interface SpeedResult extends SoundEnd {
  blob: Blob;
  duration: number;
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Seconds of sound resampled at once. One context per decoded packet was ~26,000 of them for 10 minutes of sound. */
const BLOCK_S = 20;

/**
 * Decoded sound as 48 kHz stereo at `speed`, in blocks to lay end to end. A block's length comes from the
 * running total, so rounding does not add up over a film. `decoded` is `soundPieces`: it ends where the decoder gave up,
 * and a piece keeps its own second of the film (`gapless`).
 */
export async function* soundBlocks(decoded: AsyncIterable<Piece>, speed = 1): AsyncGenerator<AudioBuffer> {
  let batch: AudioBuffer[] = [];
  let length = 0;
  let seconds = 0;
  const block = async (): Promise<AudioBuffer> => {
    const { sampleRate, numberOfChannels } = batch[0];
    const whole = new AudioBuffer({ length, numberOfChannels, sampleRate });
    for (let c = 0; c < numberOfChannels; c++) {
      let o = 0;
      for (const b of batch) { whole.getChannelData(c).set(b.getChannelData(c), o); o += b.length; }
    }
    const start = Math.round(seconds * RATE);
    seconds += length / sampleRate / speed;
    batch = [];
    length = 0;
    if (sampleRate === RATE && numberOfChannels === 2 && speed === 1) return whole;
    const ctx = new OfflineAudioContext(2, Math.max(1, Math.round(seconds * RATE) - start), RATE);
    const node = ctx.createBufferSource();
    node.buffer = whole;
    node.playbackRate.value = speed;
    node.connect(ctx.destination);
    node.start();
    return ctx.startRendering();
  };
  for await (const buffer of gapless(decoded)) {
    const first = batch[0];
    if (first && (first.sampleRate !== buffer.sampleRate || first.numberOfChannels !== buffer.numberOfChannels)) yield await block();
    batch.push(buffer);
    length += buffer.length;
    if (length >= BLOCK_S * buffer.sampleRate) yield await block();
  }
  if (batch.length) yield await block();
}

export const changeSpeed = (file: File, speed: number, keepSound: boolean, onProgress?: (fraction: number) => void): Promise<SpeedResult> =>
  renderTwice(onProgress, (acceleration, show) => speedOnce(file, speed, keepSound, acceleration, show));

async function speedOnce(file: File, speed: number, keepSound: boolean, acceleration: Acceleration, onProgress: (fraction: number) => void): Promise<SpeedResult> {
  const {
    Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, CanvasSink, CanvasSource,
    AudioBufferSource, getFirstEncodableAudioCodec, QUALITY_HIGH,
  } = await loadMediabunny();

  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error('That file has no picture.');
  if (!(await video.canDecode())) throw cannotDecodeVideoError();
  const track = keepSound ? await input.getPrimaryAudioTrack() : null;
  const audio = track && { track, file };
  await requireSound(audio);
  const duration = await input.computeDuration();
  const out = duration / speed;

  const scale = Math.min(1, 1920 / Math.max(video.displayWidth, video.displayHeight));
  const width = even(video.displayWidth * scale);
  const height = even(video.displayHeight * scale);
  const format = new Mp4OutputFormat();
  const vcodec = await encodableCodec('mp4', { width, height });
  if (!vcodec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');

  const acodec = audio
    ? await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), { numberOfChannels: 2, sampleRate: RATE, bitrate: 192_000 })
    : null;
  if (audio && !acodec) throw noSoundEncoderError();

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  // Written in pieces, not one ArrayBuffer: Chrome refuses a single buffer past ~2 GB (see sink.ts).
  const sink = new PieceSink();
  const output = new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) });
  const vsource = new CanvasSource(canvas, { codec: vcodec, bitrate: QUALITY_HIGH, keyFrameInterval: 2, hardwareAcceleration: acceleration });
  output.addVideoTrack(vsource);
  const asource = acodec ? new AudioBufferSource({ codec: acodec, bitrate: 192_000 }) : null;
  if (asource) output.addAudioTrack(asource);
  await output.start();

  let stopped: Stereo['stopped'];
  const sound = asource && audio && soundAhead(soundBlocks(soundPieces(audio, 0, Infinity, (error, at) => { stopped = { error, at: at / speed }; }), speed), asource);
  try {
    // At high speed most frames would land on top of each other: keep at most 60 per output second.
    let lastOut = -Infinity;
    for await (const { canvas: frame, timestamp, duration: d } of new CanvasSink(video, { width, height, fit: 'fill', poolSize: 2 }).canvases()) {
      const t = Math.max(0, timestamp) / speed;
      if (t - lastOut < 1 / 60 - 1e-6) continue;
      ctx.drawImage(frame as CanvasImageSource, 0, 0);
      await sound?.until(t);
      await vsource.add(t, Math.max(1 / 60, d / speed));
      lastOut = t;
      onProgress(Math.min(0.95, timestamp / duration));
    }
    vsource.close();
    await sound?.until(Infinity);
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally { await sound?.stop(); }
  onProgress(1);

  if (!sink.size) throw new Error('Nothing was written.');
  return { blob: sink.blob('video/mp4'), duration: out, ...soundEnd(stopped, out) };
}
