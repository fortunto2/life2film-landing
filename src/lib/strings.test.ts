import { describe, expect, it } from 'vitest';
import { baseName, fill } from './strings';

describe('fill', () => {
  it('substitutes every named value, numbers included', () => {
    expect(fill('Saved — {size}, {len}.', { size: '4.1 MB', len: '0:03' })).toBe('Saved — 4.1 MB, 0:03.');
    expect(fill('{n}% of {n}', { n: 42 })).toBe('42% of 42');
  });
  it('leaves a placeholder it has no value for, so a missing key is visible', () => {
    expect(fill('Could not — {msg}', {})).toBe('Could not — {msg}');
  });
});

describe('baseName', () => {
  it('drops only the last extension', () => {
    expect(baseName('clip.mp4')).toBe('clip');
    expect(baseName('clip.final.mov')).toBe('clip.final');
  });
  it('keeps a name that has no extension, and empties a bare dotfile', () => {
    expect(baseName('clip')).toBe('clip');
    expect(baseName('.mp4')).toBe('');
    expect(baseName('.mp4', 'video')).toBe('video');
    expect(baseName('clip.mp4', 'video')).toBe('clip');
  });
});
