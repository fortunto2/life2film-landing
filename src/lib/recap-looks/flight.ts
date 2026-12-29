import type { Shot } from '../dated-film';
import { placeUndated } from './plan';
import { grid, select, type Music } from './rhythm';
import { printAspect } from './stills';

export const clamp = (x: number) => Math.min(1, Math.max(0, x));

function ordinal(year: number, month: number, date: number) {
  return (Date.UTC(year, month, date) - Date.UTC(year, 0, 0)) / 86400000;
}

export function planTurn(shots: Shot[], music: Music, year: number) {
  // The last one of the page's list, so a tap on an arrow chooses it.
  const { dated, loose } = placeUndated(shots), backdrop = loose.at(-1) ?? dated.at(-1)!;
  // Place before removing the backdrop so its undated neighbours keep their month.
  const unique = new Map<File, Shot>();
  for (const shot of dated.concat(loose)) {
    if (shot.file !== backdrop.file && !unique.has(shot.file)) unique.set(shot.file, shot);
  }
  const { at, nearest, step } = grid(music);
  let beat = nearest(Math.min(13.9, music.seconds - 2 - step));
  while (beat > 2 && at(beat + 1) + 2 > music.seconds) beat--;
  beat = Math.max(2, beat);
  // The passes fill the time between the opening and the beat before the roll, however few they are.
  const firstBeat = Math.min(beat - 1, Math.max(1, nearest(3))), span = beat - 1 - firstBeat;
  const film = [backdrop, ...select([...unique.values()], Math.min(30, 2 * span + 1))];
  const count = Math.max(1, film.length - 1);
  const roll = at(beat), last = at(beat - 1), greeting = at(beat + 1);
  const introEnd = at(Math.max(1, nearest(2.2)));
  const days = ordinal(year, 11, 31);
  // More prints than beats: the extra ones pass on the half beats.
  const per = count - 1 > span ? 2 : 1;
  // Closer together toward the end, or the frame would empty out before the roll.
  const slots = Array.from({ length: count }, (_, i) => span * per * (1 - (1 - i / Math.max(1, count - 1)) ** 1.3));
  slots[count - 1] = span * per;
  for (let i = count - 2; i >= 0; i--) slots[i] = Math.min(Math.round(slots[i]), slots[i + 1] - 1);
  const beatOf = (i: number) => firstBeat + slots[i] / per;
  const first = at(Math.floor(beatOf(0)));
  const lifetime = Math.max(first + 0.5, Math.min(7.5, (14 * (last - first)) / Math.max(1, count - 1)));
  let day = 1;
  const passes = Array.from({ length: count }, (_, i) => {
    const index = film.length === 1 ? 0 : i + 1;
    // a picture of another year flies by without moving this year's days
    const date = film[index].at?.getFullYear() === year && film[index].at;
    if (date) day = Math.max(day, ordinal(year, date.getMonth(), date.getDate()));
    const k = beatOf(i);
    const pass = (at(Math.floor(k)) + at(Math.ceil(k))) / 2;
    const swing = Math.sin(i * 2.17 + 0.7);
    return { index, pass, day, start: pass - lifetime, side: i % 4,
      tangent: 0.78 * (i % 4 < 2 ? Math.sign(swing) * Math.max(0.4, Math.abs(swing)) : swing), tilt: 0.016 * Math.sin(i * 7.73 + 2) };
  });
  return { film, passes, days, dated: dated.some(s => s.at!.getFullYear() === year), introEnd, last, roll, greeting,
    end: Math.min(music.seconds, greeting + 2) };
}

type Plan = ReturnType<typeof planTurn>;

export function dayAt(plan: Plan, t: number) {
  let from = 1, start = 0;
  for (let i = 0; i <= plan.passes.length; i++) {
    const next = plan.passes[i];
    const end = next?.pass ?? plan.roll, to = next?.day ?? plan.days;
    if (t < end) {
      const u = clamp((t - start) / (end - start));
      return Math.round(from + (to - from) * u * u * (3 - 2 * u));
    }
    from = to;
    start = end;
  }
  return plan.days;
}

export function projection() {
  return { x: 0, y: 0, width: 0, height: 0, alpha: 0, scale: 0 };
}

/** Work backwards from the instant the trailing edge leaves the frame.
 * One focal length remains to the camera plane at that instant. */
export function project(out: ReturnType<typeof projection>, p: Plan['passes'][number], count: number,
  t: number, w: number, h: number, pw: number, ph: number) {
  if (t <= p.start || t >= p.pass) return false;
  const short = Math.min(w, h);
  const aspect = printAspect(pw, ph);
  const vertical = p.side >= 2;
  const sign = p.side % 2 ? -1 : 1;
  // Every third one is large, for depth and for a phone's screen.
  const size = count <= 3 ? 0.95 : (count < 18 ? 0.78 : 0.62) * (p.index % 3 === 1 ? 1.4 : 1);
  const width = short * size / Math.max(1, aspect * 0.9);
  const height = width * aspect;
  const sway = 0.035 * short * Math.sin(t * 1.3);
  const exitSway = 0.035 * short * Math.sin(p.pass * 1.3);
  const x = vertical ? p.tangent * w / 2 : sign * (w + width) / 2 - exitSway;
  const y = vertical ? sign * (h + height) / 2 : p.tangent * h / 2;
  const focal = (p.pass - p.start) / 2.4;
  const scale = focal / (focal + p.pass - t);
  out.x = w / 2 + (x + sway) * scale;
  out.y = h / 2 + y * scale;
  out.scale = scale;
  out.width = width * scale;
  out.height = height * scale;
  out.alpha = clamp((t - p.start) / 0.4) * clamp((p.pass - t) / 0.08);
  return true;
}
