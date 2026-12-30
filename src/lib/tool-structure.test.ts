import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOOLS } from './tools';
import { TRANSLATIONS } from './tools/index';
import { CHROME } from './tools-i18n';

// Every tool is a set of files that must agree; `npm run new-tool` writes the set, this keeps it whole.
const en = new Set(readdirSync('src/pages/tools').filter((f) => f.endsWith('.astro') && f !== 'index.astro').map((f) => f.slice(0, -6)));
const local = new Set(readdirSync('src/pages/[lang]/tools').filter((f) => f.endsWith('.astro') && f !== 'index.astro').map((f) => f.slice(0, -6)));
const slugs = new Set(TOOLS.map((t) => t.slug));

describe('tool structure', () => {
  it('every tool has its English page, and every page a tool', () => {
    expect([...slugs].filter((s) => !en.has(s))).toEqual([]);
    expect([...en].filter((s) => !slugs.has(s))).toEqual([]);
  });
  it('a translated tool has its locale page (else the translation is never built)', () => {
    const missing = Object.values(TRANSLATIONS).flatMap((t) => Object.keys(t ?? {})).filter((s) => slugs.has(s) && !local.has(s));
    expect([...new Set(missing)]).toEqual([]);
  });
  it('every component marks its root as the film subject (studio capture films that block alone: no footer, no app offer)', () => {
    const unmarked = readdirSync('src/components/tools').filter((f) => !/<div class="tool" slot="tool" data-film="subject">/.test(readFileSync(`src/components/tools/${f}`, 'utf8')));
    expect(unmarked).toEqual([]);
  });
  it('a tool that takes a file works on a copy of it (Android Chrome withdraws the picked file before the save)', () => {
    // A ratchet: a tool that gains `mountTool` or `keepReadable` leaves this list in the same change, none joins it.
    const NOT_YET = ['BpmDetector', 'KeyFinder', 'VideoInfo'];
    const original = readdirSync('src/components/tools').filter((f) => {
      const src = readFileSync(`src/components/tools/${f}`, 'utf8');
      return /<ToolDrop\b|<Dropzone\b/.test(src) && !/\bmountTool\s*\(|\bkeepReadable\b/.test(src);
    }).map((f) => f.slice(0, -6));
    expect(original).toEqual(NOT_YET);
  });
  it('every file can be picked from the keyboard: no `hidden` file input, unless a script opens it (`<id>.click()`)', () => {
    const files = [...readdirSync('src/components/tools').map((f) => `src/components/tools/${f}`), 'src/components/toolkit/ToolDrop.astro'];
    const unreachable = files.flatMap((f) => {
      const src = readFileSync(f, 'utf8');
      return [...src.matchAll(/<input\b[^>]*type="file"[^>]*\bhidden\b[^>]*>/g)]
        .map((m) => m[0].match(/id="(\w+)"/)?.[1] ?? '?')
        // Opened on a condition that ends with the first pick (`&& !own`), it cannot be opened again.
        .filter((id) => !src.split('\n').some((line) => line.includes(`('${id}').click()`) && !/&& !\w+\)/.test(line))).map((id) => `${f}#${id}`);
    });
    expect(unreachable).toEqual([]);
  });
  it('the component each page names exists', () => {
    const broken = [...en].filter((s) => {
      const m = readFileSync(`src/pages/tools/${s}.astro`, 'utf8').match(/components\/tools\/(\w+)\.astro/);
      return m && !existsSync(`src/components/tools/${m[1]}.astro`);
    });
    expect(broken).toEqual([]);
  });
  it('a component whose script reads its words also renders them (toolWords() gives {} otherwise, and the first w.saved throws mid-run)', () => {
    const silent = readdirSync('src/components/tools').filter((f) => {
      const src = readFileSync(`src/components/tools/${f}`, 'utf8');
      return /\btoolWords\s*\(/.test(src) && !/<ToolStrings [^>]*words=\{/.test(src) && !src.includes('id="words" data-words=');
    });
    expect(silent).toEqual([]);
  });
  it('an app line written for one tool names a tool that exists (a mistyped slug falls back to the general line, silently)', () => {
    const stray = Object.values(CHROME).flatMap((c) => Object.keys(c.appAfterBy ?? {})).filter((s) => !slugs.has(s));
    expect([...new Set(stray)]).toEqual([]);
  });
  it('a dropzone label taken from the tool’s words exists in every language of that tool (ToolDrop falls back to «Choose a file» on undefined, silently)', () => {
    const gaps = readdirSync('src/components/tools').flatMap((f) => {
      const src = readFileSync(`src/components/tools/${f}`, 'utf8');
      const key = src.match(/<ToolDrop [^>]*label=\{words\.(\w+)\}/)?.[1];
      if (!key) return [];
      const rows = src.split('\n').filter((line) => /^\s+[a-z]{2}: \{/.test(line));
      return rows.filter((line) => !new RegExp(`\\b${key}: `).test(line)).map((line) => `${f} ${line.trim().slice(0, 2)}: no ${key}`);
    });
    expect(gaps).toEqual([]);
  });
  it('every tool page links its own manifest (a new tool cannot ship without being installable)', () => {
    // The tool pages render through ToolPage, which hands Base the manifest at the page's own path.
    expect(readFileSync('src/components/ToolPage.astro', 'utf8')).toMatch(/manifest=\{toolManifestPath\(path\)\}/);
    const own = [...en, ...local].filter((s) => !/<ToolPage\b/.test(readFileSync(`src/pages/${en.has(s) ? '' : '[lang]/'}tools/${s}.astro`, 'utf8')));
    expect(own).toEqual([]);
    // …and the endpoints that serve them are built from the same list as the pages.
    expect(existsSync('src/pages/tools/[tool]/manifest.webmanifest.ts')).toBe(true);
    expect(existsSync('src/pages/[lang]/tools/[tool]/manifest.webmanifest.ts')).toBe(true);
  });
  it('no scaffold TODO is left in a tool’s text', () => {
    expect(TOOLS.filter((t) => JSON.stringify(t).includes('TODO')).map((t) => t.slug)).toEqual([]);
  });
});
