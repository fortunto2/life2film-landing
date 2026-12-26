import { describe, expect, it } from 'vitest';
import { offeredSizes, pickSize } from './resize-pick';

const SIZES = [3840, 2560, 1920, 1280, 854, 640];

describe('offeredSizes', () => {
  it('offers every size but the source\'s own', () => {
    expect(offeredSizes(SIZES, 1920)).toEqual([3840, 2560, 1280, 854, 640]);
    expect(offeredSizes(SIZES, 1280)).toEqual([3840, 2560, 1920, 854, 640]);
  });
  it('enlarges up to four times the longer edge', () => {
    expect(offeredSizes(SIZES, 640)).toEqual([2560, 1920, 1280, 854]);
    expect(offeredSizes(SIZES, 480)).toEqual([1920, 1280, 854, 640]);
    expect(offeredSizes(SIZES, 400)).toEqual([1280, 854, 640]);
  });
  it('never leaves a tiny source without a size', () => {
    expect(offeredSizes(SIZES, 144)).toEqual([640]);
  });
  it('allows every size when the source could not be measured', () => {
    expect(offeredSizes(SIZES, 0)).toEqual(SIZES);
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
  it('enlarges to the wanted size when nothing shrinks the source', () => {
    expect(pickSize(SIZES, 640, 1280)).toBe(1280);
    expect(pickSize(SIZES, 400, 1280)).toBe(1280);
  });
  it('takes the offered size nearest the wanted one when that is out of reach or the source\'s own', () => {
    expect(pickSize(SIZES, 144, 1280)).toBe(640);
    expect(pickSize(SIZES, 640, 640)).toBe(854);
  });
});
