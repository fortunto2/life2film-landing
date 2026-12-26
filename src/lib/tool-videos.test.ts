import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOOL_SHORTS, TOOL_VIDEOS, isoDuration, shortFiles, videoFiles } from './tool-videos';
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
  it('every vertical film names a real tool, has its mp4 and poster, under 4 MB and 45 s', () => {
    for (const [slug, v] of Object.entries(TOOL_SHORTS)) {
      expect(TOOL[slug], slug).toBeTruthy();
      for (const f of ['en', ...(TOOL_SHORTS[slug].langs ?? [])].flatMap((l) => Object.values(shortFiles(slug, l)))) expect(statSync(`public${f}`).size, f).toBeGreaterThan(5_000);
      // under 15 KB a poster is a heading on an empty screen: the frame fell between two slides (27 of them until 26 Dec 2026)
      for (const l of ['en', ...(TOOL_SHORTS[slug].langs ?? [])]) expect(statSync(`public${shortFiles(slug, l).poster}`).size, `${slug} ${l}`).toBeGreaterThan(15_000);
      expect(statSync(`public${shortFiles(slug).mp4}`).size, slug).toBeLessThan(4_000_000);
      expect(v.seconds, slug).toBeLessThanOrEqual(45);
    }
  });
  // Rustam, 2026-12-26: every tool has a demo film. A new tool ships with one: docs/tool-films-factory.md, "A new tool's film".
  it('every tool page has a demo film', () => {
    const pages = readdirSync('src/pages/tools').filter((f) => f.endsWith('.astro') && f !== 'index.astro').map((f) => f.replace('.astro', ''));
    expect(pages.length).toBeGreaterThan(50);
    expect(pages.filter((slug) => !TOOL_SHORTS[slug])).toEqual([]);
  });
  // Rustam, 2026-12-27: a film on the site is our own file; YouTube is for promotion only.
  it('no page embeds YouTube, and every site film is there and fits Pages', () => {
    const sources = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(astro|tsx?|mdx?)$/.test(f) && !f.endsWith('.test.ts'));
    expect(sources.length).toBeGreaterThan(200);
    expect(sources.filter((f) => /youtube(-nocookie)?\.com\/embed/.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
    for (const f of ['studio-en.mp4', 'studio-ru.mp4', 'life2film-2014.mp4']) {
      expect(statSync(`public/video/film/${f}`).size, f).toBeGreaterThan(1_000_000);
      expect(statSync(`public/video/film/${f}`).size, f).toBeLessThan(25 * 1024 * 1024);
    }
  });
  it('writes schema.org durations in whole seconds, rounded up', () => {
    expect(isoDuration(22.3)).toBe('PT23S');
    expect(isoDuration(20)).toBe('PT20S');
  });
});
