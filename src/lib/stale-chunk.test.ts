import { describe, expect, it } from 'vitest';
import { shouldReload, STALE_CHUNK_WINDOW_MS } from './stale-chunk';

describe('shouldReload', () => {
  const now = 1_000_000_000;
  it('reloads when this tab never reloaded', () => {
    expect(shouldReload(null, '/tools/bpm-detector/', now)).toBe(true);
  });
  it('does not reload the same path again inside the window', () => {
    expect(shouldReload(`/tools/bpm-detector/|${now - 5_000}`, '/tools/bpm-detector/', now)).toBe(false);
    expect(shouldReload(`/tools/bpm-detector/|${now - STALE_CHUNK_WINDOW_MS}`, '/tools/bpm-detector/', now)).toBe(false);
  });
  it('reloads again after the window', () => {
    expect(shouldReload(`/tools/bpm-detector/|${now - STALE_CHUNK_WINDOW_MS - 1}`, '/tools/bpm-detector/', now)).toBe(true);
  });
  it('reloads on another path', () => {
    expect(shouldReload(`/tools/bpm-detector/|${now}`, '/tools/audio-to-video/', now)).toBe(true);
  });
  it('treats a broken record as none', () => {
    expect(shouldReload('garbage', '/tools/bpm-detector/', now)).toBe(true);
  });
});
