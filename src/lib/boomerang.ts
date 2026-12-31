/**
 * A boomerang: the clip forward, then backward, repeated, silent, optionally sped up. In the browser.
 */
import { canvasesAt } from './decode/frames-at';
import { FPS, canvasMp4, openVideo } from './canvas-out';
import { renderTwice, type Acceleration } from './failure-text';
import { scaled } from './frame-size';
/** Longest stretch of the source used: a boomerang is a moment. */
export const MAX_SOURCE = 6;

/**
 * Source timestamps for each output frame: forward over [0, len), back again, `loops` times, at
 * `speed`. The turnaround frames are not doubled (no stall at either end).
 */
export function boomerangTimes(len: number, loops: number, speed: number): number[] {
  const step = speed / FPS;
  const fwd: number[] = [];
  for (let t = 0; t < len - 1e-9; t += step) fwd.push(Math.round(t * 1000) / 1000);
  const back = fwd.slice(1, -1).reverse();
  const one = [...fwd, ...back];
  return Array.from({ length: loops }, () => one).flat();
}

/**
 * The stretch of the source a boomerang uses: up to MAX_SOURCE seconds from `start`. A start past
 * the end slides back so the window still holds MAX_SOURCE seconds (or the whole clip if shorter).
 */
export function boomerangWindow(duration: number, start: number): { from: number; len: number } {
  const len = Math.min(MAX_SOURCE, duration);
  const wanted = Number.isFinite(start) ? Math.max(0, start) : 0;
  const from = Math.round(Math.min(wanted, duration - len) * 1000) / 1000;
  return { from, len };
}

/** Longest edge written, as in Speed, Reverse, Merge and Filters. */
const MAX_EDGE = 1920;

/**
 * The frame written: the source's own, 4K brought down to 1080p. An iPhone reading and writing 4K at once
 * lost its decoder or encoder: 4 of the 8 people refused on iOS in the 28 days to 31 Dec 2026 had a
 * 2160x3840 clip (Safari 26 and 27).
 */
export const boomerangFrame = (width: number, height: number): [number, number] =>
  scaled(width, height, Math.min(1, MAX_EDGE / Math.max(width, height)));

export const boomerang = (file: File, loops: number, speed: number, onProgress?: (f: number) => void, start = 0): Promise<{ blob: Blob; duration: number }> =>
  renderTwice(onProgress, (acceleration, show) => boomerangOnce(file, loops, speed, start, acceleration, show));

async function boomerangOnce(file: File, loops: number, speed: number, start: number, acceleration: Acceleration, onProgress: (f: number) => void): Promise<{ blob: Blob; duration: number }> {
  const clip = await openVideo(file);
  const { duration } = clip;
  const [width, height] = boomerangFrame(clip.width, clip.height);
  const { from, len } = boomerangWindow(duration, start);
  const out = await canvasMp4(width, height, false, acceleration);
  const { ctx, vsource } = out;

  // Decoded afresh on every loop: caching a cycle's frames would hold ~8 MB per 1080p frame.
  const times = boomerangTimes(len, loops, speed).map((t) => Math.round((t + from) * 1000) / 1000);
  let k = 0;
  try {
    for await (const wrapped of canvasesAt(clip, times, { width, height })) {
      if (wrapped) ctx.drawImage(wrapped.canvas, 0, 0, width, height);
      await vsource.add(k / FPS, 1 / FPS);
      if (k % 15 === 0) onProgress(Math.min(0.95, k / times.length));
      k++;
    }
    vsource.close();
    const blob = await out.finish();
    onProgress(1);
    return { blob, duration: times.length / FPS };
  } catch (error) {
    // Lets the encoder go: the second run needs it.
    await out.cancel().catch(() => {});
    throw error;
  }
}
