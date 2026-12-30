/**
 * Fit a video into another shape without cutting anything off: the whole frame sits in the middle and
 * the empty bands are filled with a blurred, darkened, enlarged copy of the same frame, the way phones
 * show a horizontal clip in a vertical feed. Sound: `mp4Sound`. In the browser.
 */
import type { AudioSample, Conversion, Input, InputTrack } from 'mediabunny';
import { cannotDecodeVideoError, renderTwice, soundLostError, type Acceleration } from './failure-text';
import { drawFiltered } from './decode/canvas-filter';
import { executeCanvas, type Frame } from './decode/convert-canvas';
import { discardResult, PieceSink } from './sink';
import { endedEarly } from './sound/cut-short';
import { loadMediabunny, encodableCodec, playableAudio } from './encode';
import { fitFactor, frameScale, scaled } from './frame-size';
import { noteInput } from './source-facts';

export type Shape = '9:16' | '1:1' | '4:5' | '16:9';
export const SHAPES: Record<Shape, [number, number]> = { '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '16:9': [1920, 1080] };

export interface Rect { x: number; y: number; w: number; h: number }

/** The source scaled to fit entirely inside the target, centred. */
export function fitInside(sw: number, sh: number, tw: number, th: number): Rect {
  const s = Math.min(tw / sw, th / sh);
  return { x: (tw - sw * s) / 2, y: (th - sh * s) / 2, w: sw * s, h: sh * s };
}

/** The source scaled to cover the whole target, centred (overflow is cut). */
export function cover(sw: number, sh: number, tw: number, th: number): Rect {
  const s = Math.max(tw / sw, th / sh);
  return { x: (tw - sw * s) / 2, y: (th - sh * s) / 2, w: sw * s, h: sh * s };
}

/** The target shape, shrunk so the source is not enlarged in it (a 640x360 clip gave 1080x1920). */
export function shapeFor(shape: Shape, sw: number, sh: number): [number, number] {
  const [w, h] = SHAPES[shape];
  if (!(sw > 0 && sh > 0)) return [w, h];
  return scaled(w, h, frameScale(w, h, fitFactor(sw, sh, w, h)));
}

/**
 * The sound of a video whose picture is redrawn into an MP4: copied as it is, except Opus and Vorbis (a
 * WebM's), which become AAC, because iPhone and QuickTime play an MP4 that holds them silent; where this
 * browser cannot decode them, `refuseLoss` refuses. Other sound it cannot decode (AC-3) is copied.
 */
export async function mp4Sound(input: Input, file: File) {
  const sound = await input.getPrimaryAudioTrack();
  const toAac = !!sound && !playableAudio('mp4', sound.codec ?? '') && (sound.codec === 'opus' || sound.codec === 'vorbis' || (await sound.canDecode()));
  /** Seconds of the sound that went through the encoder. */
  let heard = 0;
  const audio = (track: InputTrack) => {
    if (track.id !== sound?.id) return { codec: 'aac' as const };
    heard = 0; // asked once per conversion, and a render may take two
    return { codec: 'aac' as const, process: (sample: AudioSample) => { heard = Math.max(heard, sample.timestamp + sample.duration); return sample; } };
  };
  return {
    options: toAac ? { audio } : {},
    /** Throws when the conversion would leave this sound out: a silent film must not be saved as a success. */
    refuseLoss(conversion: Pick<Conversion, 'discardedTracks'>): void {
      if (sound && conversion.discardedTracks.some((d) => d.track.id === sound.id)) {
        throw soundLostError(file);
      }
    },
    /** The finished film, unless its sound came out shorter than the source's. */
    async whole(film: Blob): Promise<Blob> {
      if (!toAac || !sound || !(await endedEarly(sound, heard, Math.max(0, await input.getFirstTimestamp())))) return film;
      await discardResult(film);
      throw soundLostError(file);
    },
  };
}

export const blurFill = (file: File, shape: Shape, onProgress?: (f: number) => void): Promise<Blob> =>
  renderTwice(onProgress, (acceleration, show) => blurOnce(file, shape, acceleration, show));

async function blurOnce(file: File, shape: Shape, acceleration: Acceleration, onProgress: (f: number) => void): Promise<Blob> {
  const { Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, Conversion, QUALITY_HIGH } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('That file has no picture.');
  if (!(await track.canDecode())) throw cannotDecodeVideoError();
  const sw = track.displayWidth;
  const sh = track.displayHeight;
  const [w, h] = shapeFor(shape, sw, sh);
  const codec = await encodableCodec('mp4', { width: w, height: h });
  if (!codec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');
  // The source frame at its own size (rotation applied by drawWithFit), then composed onto the target.
  const src = new OffscreenCanvas(sw, sh);
  const sctx = src.getContext('2d');
  // The background is drawn small and scaled up: a blur on a 1/8 canvas costs 64x less.
  const small = new OffscreenCanvas(Math.max(2, Math.round(w / 8)), Math.max(2, Math.round(h / 8)));
  const bctx = small.getContext('2d');
  const out = new OffscreenCanvas(w, h);
  const ctx = out.getContext('2d');
  if (!sctx || !bctx || !ctx) throw new Error('Canvas is unavailable in this browser.');
  const bg = cover(sw, sh, small.width, small.height);
  const fg = fitInside(sw, sh, w, h);

  const sink = new PieceSink();
  const output = new Output({ format: new Mp4OutputFormat(), target: new StreamTarget(sink.stream(), { chunked: true }) });
  const sound = await mp4Sound(input, file);
  const options = {
    input,
    output,
    ...sound.options,
    video: {
      codec,
      bitrate: QUALITY_HIGH,
      hardwareAcceleration: acceleration,
      processedWidth: w,
      processedHeight: h,
      process: (sample: Frame) => {
        sample.drawWithFit(sctx, { fit: 'fill' });
        drawFiltered(bctx, src, bg.x, bg.y, bg.w, bg.h, [['blur', 4], ['brightness', 0.6]]);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(small, -w * 0.05, -h * 0.05, w * 1.1, h * 1.1);
        ctx.drawImage(src, fg.x, fg.y, fg.w, fg.h);
        return out;
      },
    },
  };
  const conversion = await Conversion.init(options);
  if (!conversion.isValid) throw new Error('This file cannot be rewritten in this browser.');
  sound.refuseLoss(conversion);
  conversion.onProgress = (p) => onProgress(p);
  // The blurred edges let the picture before them through: a second run starts on clean canvases.
  return sound.whole(await executeCanvas(conversion, sink, track, [out, src, small], options, () => {
    bctx.clearRect(0, 0, small.width, small.height);
    ctx.clearRect(0, 0, w, h);
  }));
}
