import type { Shot } from '../dated-film';
import { lettering, type Context } from './day';
import type { LookOptions, Scene } from './index';
import type { Music } from './rhythm';
import { clamp, dayAt, planTurn, project, projection } from './flight';

export { planTurn };

export function digits(year: number) {
  const next = String(year + 1);
  return Array.from(String(year), (from, i) => ({ from, to: next[i], rolls: from !== next[i] }));
}

function titles(w: number, h: number) {
  const pitch = Math.min(w, h) * 0.118;
  const font = (size: number) => '700 ' + size + 'px "Space Grotesk Variable", system-ui, sans-serif';
  return { w, h, pitch, year: font(pitch * 1.65), day: font(pitch * 0.52) };
}

function counter(ctx: Context, layout: ReturnType<typeof titles>, places: ReturnType<typeof digits>,
  progress: number, label: string) {
  const { w, h, pitch } = layout;
  const y = h * 0.52;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'white';
  ctx.shadowColor = '#000a';
  ctx.shadowBlur = pitch * 0.15;
  if (label && progress < 0.5) {
    ctx.font = layout.day;
    ctx.globalAlpha = 1 - 2 * progress;
    const cell = pitch * 0.34;
    for (let i = 0; i < label.length; i++) {
      ctx.fillText(label[i], w / 2 + (i + 0.5 - label.length / 2) * cell, y + pitch * 1.02, cell);
    }
    ctx.globalAlpha = 1;
  }
  ctx.font = layout.year;
  const height = pitch * 1.52;
  ctx.beginPath();
  ctx.rect(0, y - height / 2, w, height);
  ctx.clip();
  const u = progress - 1;
  const offset = 1 + 2.1 * u ** 3 + 1.1 * u ** 2;
  for (let i = 0; i < places.length; i++) {
    const { from, to, rolls } = places[i];
    const x = w / 2 + (i - 1.5) * pitch;
    ctx.fillText(from, x, y - (rolls ? offset * height : 0), pitch * 0.96);
    if (rolls) ctx.fillText(to, x, y + (1 - offset) * height, pitch * 0.96);
  }
  ctx.restore();
}

type Picture = Parameters<Scene['draw']>[2][number];

function print(ctx: Context, box: ReturnType<typeof projection>, tilt: number, p: Picture) {
  const { width: w, height: h } = box;
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.rotate(tilt);
  ctx.globalAlpha = box.alpha;
  ctx.fillStyle = '#0002';
  for (let i = 1; i <= 3; i++) {
    const r = i * w * 0.009;
    ctx.fillRect(-w / 2 - r, -h / 2 - r * 0.5, w + 2 * r, h + 2 * r);
  }
  if (p?.source) {
    const scale = Math.max(w / p.width, h / p.height);
    const sw = w / scale, sh = h / scale;
    ctx.drawImage(p.source, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

export function turn(shots: Shot[], music: Music, o: LookOptions): Scene[] {
  const plan = planTurn(shots, music, o.year.last);
  const places = digits(o.year.last), box = projection();
  const labels = o.names && plan.dated ? Array.from({ length: plan.days + 1 }, (_, i) => i + '/' + plan.days) : null;
  const line = o.line.trim(), end = o.end.trim();
  let layout: ReturnType<typeof titles>;
  let intro: ReturnType<typeof lettering> | undefined, greeting: typeof intro;
  return [{
    shots: plan.film, end: plan.end,
    draw(ctx, t, pictures) {
      const { width: w, height: h } = ctx.canvas;
      if (!layout || layout.w !== w || layout.h !== h) {
        layout = titles(w, h);
        intro = greeting = undefined;
      }
      const u = clamp((t - plan.roll) / 0.4);
      const back = pictures[0];
      if (back?.source) {
        const scale = Math.max(w / back.width, h / back.height) * (1 + 0.08 * t / plan.end);
        const dw = back.width * scale, dh = back.height * scale;
        ctx.drawImage(back.source, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      ctx.fillStyle = '#000';
      ctx.globalAlpha = 0.25 * (1 - u);
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      for (let i = plan.passes.length - 1; i >= 0; i--) {
        const pass = plan.passes[i], p = pictures[pass.index];
        if (project(box, pass, plan.passes.length, t, w, h, p?.source ? p.width : 3, p?.source ? p.height : 4)) {
          print(ctx, box, pass.tilt, p);
        }
      }
      if (line && t < plan.introEnd) (intro ??= lettering(ctx, line, false))(ctx);
      else counter(ctx, layout, places, u, labels ? labels[dayAt(plan, t)] : '');
      if (end && t >= plan.greeting) (greeting ??= lettering(ctx, end, false, 0.7))(ctx);
    },
  }];
}
