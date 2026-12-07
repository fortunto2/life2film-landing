import { describe, expect, it } from 'vitest';
import { beatEnergies, firstDrop } from './music-cue';

/** A 4/4 grid at 120 BPM: beats every 0.5 s, bars every 2 s, loud from `loudFrom` (the core's test grid). */
function grid(duration: number, loudFrom: number) {
  const beats = Array.from({ length: duration * 2 }, (_, i) => i * 0.5);
  const downbeats = beats.filter((_, i) => i % 4 === 0);
  const energies = beats.map((t) => (t >= loudFrom ? 0.9 : 0.2));
  return { beats, downbeats, energies };
}

describe('firstDrop (port of video_core::music_cue)', () => {
  it('the first loud bar is the cue', () => {
    const g = grid(180, 60);
    expect(firstDrop(g.downbeats, g.beats, g.energies, 180, 30)).toBe(60);
  });
  it('a flat song has no drop', () => {
    const g = grid(180, 60);
    expect(firstDrop(g.downbeats, g.beats, g.beats.map(() => 0.5), 180, 30)).toBeNull();
  });
  it('a cue that would leave the video short of music is refused', () => {
    const g = grid(60, 30);
    expect(firstDrop(g.downbeats, g.beats, g.energies, 60, 45)).toBeNull();
  });
  it('a song loud from its first bar plays from the top', () => {
    const g = grid(180, 0);
    expect(firstDrop(g.downbeats, g.beats, g.energies, 180, 30)).toBeNull();
  });
  it('a lift in the last 40% is not a start', () => {
    const g = grid(180, 120);
    expect(firstDrop(g.downbeats, g.beats, g.energies, 180, 10)).toBeNull();
  });
});

describe('beatEnergies', () => {
  it('measures the loud half as loud, scaled to 1', () => {
    const rate = 100;
    const samples = new Float32Array(400).map((_, k) => (k >= 200 ? 0.8 : 0.1) * (k % 2 ? 1 : -1));
    const e = beatEnergies(samples, rate, [0, 1, 2, 3]);
    expect(e[3]).toBeCloseTo(1);
    expect(e[0]).toBeCloseTo(0.125);
  });
});
