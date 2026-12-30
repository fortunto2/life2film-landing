import { describe, expect, it } from 'vitest';
import { announcer, PROGRESS_GAP_S } from './announce';

describe('announcer', () => {
  it('reads a new line at once and the same line with other numbers now and then', () => {
    const next = announcer();
    expect(next('Working 1%', 0)).toBe('Working 1%');
    expect(next('Working 2%', 0.1)).toBeNull();
    expect(next('Working 60%', PROGRESS_GAP_S)).toBe('Working 60%');
    expect(next('Working 61%', PROGRESS_GAP_S + 1)).toBeNull();
    expect(next('Saved, 3.4 MB', PROGRESS_GAP_S + 1.1)).toBe('Saved, 3.4 MB');
  });
  it('reads the same refusal again after the line was taken off', () => {
    const next = announcer();
    expect(next('Choose a file', 0)).toBe('Choose a file');
    expect(next('', 1)).toBe('');
    expect(next('Choose a file', 1.5)).toBe('Choose a file');
  });
  it('reads two refusals that differ by a number', () => {
    const next = announcer();
    next('1.mp4 has no picture', 0, true);
    expect(next('2.mp4 has no picture', 1, true)).toBe('2.mp4 has no picture');
    expect(next('2.mp4 has no picture', 2, true)).toBe('2.mp4 has no picture');
  });
  it('works in a language without Latin letters', () => {
    const next = announcer();
    next('Готово 5%', 0);
    expect(next('جارٍ العمل 5%', 0.1)).toBe('جارٍ العمل 5%');
  });
});
