import { describe, expect, it } from 'vitest';
import { pickSize, smallerSizes } from './resize-pick';

const SIZES = [3840, 2560, 1920, 1280, 854, 640];

describe('smallerSizes', () => {
  it('keeps only sizes strictly below the source edge', () => {
    expect(smallerSizes(SIZES, 1920)).toEqual([1280, 854, 640]);
    expect(smallerSizes(SIZES, 1280)).toEqual([854, 640]);
    expect(smallerSizes(SIZES, 640)).toEqual([]);
  });
  it('allows every size when the source could not be measured', () => {
    expect(smallerSizes(SIZES, 0)).toEqual(SIZES);
  });
});

describe('pickSize', () => {
  it('keeps the wanted size while it shrinks the source', () => {
    expect(pickSize(SIZES, 3840, 1280)).toBe(1280);
    expect(pickSize(SIZES, 0, 1280)).toBe(1280);
  });
  it('moves to the largest size that shrinks a 720p clip', () => {
    expect(pickSize(SIZES, 1280, 1280)).toBe(854);
    expect(pickSize(SIZES, 960, 1280)).toBe(854);
  });
  it('says none when the source is already the smallest', () => {
    expect(pickSize(SIZES, 640, 1280)).toBeNull();
    expect(pickSize(SIZES, 480, 640)).toBeNull();
  });
});
