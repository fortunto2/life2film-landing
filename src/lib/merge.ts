/**
 * Join several videos into one, in the order given.
 *
 * Clips from different phones rarely share a codec configuration, so packets cannot simply be
 * concatenated: every frame is decoded, fitted into the first clip's frame (letterboxed when the
 * shape differs) and encoded once. Sound is carried at 48 kHz in stereo; where a clip has none, or its
 * decoder gives up, silence fills the clip's own length, so picture and sound stay together.
 */
import { RATE, requireSound, soundPieces } from './audio-io';
import { noSoundEncoderError } from './failure-text';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { soundBlocks } from './speed';

export interface MergeResult {
  blob: Blob;
  width: number;
  height: number;
  duration: number;
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** An error whose text names a file: `fileNames` is what track.ts takes out before the failure is counted. */
const about = (file: File, message: (name: string) => string) => Object.assign(new Error(message(file.name)), { fileNames: [file.name] });

export async function mergeVideos(files: File[], onProgress?: (fraction: number) => void): Promise<MergeResult> {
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
      if (!(await video.canDecode())) throw about(files[i], (name) => `This browser cannot decode ${name} (${video.codec ?? 'unknown codec'}).`);
      const track = await input.getPrimaryAudioTrack();
      const audio = track && { track, file: files[i] };
      await requireSound(audio);
      return { video, audio, duration: await input.computeDuration() };
    }),
  );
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
  const vsource = new CanvasSource(canvas, { codec: vcodec, bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(vsource);
  const asource = acodec ? new AudioBufferSource({ codec: acodec, bitrate: 192_000 }) : null;
  if (asource) output.addAudioTrack(asource);
  await output.start();

  let offset = 0;
  /** Samples of sound in the film so far. */
  let written = 0;
  for (const clip of clips) {
    // Picture.
    const frames = new CanvasSink(clip.video, { width, height, fit: 'contain', poolSize: 2 });
    for await (const { canvas: frame, timestamp, duration } of frames.canvases(0, clip.duration)) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(frame as CanvasImageSource, 0, 0);
      const t = Math.max(0, timestamp);
      await vsource.add(offset + t, Math.min(duration, Math.max(0.001, clip.duration - t)));
      onProgress?.(Math.min(0.99, (offset + t) / total));
    }
    // Sound, or silence of the clip's length.
    if (asource) {
      const end = Math.round((offset + clip.duration) * RATE);
      if (clip.audio) {
        for await (const block of soundBlocks(soundPieces(clip.audio, 0, clip.duration))) {
          const room = end - written;
          if (room <= 0) break;
          let b = block;
          if (b.length > room) {
            b = new AudioBuffer({ length: room, numberOfChannels: 2, sampleRate: RATE });
            for (let c = 0; c < 2; c++) b.getChannelData(c).set(block.getChannelData(c).subarray(0, room));
          }
          await asource.add(b);
          written += b.length;
        }
      }
      while (written < end) {
        const b = new AudioBuffer({ length: Math.min(RATE, end - written), numberOfChannels: 2, sampleRate: RATE });
        await asource.add(b);
        written += b.length;
      }
    }
    offset += clip.duration;
  }
  vsource.close();
  asource?.close();
  await output.finalize();
  onProgress?.(1);

  if (!sink.size) throw new Error('Nothing was written.');
  return { blob: sink.blob('video/mp4'), width, height, duration: total };
}
