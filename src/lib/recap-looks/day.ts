import { cover } from '../blur-fill';
import type { Shot } from '../dated-film';
import { isPhoto } from '../holiday-video-maker';
import type { LookOptions, Scene } from './index';
import { balanced, planDay, quickStart } from './plan';

export type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Draws a line where the film draws it, for one size of frame. */
export function lettering(ctx: Context, text: string, small: boolean, center?: number) {
  const { width: w, height: h } = ctx.canvas;
  const width = w * 0.76;
  let px = Math.min(w, h) * (small ? (w > h ? 0.08 : 0.07) : 0.08);
  const font = () => `${small ? 600 : 700} ${px}px "Space Grotesk Variable", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;
  let rows = [text];
  if (!small) {
    ctx.save();
    do {
      ctx.font = font();
      rows = balanced(text, width, s => ctx.measureText(s).width);
      if (rows.length <= 4) break;
      px *= 0.92;
    } while (px > 8);
    ctx.restore();
    if (rows.length > 4) rows = Array.from({ length: 4 }, (_, i) =>
      rows.slice(Math.floor(i * rows.length / 4), Math.floor((i + 1) * rows.length / 4)).join(' '));
  }
  return (ctx: Context) => {
    ctx.save();
    ctx.font = font();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const y = h * (center ?? (small ? 0.68 : 0.435));
    for (const [blur, dark] of [[0.35, 0.65], [0.1, 0.8]]) {
      ctx.shadowColor = `rgba(0,0,0,${dark})`;
      ctx.shadowBlur = px * blur;
      rows.forEach((row, i) => ctx.fillText(row, w / 2, y + (i - (rows.length - 1) / 2) * px * 1.15, width));
    }
    ctx.restore();
  };
}

export function day(shots: Shot[], music: { beats: number[]; seconds: number }, o: LookOptions): Scene[] {
  return quickStart(planDay(shots, music, o), music.beats).map((part, i) => shotScene(part, i, o));
}

export function shotScene(
  { shot, start, end, label, introEnd, outroStart }: ReturnType<typeof planDay>[number],
  i: number, o: LookOptions,
): Scene {
  const photo = isPhoto(shot.file);
  let intro: ((ctx: Context) => void) | undefined, outro: ((ctx: Context) => void) | undefined, caption: ((ctx: Context) => void) | undefined;
  return {
    shots: [shot], end,
    draw(ctx, t, [picture]) {
      const { width: w, height: h } = ctx.canvas;
      if (picture?.source) {
        const c = picture.source;
        const u = Math.max(0, (t - start) / (end - start));
        const eased = u * (1.5 - 0.5 * u);
        const zoom = photo ? 1 + 0.05 * (i % 2 ? 1 - eased : eased) : 1;
        const r = cover(picture.width, picture.height, w, h);
        const dw = r.w * zoom, dh = r.h * zoom;
        ctx.drawImage(c, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      if (t < introEnd) (intro ??= lettering(ctx, o.line, false))(ctx);
      else {
        if (label) (caption ??= lettering(ctx, label, true))(ctx);
        if (t >= outroStart) (outro ??= lettering(ctx, o.end, false))(ctx);
      }
    },
  };
}
