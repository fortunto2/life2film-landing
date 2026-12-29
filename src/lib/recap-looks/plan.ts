import { spread, spreadMonths, type Shot } from '../dated-film';
import { isPhoto } from '../holiday-video-maker';
import type { Lang } from '../../i18n';

const month = ({ at }: Shot) => at!.getFullYear() * 12 + at!.getMonth();

/** `placed`: the date is its neighbour's, the file has none of its own. */
interface Placed extends Shot { placed?: true }

/**
 * The page's order is the person's: a file without a date that they moved in among the dated ones belongs to the
 * month it was put in (the next dated file's), and is `placed`: a look that takes one shot of a month takes that one.
 * Files without a date after all the others stay `loose`.
 */
export function placeUndated(shots: Shot[]): { dated: Placed[]; loose: Shot[] } {
  const dated: Placed[] = [], loose: Shot[] = [];
  let next: Date | null = null;
  for (const s of [...shots].reverse()) {
    if (s.at) { next = s.at; dated.unshift(s); }
    else if (next) dated.unshift({ file: s.file, at: next, placed: true });
    else loose.unshift(s);
  }
  return { dated, loose };
}

export function pickDay(shots: Shot[], limit = 12): Shot[] {
  const { dated, loose } = placeUndated(shots);
  const groups = new Map<number, Placed[]>();
  for (const s of dated) {
    if (!groups.has(month(s))) groups.set(month(s), []);
    groups.get(month(s))!.push(s);
  }
  // Keep spreadMonths' quotas, but even the opening month gets its middle clip.
  const quota = new Map<number, number>();
  for (const s of spreadMonths(dated, limit)) quota.set(month(s), (quota.get(month(s)) ?? 0) + 1);
  const choose = (all: Shot[], n: number) => n === 1 && all.length ? [all[Math.floor(all.length / 2)]] : spread(all, n);
  const film = new Set([...quota].flatMap(([key, n]) => {
    const all = groups.get(key)!, chosen: Shot[] = [];
    const rest = all.filter(s => !s.placed);
    for (const some of [all.filter(s => s.placed), rest.filter(s => !isPhoto(s.file)), rest.filter(s => isPhoto(s.file))]) {
      chosen.push(...choose(some, Math.min(some.length, n - chosen.length)));
    }
    return chosen;
  }));
  return dated.filter(s => film.has(s)).concat(spread(loose, limit - film.size));
}

export function labels(film: Placed[], lang: Lang): string[] {
  const days = new Set(film.filter(s => s.at).map(month)).size === 1;
  return film.map(({ at, placed }) => {
    // a month can be shared with the neighbour, the exact day cannot
    if (!at || (days && placed)) return '';
    const name = at.toLocaleDateString(lang, { month: 'long', day: days ? 'numeric' : undefined });
    return ['en', 'ru', 'es', 'pt'].includes(lang) ? name.toLocaleLowerCase(lang) : name;
  });
}

/** Minimize squared slack across all rows, including the last. */
export function balanced(text: string, width: number, measure: (s: string) => number): string[] {
  const words = text.trim().split(/\s+/);
  const costs = [0], breaks = [0];
  for (let end = 1; end <= words.length; end++) {
    costs[end] = Infinity;
    for (let i = end - 1; i >= 0; i--) {
      const slack = width - measure(words.slice(i, end).join(' '));
      if (slack < 0 && i < end - 1) break;
      const orphan = end === words.length && i > 0 && i === end - 1;
      const cost = costs[i] + slack ** 2 + (orphan ? width ** 2 : 0);
      if (cost < costs[end]) { costs[end] = cost; breaks[end] = i; }
    }
  }
  const rows: string[] = [];
  for (let i = words.length; i > 0; i = breaks[i]) rows.unshift(words.slice(breaks[i], i).join(' '));
  return rows;
}

type Words = { line: string; end: string; names: boolean; lang: Lang };
type Music = { beats: number[]; seconds: number };

function timing(film: Shot[], beats: number[], o: Words, subdivideFrom = Infinity) {
  const names = o.names ? labels(film, o.lang) : [];
  let cursor = 0;
  function advance(start: number, target: number, min: number, max: number, halves = false) {
    while (cursor < beats.length && beats[cursor] - start < min - 1e-7) cursor++;
    let best = Infinity;
    function consider(t: number) {
      if (t - start >= min - 1e-7 && t - start <= max + 1e-7 &&
          Math.abs(t - start - target) < Math.abs(best - start - target)) best = t;
    }
    for (let i = cursor; i < beats.length; i++) {
      if (halves && i) consider((beats[i - 1] + beats[i]) / 2);
      if (beats[i] - start > max + 1e-7) break;
      consider(beats[i]);
    }
    return Number.isFinite(best) ? best : start + target;
  }
  let time = 0;
  return film.map((shot, i) => {
    const regular = (at: number) => advance(at, 1.15, 1, 1.5, i >= subdivideFrom);
    const start = time;
    const label = names[i] ?? '';
    const introEnd = !i && o.line.trim() ? advance(0, 2.2, 1.8, 2.6) : 0;
    const last = i === film.length - 1;
    const outroStart = last && o.end.trim() ? Math.max(start, introEnd) : Infinity;
    if (last) time = advance(Math.max(start, introEnd), 2.2, 2, 2.5);
    else if (introEnd) time = label && !names.slice(1).includes(label) ? regular(introEnd) : introEnd;
    else time = regular(start);
    return { shot, start, end: time, label, introEnd, outroStart };
  });
}

export function planDay(shots: Shot[], music: Music, o: Words) {
  const { seconds, beats } = music;
  let limit = Math.min(12, shots.length);
  while (limit > 0) {
    const film = pickDay(shots, limit);
    let plan = timing(film, beats, o);
    // Some tempos have no whole-beat stride short enough for twelve pictures.
    // Shorten in pairs to return to a detected beat for the closing line.
    for (let from = 9; limit === 12 && beats.length && plan[11].end > 18 && from >= 0; from -= 2) {
      const shorter = timing(film, beats, o, from);
      if (shorter[11].end < plan[11].end) plan = shorter;
    }
    const last = plan[limit - 1];
    if (last.end <= seconds) return plan;
    if (limit === 1) {
      last.end = seconds;
      if (last.introEnd && o.end.trim()) last.introEnd = last.outroStart = seconds / 2;
      return plan;
    }
    limit--;
  }
  throw new Error('Add at least one photo or clip.');
}

/**
 * The first second has to move, or a feed scrolls past: under the opening line the film's own later shots flash by,
 * one a beat, and the first month comes in before the line goes. Up to three; a film of fewer than four shots has none.
 */
export function quickStart(plan: ReturnType<typeof planDay>, beats: number[]): ReturnType<typeof planDay> {
  const [first, ...rest] = plan, { introEnd } = first;
  if (!introEnd || plan.length < 4) return plan;
  const cuts: number[] = [];
  const on = beats.length ? beats : [0.55, 1.1, 1.65];
  for (const t of on) if (cuts.length < 3 && t - (cuts.at(-1) ?? 0) >= 0.45 && introEnd - t >= 0.4) cuts.push(t);
  const flashes = cuts.map((end, i) => ({
    ...rest[Math.round(((i + 0.5) * rest.length) / cuts.length - 0.5)], start: cuts[i - 1] ?? 0, end, label: '', introEnd, outroStart: Infinity,
  }));
  return [...flashes, { ...first, start: cuts.at(-1) ?? 0 }, ...rest];
}
