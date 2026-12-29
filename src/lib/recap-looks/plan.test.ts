import { describe, expect, it } from 'vitest';
import { inOrder, type Shot } from '../dated-film';
import { balanced, labels, pickDay, planDay, quickStart } from './plan';

const shot = (m: number, d: number, ext = 'jpg'): Shot => ({
  file: new File([], `${m}-${d}.${ext}`), at: m ? new Date(2026, m - 1, d) : null,
});
const list = (n: number, make: (i: number) => Shot) => Array.from({ length: n }, (_, i) => make(i + 1));
const year = list(12, m => shot(m, 3));
const words = { lang: 'en', names: true, line: 'I thought I did nothing this year', end: '2026' } as const;
const music = (bpm: number, seconds = 30) => ({
  seconds, beats: Array.from({ length: Math.floor(seconds * bpm / 60) + 1 }, (_, i) => i * 60 / bpm),
});

describe('day selection', () => {
  it('takes the middle even in January, preferring the middle clip', () => {
    const input = year.flatMap((s, i) => [shot(i + 1, 1), s, shot(i + 1, 5)]);
    const clip = shot(6, 12, 'mov');
    const film = pickDay(inOrder([...input, clip, shot(6, 8, 'mp4'), shot(6, 21, 'mov'), shot(0, 1)]));
    expect(film).toEqual(year.map((s, i) => i === 5 ? clip : s));
  });

  it('shares 100 files in three months equally, preserving time order', () => {
    const input = inOrder(list(100, i => shot(i <= 60 ? 1 : i <= 80 ? 2 : 3, 1 + i % 20)));
    const film = pickDay(input);
    expect(film.map(s => s.at!.getMonth())).toEqual([0,0,0,0,1,1,1,1,2,2,2,2]);
    expect(film).toEqual([...film].sort((a, b) => +a.at! - +b.at!));
    expect(new Set(film).size).toBe(12);
  });

  it('spreads one month and uses undated files only for empty places', () => {
    const month = list(23, d => shot(12, d));
    const unknown = list(23, d => shot(0, d));
    expect(pickDay(month)).toEqual(month.filter((_, i) => i % 2 === 0));
    expect(pickDay(unknown)).toEqual(unknown.filter((_, i) => i % 2 === 0));
    expect(pickDay([...month.slice(0, 10), ...unknown])).toEqual([...month.slice(0, 10), unknown[0], unknown[22]]);
    expect(pickDay([unknown[0]])).toEqual([unknown[0]]);
  });
});

describe('the order the person made with the arrows', () => {
  it('an undated picture moved among the dated ones is that month’s shot, and named as it', () => {
    const undated = shot(0, 1);
    const input = [undated, shot(1, 2), shot(1, 3), shot(1, 4), ...year.slice(1)];
    const film = pickDay(input);
    expect(film).toHaveLength(12);
    expect(film[0].file).toBe(undated.file);
    expect(labels(film, 'en')[0]).toBe('january');
  });
  it('dated pictures keep the page’s order', () => {
    const swapped = [year[1], year[0], ...year.slice(2)];
    expect(pickDay(swapped)).toEqual(swapped);
    const across = [shot(1, 1), shot(2, 1), shot(1, 2), shot(2, 2)];
    expect(pickDay(across)).toEqual(across);
  });
  it('a moved file never gets a day it was not shot on', () => {
    expect(labels(pickDay([shot(7, 3), shot(0, 1), shot(7, 14)]), 'en')).toEqual(['july 3', '', 'july 14']);
  });
});

describe('day cuts', () => {
  it.each([[84, 2], [104, 1], [118, 1], [127, 2]])('%i BPM keeps all twelve in 14–18 seconds', (bpm, subdivision) => {
    const plan = planDay(year, music(bpm), words);
    expect(plan.map(s => s.shot)).toEqual(year);
    const last = plan[11];
    expect(last.end).toBeGreaterThanOrEqual(14);
    expect(last.end).toBeLessThanOrEqual(18);
    expect(last.end - last.start).toBeGreaterThanOrEqual(2);
    expect(last.end - last.start).toBeLessThanOrEqual(2.5);
    for (const t of [plan[0].introEnd, plan[0].end, last.start, last.end]) {
      expect(t * bpm / 60).toBeCloseTo(Math.round(t * bpm / 60), 7);
    }
    expect(plan[0].introEnd).toBeGreaterThanOrEqual(1.8);
    expect(plan[0].introEnd).toBeLessThanOrEqual(2.6);
    for (const { start, end, introEnd } of plan.slice(0, 11)) {
      const length = end - Math.max(start, introEnd);
      expect(length).toBeGreaterThanOrEqual(1 - 1e-7);
      expect(length).toBeLessThanOrEqual(1.5 + 1e-7);
      const ticks = end * bpm * subdivision / 60;
      expect(ticks).toBeCloseTo(Math.round(ticks), 7);
    }
  });

  it('cuts on actual irregular beats, choosing the nearest valid beat', () => {
    const beats = [0, 0.58, 1.11, 1.66, 2.23, 2.8, 3.4, 3.99, 4.55, 5.09, 5.7, 6.28, 6.81];
    const plan = planDay(year.slice(0, 3), { beats, seconds: 7 }, words);
    expect(plan.map(s => s.end)).toEqual([3.4, 4.55, 6.81]);
  });

  it('keeps the first month readable, without an extra hold if repeated or disabled', () => {
    const grid = { beats: [], seconds: 30 };
    expect(planDay(year, grid, words)[0].end).toBeCloseTo(3.35);
    expect(planDay([shot(1, 1), ...year], grid, { ...words, names: false })[0].end).toBe(2.2);
    expect(planDay([shot(1, 1), ...year.slice(0, 3)], grid, words)[0].end).toBe(2.2);
    expect(planDay(year, grid, { ...words, line: '' })[0].end).toBe(1.15);
    expect(planDay(year, grid, words)[3].end).toBeCloseTo(2.2 + 4 * 1.15);
  });

  it('spans the year even on short songs and separates the two lines with one file', () => {
    const plan = planDay(year, music(120, 6.1), words);
    expect(plan.map(s => s.shot)).toEqual([year[0], year[6], year[11]]);
    expect(plan[2].end).toBe(6);
    const single = planDay([year[0]], music(120, 1.8), words);
    expect(single).toHaveLength(1);
    expect(single[0].end).toBeLessThanOrEqual(1.8);
    expect(single[0].introEnd).toBe(single[0].outroStart);
    expect(single[0].outroStart).toBeLessThan(single[0].end);
  });
});

describe('the first second', () => {
  it.each([[84, 2], [104, 3], [118, 3], [127, 3]])('at %i BPM %i shots flash by on the beat under the line, then the first month', (bpm, n) => {
    const { beats, seconds } = music(bpm), plan = planDay(year, { beats, seconds }, words), film = quickStart(plan, beats);
    const flashes = film.slice(0, n);
    expect(film.slice(n + 1)).toEqual(plan.slice(1));
    expect(film[n]).toEqual({ ...plan[0], start: flashes[n - 1].end });
    expect(new Set(flashes.map(f => f.shot)).size).toBe(n);
    expect(flashes.map(f => f.shot)).not.toContain(year[0]);
    flashes.forEach((f, i) => {
      expect(beats).toContain(f.end);
      expect(f.end - f.start).toBeGreaterThanOrEqual(0.45);
      expect(f.start).toBe(i ? flashes[i - 1].end : 0);
      expect(f.label).toBe('');
    });
    expect(plan[0].introEnd - film[n].start).toBeGreaterThanOrEqual(0.4);
  });
  it('never flashes one shot twice, however few there are', () => {
    for (let n = 4; n <= 12; n++) {
      const film = quickStart(planDay(year.slice(0, n), music(118), words), music(118).beats);
      expect(new Set(film.slice(0, 3).map(f => f.shot)).size).toBe(3);
    }
  });
  it('leaves a film without a line, or of three shots, as it was', () => {
    const quiet = planDay(year, music(118), { ...words, line: '' }), few = planDay(year.slice(0, 3), music(118), words);
    expect(quickStart(quiet, music(118).beats)).toBe(quiet);
    expect(quickStart(few, music(118).beats)).toBe(few);
  });
});

describe('day words', () => {
  it('balances lines without stranding a final word', () => {
    expect(balanced('one two three four', 13, s => s.length)).toEqual(['one two', 'three four']);
    expect(balanced('one two three four five six', 14, s => s.length)).toEqual(['one two three', 'four five six']);
  });

  it('uses local long dates for a single month and leaves unknown dates blank', () => {
    expect(labels(year, 'en')[0]).toBe('january');
    expect(labels([shot(12, 3), shot(0, 1)], 'en')).toEqual(['december 3', '']);
    expect(labels([shot(12, 3)], 'es')).toEqual(['3 de diciembre']);
    expect(labels([shot(0, 1)], 'en')).toEqual(['']);
  });
});
