import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ARTICLES, TOPICS, articlesAbout } from './articles';
import { TOOLS } from './tools';

const root = join(__dirname, '..', 'content');
const posts = readdirSync(join(root, 'blog')).filter((f) => f.endsWith('.md'));
// A guide may exist in some locales only (year-in-review-video is Russian only): every slug in any locale.
const guideFile = (slug: string) =>
  readdirSync(join(root, 'guides')).map((l) => join(root, 'guides', l, `${slug}.md`)).find((f) => existsSync(f))!;
const guides = [...new Set(readdirSync(join(root, 'guides')).flatMap((l) => readdirSync(join(root, 'guides', l))))].filter((f) => f.endsWith('.md'));
const toolLinks = (text: string) => [...text.matchAll(/\]\((?:https:\/\/life2film\.com)?\/(?:[a-z]{2}\/)?tools\/([a-z0-9-]+)\/?[)#?]/g)].map((m) => m[1]);

describe('ARTICLES', () => {
  test('every blog post and every guide is listed once, under a topic that exists', () => {
    const keys = [...posts.map((f) => `blog/${f.replace(/\.md$/, '')}`), ...guides.map((f) => `guides/${f.replace(/\.md$/, '')}`)];
    expect(ARTICLES.map((a) => a.key).sort()).toEqual(keys.sort());
    for (const a of ARTICLES) expect(TOPICS.map((t) => t.id)).toContain(a.topic);
  });

  test('every tool named exists, at least one per article, none twice', () => {
    const slugs = new Set(TOOLS.map((t) => t.slug));
    for (const a of ARTICLES) {
      expect(a.tools.length, a.key).toBeGreaterThan(0);
      expect(new Set(a.tools).size, a.key).toBe(a.tools.length);
      for (const s of a.tools) expect(slugs.has(s), `${a.key}: ${s}`).toBe(true);
    }
  });

  test('a tool the text links inline is in the article\'s list (the text and the map agree)', () => {
    for (const a of ARTICLES) {
      const [kind, id] = a.key.split('/');
      const file = kind === 'blog' ? join(root, 'blog', `${id}.md`) : guideFile(id);
      for (const s of toolLinks(readFileSync(file, 'utf8'))) expect(a.tools, `${a.key} links ${s}`).toContain(s);
    }
  });

  test('articlesAbout puts the articles mostly about a tool first', () => {
    const about = articlesAbout('bpm-detector');
    expect(about.length).toBeGreaterThan(3);
    const first = about.map((a) => a.tools.indexOf('bpm-detector'));
    expect(first).toEqual([...first].sort((x, y) => x - y));
  });
});
