import { describe, expect, it } from 'vitest';
import { mixInto } from './audio-mix';

describe('mixInto', () => {
  it('adds the own sound at its level and holds the sum inside [-1, 1]', () => {
    const music = Float32Array.from([0.5, 0.9, -0.9]);
    mixInto(music, Float32Array.from([0.5, 0.5, -0.5]), 0.5);
    expect(Array.from(music)).toEqual([0.75, 1, -1]);
  });
});
