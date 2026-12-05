import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOOL_VIDEOS, isoDuration, videoFiles } from './tool-videos';
import { TOOL } from './tools';

describe('tool videos', () => {
  it('every film names a real tool and has its three files in public/', () => {
    for (const slug of Object.keys(TOOL_VIDEOS)) {
      expect(TOOL[slug], slug).toBeTruthy();
      for (const f of Object.values(videoFiles(slug))) {
        expect(existsSync(`public${f}`), f).toBe(true);
        expect(statSync(`public${f}`).size, f).toBeGreaterThan(10_000);
      }
    }
  });
  it('keeps the page light: a page film is under 6 MB and under 60 s', () => {
    for (const [slug, v] of Object.entries(TOOL_VIDEOS)) {
      expect(statSync(`public${videoFiles(slug).mp4}`).size, slug).toBeLessThan(6_000_000);
      expect(v.seconds, slug).toBeLessThanOrEqual(60);
    }
  });
  it('writes schema.org durations in whole seconds, rounded up', () => {
    expect(isoDuration(22.3)).toBe('PT23S');
    expect(isoDuration(20)).toBe('PT20S');
  });
});
