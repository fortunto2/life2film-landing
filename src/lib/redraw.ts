/**
 * Redraw every frame of a video on a canvas and keep its sound, optionally faded with the picture.
 * Fade, progress bar and border are each a few options on this one loop. In the browser.
 */
import { soundBeside, trackStereo } from './audio-io';
import { FPS, canvasMp4, openVideo } from './canvas-out';
import { withSoftwareRetry } from './failure-text';
import { soundEnd, type SoundEnd } from './sound/sound-end';
import { canvasesAt } from './decode/frames-at';

export { FPS };

/** Opacity of the picture at time t: 0→1 over `fin`, 1→0 over the last `fout` seconds. */
export function fadeGain(t: number, duration: number, fin: number, fout: number): number {
  const a = fin > 0 ? Math.min(1, Math.max(0, t / fin)) : 1;
  const b = fout > 0 ? Math.min(1, Math.max(0, (duration - t) / fout)) : 1;
  return Math.min(a, b);
}

export type Decorate = (ctx: OffscreenCanvasRenderingContext2D, t: number, duration: number, width: number, height: number) => void;

export interface RedrawOptions { fin?: number; fout?: number; decorate?: Decorate; inset?: number; background?: string }

export interface Redrawn extends SoundEnd { blob: Blob; duration: number }

export function redrawVideo(file: File, o: RedrawOptions, onProgress?: (f: number) => void): Promise<Redrawn> {
  return withSoftwareRetry((acceleration) => redrawOnce(file, o, acceleration, onProgress));
}

async function redrawOnce(file: File, o: RedrawOptions, acceleration: 'no-preference' | 'prefer-software', onProgress?: (f: number) => void): Promise<Redrawn> {
  const fin = o.fin ?? 0, fout = o.fout ?? 0;
  const clip = await openVideo(file);
  const { audio, duration, width, height } = clip;
  onProgress?.(0);
  const pcm = await trackStereo(audio, duration, (off) => {
    const gain = off.createGain();
    gain.gain.setValueAtTime(fin > 0 ? 0 : 1, 0);
    if (fin > 0) gain.gain.linearRampToValueAtTime(1, fin);
    if (fout > 0) { gain.gain.setValueAtTime(1, Math.max(fin, duration - fout)); gain.gain.linearRampToValueAtTime(0, duration); }
    gain.connect(off.destination);
    return gain;
  });
  const out = await canvasMp4(width, height, !!pcm, acceleration);
  const { ctx, vsource, asource } = out;
  const sound = asource && pcm && soundBeside(asource, pcm[0], pcm[1]);

  const count = Math.max(1, Math.floor(duration * FPS));
  const times = Array.from({ length: count }, (_, i) => i / FPS);
  let i = 0;
  for await (const wrapped of canvasesAt(clip, times, { width, height })) {
    const t = i / FPS;
    ctx.fillStyle = o.background ?? '#000';
    ctx.fillRect(0, 0, width, height);
    if (wrapped) {
      ctx.globalAlpha = fadeGain(t, duration, fin, fout);
      const m = Math.round(Math.min(width, height) * (o.inset ?? 0));
      ctx.drawImage(wrapped.canvas as OffscreenCanvas, m, m, width - 2 * m, height - 2 * m);
      ctx.globalAlpha = 1;
    }
    o.decorate?.(ctx, t, duration, width, height);
    await sound?.(t);
    await vsource.add(t, 1 / FPS);
    if (i % 15 === 0) onProgress?.(Math.min(0.9, (i / count) * 0.9));
    i++;
  }
  vsource.close();
  await sound?.(Infinity);
  const blob = await out.finish();
  onProgress?.(1);
  return { blob, duration, ...soundEnd(pcm?.stopped, duration) };
}
