import { describe, expect, it } from 'vitest';
import { frameFor, greeting, isClip, isPhoto, isSong, lineAlpha, planShots, PER_SHOT, steadyBeats, wrapWords } from './holiday-video-maker';

const beatsAt = (bpm: number, seconds: number) => Array.from({ length: Math.floor((seconds * bpm) / 60) }, (_, i) => (i * 60) / bpm);

describe('greeting', () => {
  it('says Merry Christmas before the 26th and Happy New Year after, with the coming year', () => {
    expect(greeting('en', new Date(2026, 11, 17)).title).toBe('Merry Christmas');
    expect(greeting('en', new Date(2026, 11, 26)).title).toBe('Happy New Year 2027');
    expect(greeting('en', new Date(2027, 0, 3)).title).toBe('Happy New Year 2027');
    expect(greeting('en', new Date(2027, 1, 3)).title).toBe('Merry Christmas');
  });
  it('Russian says the New Year all season', () => {
    expect(greeting('ru', new Date(2026, 11, 17))).toEqual({ title: 'С Новым 2027 годом!', end: 'С любовью' });
    expect(greeting('ru', new Date(2027, 0, 5)).title).toBe('С Новым 2027 годом!');
  });
});

describe('steadyBeats', () => {
  it('is the exact grid of a track we rendered, from its first note to its end', () => {
    const beats = steadyBeats(118, 75.2);
    expect(beats[0]).toBe(0);
    expect(beats[10]).toBeCloseTo((10 * 60) / 118, 9);
    expect(beats.at(-1)!).toBeLessThan(75.2);
    expect(75.2 - beats.at(-1)!).toBeLessThanOrEqual(60 / 118);
  });
});

describe('planShots', () => {
  it('cuts every boundary on a beat, the first shot twice as long, never past the song', () => {
    const beats = beatsAt(120, 60);
    const plan = planShots(6, beats, 60);
    expect(plan).toHaveLength(6);
    for (const s of plan.slice(1)) expect(beats).toContain(s.start);
    expect(plan[0].end - plan[0].start).toBeCloseTo(2 * PER_SHOT, 0);
    expect(plan.at(-1)!.end).toBeLessThanOrEqual(60);
    plan.forEach((s, i) => { expect(s.item).toBe(i); if (i) expect(s.start).toBe(plan[i - 1].end); });
  });
  it('squeezes the shots into a song shorter than the plan', () => {
    const plan = planShots(20, beatsAt(100, 15), 15);
    expect(plan.at(-1)!.end).toBeLessThanOrEqual(15);
    expect(plan.length).toBe(10);
    expect(Math.min(...plan.map((s) => s.end - s.start))).toBeGreaterThanOrEqual(0.8);
  });
  it('without beats the cuts fall on the ideal places', () => {
    const plan = planShots(3, [], 60);
    expect(plan.map((s) => s.start)).toEqual([0, 2 * PER_SHOT, 3 * PER_SHOT]);
    expect(plan.at(-1)!.end).toBeCloseTo(4.5 * PER_SHOT, 5);
  });
  it('a year of days at a second each, with no song to bound it', () => {
    const plan = planShots(365, [], Infinity, 1);
    expect(plan).toHaveLength(365);
    expect(plan.slice(1, -1).every((s) => Math.abs(s.end - s.start - 1) < 1e-6)).toBe(true);
    expect(plan.at(-1)!.end).toBeCloseTo(367.5, 5);
  });
  it('one item is one shot', () => {
    expect(planShots(1, beatsAt(120, 30), 30)).toHaveLength(1);
    expect(planShots(0, [], 30)).toEqual([]);
  });
});

describe('words and frame', () => {
  it('wraps a long greeting by width', () => {
    expect(wrapWords('Happy New Year from all of us', 10, (s) => s.length)).toEqual(['Happy New', 'Year from', 'all of us']);
  });
  it('fades a line in over 0.6 s and out at the film end', () => {
    expect(lineAlpha(0.3, 0.3)).toBe(0);
    expect(lineAlpha(0.6, 0.3)).toBeCloseTo(0.5, 5);
    expect(lineAlpha(2, 0.3, 10)).toBe(1);
    expect(lineAlpha(9.75, 0.3, 10)).toBeCloseTo(0.25, 5);
  });
  it('picks the frame by the majority, ties portrait', () => {
    expect(frameFor('auto', [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }])).toEqual([1080, 1920]);
    expect(frameFor('auto', [{ width: 1920, height: 1080 }, { width: 1920, height: 1080 }, { width: 1080, height: 1920 }])).toEqual([1920, 1080]);
    expect(frameFor('1:1', [])).toEqual([1080, 1080]);
  });
  it('sorts the dropped files into photos, clips and a song', () => {
    expect(isPhoto({ type: '', name: 'IMG_1.HEIC' })).toBe(true);
    expect(isClip({ type: 'video/quicktime', name: 'a.mov' })).toBe(true);
    expect(isSong({ type: '', name: 'x.m4a' })).toBe(true);
    expect(isClip({ type: '', name: 'x.m4a' })).toBe(false);
  });
});

