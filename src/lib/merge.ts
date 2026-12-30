/**
 * Join several videos into one, in the order given.
 *
 * Clips from different phones rarely share a codec configuration, so packets cannot simply be
 * concatenated: every frame is decoded, fitted into the first clip's frame (letterboxed when the
 * shape differs) and encoded once. Sound is carried at 48 kHz in stereo; where a clip has none, or its
 * decoder gives up, silence fills the clip's own length, so picture and sound stay together.
 */
import { RATE, releaseSound, requireSound, soundPieces, type Sound } from './audio-io';
import { cannotDecodeVideoError, noSoundEncoderError, renderTwice, type Acceleration } from './failure-text';
import { soundEnd } from './sound/sound-end';
import { slice, soundAhead } from './sound/timed';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { soundBlocks } from './speed';

export interface MergeResult {
  blob: Blob;
  width: number;
  height: number;
  duration: number;
  /** The films whose decoder gave up on the sound, and at which of their own seconds; silent from there to their end. */
  soundEnds: { film: number; soundEndsAt: number }[];
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** An error whose text names a file: `fileNames` is what track.ts takes out before the failure is counted. */
const about = (file: File, message: (name: string) => string) => Object.assign(new Error(message(file.name)), { fileNames: [file.name] });

/** The sound of the whole film: each clip's own, cut or filled with silence to the clip's length. */
async function* filmSound(clips: { audio: Sound | null; duration: number }[], ends: MergeResult['soundEnds']): AsyncGenerator<AudioBuffer> {
  let offset = 0;
  /** Samples of sound in the film so far. */
  let written = 0;
  for (const [film, { audio, duration }] of clips.entries()) {
    offset += duration;
    const end = Math.round(offset * RATE);
    const onStop = (error: unknown, at: number) => {
      const { soundEndsAt } = soundEnd({ error, at }, duration);
      if (soundEndsAt !== undefined) ends.push({ film, soundEndsAt });
    };
    if (audio) {
      for await (const block of soundBlocks(soundPieces(audio, 0, duration, onStop))) {
        const room = end - written;
        if (room <= 0) break;
        const b = block.length > room ? slice(block, 0, room) : block;
        written += b.length;
        yield b;
      }
    }
    releaseSound(audio);
    while (written < end) {
      const b = new AudioBuffer({ length: Math.min(RATE, end - written), numberOfChannels: 2, sampleRate: RATE });
      written += b.length;
      yield b;
    }
  }
}

export const mergeVideos = (files: File[], onProgress?: (fraction: number) => void): Promise<MergeResult> =>
  renderTwice(onProgress, (acceleration, show) => mergeOnce(files, acceleration, show));

async function mergeOnce(files: File[], acceleration: Acceleration, onProgress: (fraction: number) => void): Promise<MergeResult> {
  const mb = await loadMediabunny();
  const {
    Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, CanvasSink, CanvasSource,
    AudioBufferSource, getFirstEncodableAudioCodec, QUALITY_HIGH,
  } = mb;

  const inputs = files.map((f) => new Input({ source: new BlobSource(f), formats: ALL_FORMATS }));
  const clips = await Promise.all(
    inputs.map(async (input, i) => {
      const video = await input.getPrimaryVideoTrack();
      if (!video) throw about(files[i], (name) => `${name} has no picture.`);
      if (!(await video.canDecode())) throw cannotDecodeVideoError(files[i]);
      const track = await input.getPrimaryAudioTrack();
      const audio = track && { track, file: files[i] };
      return { video, audio, duration: await input.computeDuration() };
    }),
  );
  // One film at a time, none kept: where the whole sound has to be decoded to know, ten films would fill the memory.
  // Decoded again for the film: a minute there is less than a long render that ends in a refusal.
  for (const { audio } of clips) { await requireSound(audio); releaseSound(audio); }
  const total = clips.reduce((s, c) => s + c.duration, 0);

  // The first clip decides the frame, its long edge capped at 1920.
  const first = clips[0].video;
  const scale = Math.min(1, 1920 / Math.max(first.displayWidth, first.displayHeight));
  const width = even(first.displayWidth * scale);
  const height = even(first.displayHeight * scale);

  const format = new Mp4OutputFormat();
  const vcodec = await encodableCodec('mp4', { width, height });
  if (!vcodec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');
  const acodec = clips.some((c) => c.audio)
    ? await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), { numberOfChannels: 2, sampleRate: RATE, bitrate: 192_000 })
    : null;
  if (!acodec && clips.some((c) => c.audio)) throw noSoundEncoderError();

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

  const soundEnds: MergeResult['soundEnds'] = [];
  const sound = asource && soundAhead(filmSound(clips, soundEnds), asource);
  try {
    let offset = 0;
    for (const clip of clips) {
      const frames = new CanvasSink(clip.video, { width, height, fit: 'contain', poolSize: 2 });
      for await (const { canvas: frame, timestamp, duration } of frames.canvases(0, clip.duration)) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(frame as CanvasImageSource, 0, 0);
        const t = Math.max(0, timestamp);
        await sound?.until(offset + t);
        await vsource.add(offset + t, Math.min(duration, Math.max(0.001, clip.duration - t)));
        onProgress(Math.min(0.99, (offset + t) / total));
      }
      offset += clip.duration;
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
  return { blob: sink.blob('video/mp4'), width, height, duration: total, soundEnds };
}
