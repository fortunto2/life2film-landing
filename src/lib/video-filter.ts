/**
 * Brightness, contrast, saturation, warmth and black-and-white for a whole video, as one canvas
 * filter applied to every frame. Sound: `mp4Sound`. In the browser.
 */
import { cannotDecodeVideoError, renderTwice, type Acceleration } from './failure-text';
import { cssFilter, drawFiltered, type Step } from './decode/canvas-filter';
import { executeCanvas, type Frame } from './decode/convert-canvas';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { noteInput } from './source-facts';
import { mp4Sound } from './blur-fill';

export interface Look {
  /** 1 = unchanged. */
  brightness: number;
  contrast: number;
  saturation: number;
  /** −1 cool … 0 … 1 warm. */
  warmth: number;
}

export const PRESETS: Record<string, Look> = {
  none: { brightness: 1, contrast: 1, saturation: 1, warmth: 0 },
  brighten: { brightness: 1.3, contrast: 1.05, saturation: 1.05, warmth: 0 },
  bw: { brightness: 1, contrast: 1.15, saturation: 0, warmth: 0 },
  vivid: { brightness: 1.03, contrast: 1.12, saturation: 1.35, warmth: 0.1 },
  warm: { brightness: 1.02, contrast: 1.02, saturation: 1.05, warmth: 0.6 },
  cool: { brightness: 1, contrast: 1.03, saturation: 0.95, warmth: -0.6 },
  vintage: { brightness: 1.05, contrast: 0.9, saturation: 0.7, warmth: 0.7 },
};

/** A look as filter steps. Warmth is a sepia wash plus a hue nudge back toward neutral. */
export function stepsOf(l: Look): Step[] {
  const steps: Step[] = [['brightness', l.brightness], ['contrast', l.contrast], ['saturate', l.saturation]];
  if (l.warmth > 0) steps.push(['sepia', Number((0.35 * l.warmth).toFixed(3))]);
  if (l.warmth < 0) steps.push(['hue-rotate', Math.round(-20 * l.warmth)], ['saturate', Number((1 + 0.15 * -l.warmth).toFixed(3))]);
  return steps;
}

/** The same as CSS, for the preview. */
export const filterOf = (l: Look): string => cssFilter(stepsOf(l));

export const filterVideo = (file: File, look: Look, onProgress?: (f: number) => void): Promise<Blob> =>
  renderTwice(onProgress, (acceleration, show) => filterOnce(file, look, acceleration, show));

async function filterOnce(file: File, look: Look, acceleration: Acceleration, onProgress: (f: number) => void): Promise<Blob> {
  const { Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, Conversion, QUALITY_HIGH } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('That file has no picture.');
  if (!(await track.canDecode())) throw cannotDecodeVideoError();
  const scale = Math.min(1, 1920 / Math.max(track.displayWidth, track.displayHeight));
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  const w = even(track.displayWidth * scale);
  const h = even(track.displayHeight * scale);
  const codec = await encodableCodec('mp4', { width: w, height: h });
  if (!codec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');
  const raw = new OffscreenCanvas(w, h);
  const rctx = raw.getContext('2d');
  const out = new OffscreenCanvas(w, h);
  const ctx = out.getContext('2d');
  if (!rctx || !ctx) throw new Error('Canvas is unavailable in this browser.');
  const sink = new PieceSink();
  const output = new Output({ format: new Mp4OutputFormat(), target: new StreamTarget(sink.stream(), { chunked: true }) });
  const sound = await mp4Sound(input, file);
  const steps = stepsOf(look);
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
        sample.drawWithFit(rctx, { fit: 'fill' });
        drawFiltered(ctx, raw, 0, 0, w, h, steps);
        return out;
      },
    },
  };
  const conversion = await Conversion.init(options);
  if (!conversion.isValid) throw new Error('This file cannot be rewritten in this browser.');
  sound.refuseLoss(conversion);
  conversion.onProgress = (p) => onProgress(p);
  return sound.whole(await executeCanvas(conversion, sink, track, [out, raw], options), conversion);
}
