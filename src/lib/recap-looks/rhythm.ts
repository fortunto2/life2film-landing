import { spread, spreadMonths, type Shot } from '../dated-film';
import { placeUndated } from './plan';

export interface Music { beats: number[]; seconds: number }

export function select(shots: Shot[], limit: number) {
  const { dated, loose } = placeUndated(shots);
  const film = spreadMonths(dated, limit);
  return film.concat(spread(loose, limit - film.length));
}

/** Keep the song's actual beat times. Extend a missing tail at the median tempo. */
export function grid(music: Music) {
  const times = [0, ...music.beats.filter(t => t > 0.15)];
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  const step = gaps[Math.floor(gaps.length / 2)] || 60 / 110;
  while (times.at(-1)! < 19) times.push(times.at(-1)! + step);
  const at = (i: number) => times[i] ?? times.at(-1)! + (i - times.length + 1) * step;
  const nearest = (t: number) => times.reduce((best, v, i) =>
    Math.abs(v - t) < Math.abs(times[best] - t) ? i : best, 0);
  return { at, nearest, step };
}
