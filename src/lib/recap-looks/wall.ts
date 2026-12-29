import { cover } from '../blur-fill';
import type { Shot } from '../dated-film';
import type { Context } from './day';
import type { LookOptions, Scene } from './index';
import { grid, select, type Music } from './rhythm';

export function planWall(shots: Shot[], music: Music) {
  const film = select(shots, 36);
  const { at, nearest } = grid(music);
  const end = Math.min(music.seconds, at(nearest(16)));
  const beats = Math.max(1, nearest(end * 0.74));
  const groups = Math.min(beats, film.length);
  // Replacing a single with a quartet takes three extra pictures, a double takes one.
  const extra = film.length - groups;
  const singles = Math.min(12, Math.floor(groups * 0.5));
  const fours = Math.min(Math.floor(Math.max(0, extra - 1) / 3),
    Math.max(0, Math.ceil((extra - groups + singles) / 2)));
  const doubles = extra - 3 * fours;
  const landings: number[] = [];
  for (let i = 0; i < groups; i++) {
    const left = groups - i;
    const count = left <= fours ? 4 : left <= fours + doubles ? 2 : 1;
    for (let j = 0; j < count; j++) landings.push(at(i));
  }
  while (landings.length < film.length) landings.push(at(groups - 1));
  const lifts: number[] = [];
  for (let i = beats + 1; at(i) < end - 0.4; i++) lifts.push(at(i));
  return { film, landings, title: at(beats), lifts, end };
}

/** Coordinates in print widths, with room for tilt and the final push. */
export function sheet(n: number, w: number, h: number) {
  const portrait = h > w;
  const aspect = portrait ? 1.25 : w === h ? 1 : 0.8;
  const dx = 1.16, dy = aspect + 0.11;
  let columns = 1, width = 0;
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c);
    const fit = Math.min(w * 0.93 / (1 + dx * (c - 1)), h * 0.735 / (aspect + dy * (rows - 1)));
    if (portrait && n >= 12 && fit * (1 + dx * (c - 1)) < w * 0.8) continue;
    if (fit > width) { columns = c; width = fit; }
  }
  const rows = Math.ceil(n / columns);
  const cells = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / columns);
    const count = Math.min(columns, n - row * columns);
    const x = (i % columns - (count - 1) / 2) * dx;
    const y = (row - (rows - 1) / 2) * dy;
    return { x, y, tilt: Math.sin(7.73 * i + 2) * Math.PI / 120 };
  });
  return { cells, width, aspect };
}

const clamp = (u: number) => Math.min(1, Math.max(0, u));
const ease = (u: number) => u * u * (3 - 2 * u);

function backdrop(ctx: Context, w: number, h: number) {
  const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, '#352f2a');
  g.addColorStop(1, '#151210');
  return g;
}

export function wall(shots: Shot[], music: Music, o: LookOptions): Scene[] {
  const { film, landings, title, lifts, end } = planWall(shots, music);
  const seen = new Set<number>();
  const names = film.map(({ at }) => {
    if (!o.names || !at) return '';
    const key = at.getFullYear() * 12 + at.getMonth();
    if (seen.has(key)) return '';
    seen.add(key);
    return at.toLocaleDateString(o.lang, { month: 'long' });
  });
  let layout: ReturnType<typeof sheet>, surface: CanvasGradient, size = '';
  return [{
    shots: film, end,
    draw(ctx, t, pictures) {
      const { width: w, height: h } = ctx.canvas;
      if (size !== w + '/' + h) {
        size = w + '/' + h;
        layout = sheet(film.length, w, h);
        surface = backdrop(ctx, w, h);
      }
      const { cells, width, aspect } = layout;
      const short = Math.min(w, h);
      let i = 0;
      while (i + 1 < film.length && landings[i + 1] <= t) i++;
      let first = i;
      while (first && landings[first - 1] === landings[i]) first--;
      const move = ease(clamp((t - landings[i]) / 0.23));
      const prev = cells[Math.max(0, first - 1)];
      const current = cells[i];
      const u = clamp(t / title);
      const release = ease(clamp((u - 0.36) / 0.64));
      const push = clamp((t - title) / (end - title));
      const zoom = Math.max(width, Math.min(w, h / aspect) * 0.81);
      const steps = Math.min(10, Math.max(0, first - 1 + move));
      // The whole sheet comes to rest a little far and keeps coming closer until the end.
      const scale = width * (1 - 0.1 * release + 0.118 * push) + (zoom - width) * (1 - ease(u)) / (1 + steps * 0.13);
      const pan = (a: number, b: number) => (a + (b - a) * move) * scale * (1 - release);
      const cx = w / 2 - pan(prev.x, current.x);
      const cy = h * (0.47 + 0.135 * release) - pan(prev.y, current.y);
      // Once the sheet hangs, a print lifts on every beat, here and there across the year.
      let k = lifts.length - 1;
      while (k >= 0 && lifts[k] > t) k--;
      const lifted = k < 0 || film.length < 2 ? -1 : (k * (film.length % 5 ? 5 : 3) + 1) % film.length;
      const lift = lifted < 0 ? 0 : Math.sin(Math.PI * clamp((t - lifts[k]) / 0.45));
      ctx.fillStyle = surface;
      ctx.fillRect(0, 0, w, h);
      // The lifted one is drawn last, over its neighbours.
      for (let n = 0; n <= i; n++) {
        const j = lifted < 0 ? n : n === i ? lifted : n < lifted ? n : n + 1;
        const cell = cells[j];
        const x = cx + cell.x * scale, y = cy + cell.y * scale;
        const a = scale * (1 + (j ? 0.12 : 0) * (1 - clamp((t - landings[j]) / 0.23)) ** 2) * (j === lifted ? 1 + 0.12 * lift : 1);
        const b = a * aspect;
        if (x < -a || x > w + a || y < -b || y > h + b) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(cell.tilt);
        // Layered penumbra avoids a blur pass per print on every preview frame.
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let k = 1; k <= 4; k++) {
          const d = a * k * 0.008;
          ctx.fillRect(-a / 2 - d, -b / 2 - d + a * 0.024, a + 2 * d, b + 2 * d);
        }
        ctx.fillStyle = '#f6f1e6';
        ctx.fillRect(-a / 2, -b / 2, a, b);
        const p = pictures[j], iw = a * 0.95, ih = b - a * 0.05;
        if (p?.source) {
          const r = cover(p.width, p.height, iw, ih);
          const sw = p.width * iw / r.w, sh = p.height * ih / r.h;
          ctx.drawImage(p.source, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, -iw / 2, -ih / 2, iw, ih);
        } else {
          ctx.fillStyle = 'black';
          ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
        }
        if (names[j]) {
          // On the print itself, so every month still reads when the whole year hangs there.
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(-iw / 2, ih / 2 - a * 0.19, iw, a * 0.19);
          ctx.font = '600 ' + a * 0.125 + 'px "Space Grotesk Variable", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'white';
          ctx.fillText(names[j], 0, ih / 2 - a * 0.095, iw * 0.94);
        }
        ctx.restore();
      }
      if (t >= title && o.line.trim()) {
        const land = 1 + 0.25 * (1 - clamp((t - title) / 0.25)) ** 3;
        ctx.save();
        ctx.font = '700 ' + Math.min(short * 0.12, h * 0.094) * land + 'px "Space Grotesk Variable", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f6f1e6';
        ctx.fillText(o.line, w / 2, h * 0.175, w * 0.76);
        ctx.restore();
      }
    },
  }];
}
