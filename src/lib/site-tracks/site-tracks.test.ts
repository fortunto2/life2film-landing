import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRACKS, tracksOf, trackName, type TrackSet } from './index';

describe('our tracks', () => {
  it.each<[TrackSet, number]>([['christmas', 4], ['travel', 3]])('%s: each is a file on the site, a minute or so long, with its composition named in SOURCES.md', (set, atLeast) => {
    const sources = readFileSync(`public/audio/${set}/SOURCES.md`, 'utf8');
    expect(tracksOf(set).length).toBeGreaterThanOrEqual(atLeast);
    for (const t of tracksOf(set)) {
      expect(t.file).toBe(`/audio/${set}/${t.id}.m4a`);
      expect(statSync(`public${t.file}`).size).toBeGreaterThan(500_000);
      expect(t.seconds).toBeGreaterThan(50);
      expect(sources).toContain(`${t.id}.m4a | ${t.work}`);
    }
    expect(sources).toContain('CC0');
  });
  it('names a track in the page language, English where none was written', () => {
    const silent = TRACKS.find((t) => t.id === 'silent-night')!;
    expect(trackName(silent, 'ru')).toBe('Тихая ночь (Silent Night)');
    expect(trackName(silent, 'es')).toBe('Silent Night');
  });
  it('the Christmas pages start on the carols; add-music offers the travel set and starts on the own song', () => {
    for (const p of ['src/pages/tools/add-music-to-video.astro', 'src/pages/[lang]/tools/add-music-to-video.astro']) {
      expect(readFileSync(p, 'utf8')).not.toMatch(/\btracks\b/);
    }
    for (const p of ['src/pages/tools/add-christmas-music-to-video.astro', 'src/pages/[lang]/tools/add-christmas-music-to-video.astro']) {
      expect(existsSync(p) && readFileSync(p, 'utf8')).toMatch(/<Tool slot="tool"[^>]* tracks="christmas" \/>/);
    }
    const tool = readFileSync('src/components/tools/AddMusic.astro', 'utf8');
    expect(tool).toContain("tracks = 'travel'");
    expect(tool).toContain('{!christmas && <option value="own" selected>');
  });
});
