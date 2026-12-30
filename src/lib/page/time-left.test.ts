import { describe, expect, it } from 'vitest';
import { minutesLeft, secondsLeft } from './time-left';

describe('time left', () => {
  it('follows the speed of the run so far', () => {
    expect(secondsLeft(0.25, 60_000)).toBeCloseTo(180);
    expect(minutesLeft(0.25, 60_000)).toBe(3);
    expect(minutesLeft(0.1, 61_000)).toBe(10); // 549 s: said longer, never shorter
  });
  it('says nothing before the run has a speed, nor once it is over', () => {
    expect(minutesLeft(0.2, 4_000)).toBeNull();
    expect(minutesLeft(0.001, 60_000)).toBeNull();
    expect(minutesLeft(1, 60_000)).toBeNull();
    expect(minutesLeft(NaN, 60_000)).toBeNull();
  });
  it('calls the last minute zero', () => {
    expect(minutesLeft(0.9, 60_000)).toBe(0);
  });
});
