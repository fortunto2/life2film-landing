import { describe, expect, it } from 'vitest';
import { boomerangTimes, boomerangWindow } from './boomerang';

describe('boomerangTimes', () => {
  it('goes forward then back without repeating the turnaround frames', () => {
    const t = boomerangTimes(0.1, 1, 1); // 3 forward frames at 30 fps: 0, 0.033, 0.067
    expect(t).toEqual([0, 0.033, 0.067, 0.033]);
  });
  it('loops seamlessly: the cycle ends one frame after the start', () => {
    const t = boomerangTimes(1, 3, 1);
    const cycle = t.length / 3;
    expect(t[cycle]).toBe(0);
    expect(t[cycle - 1]).toBeCloseTo(1 / 30, 3);
  });
  it('speed 2 takes every other frame', () => {
    expect(boomerangTimes(1, 1, 2).length).toBe(15 + 13);
  });
});

describe('boomerangWindow', () => {
  it('starts where asked when 6 seconds fit after it', () => {
    expect(boomerangWindow(20, 7.5)).toEqual({ from: 7.5, len: 6 });
  });
  it('slides back from the end so the window stays 6 seconds long', () => {
    expect(boomerangWindow(10, 8)).toEqual({ from: 4, len: 6 });
  });
  it('a clip shorter than 6 seconds is used whole, from 0', () => {
    expect(boomerangWindow(4, 3)).toEqual({ from: 0, len: 4 });
  });
  it('a negative or empty start means the beginning', () => {
    expect(boomerangWindow(20, -2)).toEqual({ from: 0, len: 6 });
    expect(boomerangWindow(20, Number.NaN)).toEqual({ from: 0, len: 6 });
  });
});
