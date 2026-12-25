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

  test('a post that lists what the chat sends to a cloud model lists every kind of data', () => {
    // The app side: DirectorOS `PhotosService.ListedAsset`, `photos://albums`, `seen` in va-agent `file_action.rs`.
    const lists = posts
      .flatMap((f) => readFileSync(join(root, 'blog', f), 'utf8').split('\n\n').map((text) => ({ f, text: text.replace(/\s+/g, ' ') })))
      .filter(({ text }) => /counts, dates/.test(text));
    expect(lists.map(({ f }) => f)).toEqual(['life2film-presets.md', 'where-your-footage-goes.md']);
    for (const { f, text } of lists) {
      for (const kind of [/file (names|and album names)/, /album names/, /recognised in a clip/, /coordinates/, /transcript/, /frames/]) expect(text, f).toMatch(kind);
    }
  });

  test('articlesAbout puts the articles mostly about a tool first', () => {
    const about = articlesAbout('bpm-detector');
    expect(about.length).toBeGreaterThan(3);
    const first = about.map((a) => a.tools.indexOf('bpm-detector'));
    expect(first).toEqual([...first].sort((x, y) => x - y));
  });
});

/**
 * The holiday articles against the app they describe (Life2Film 1.34, DirectorOS `MontageOccasion.rows`,
 * `Holiday.winterLead`, `ProCatalog.makesFilm`, `EndCard`). The facts are written once, here:
 * - a film with the year as its period is free at any length; any other period, the holiday's days
 *   included, is free up to one minute;
 * - en, es, pt and id phones keep Christmas as the winter holiday: no "Happy New Year" row, a
 *   "Christmas" row from 25 December to 10 January. ru and tr phones keep New Year;
 * - a phone set to a New Year region (TR, JP) has "New Year holidays" instead, from 1 to 10 January
 *   only and titled "Happy New Year": it never shares the Christmas row's dates or title;
 * - "Your year in film" leads the year list from 1 December to 15 January, the chronicle otherwise;
 * - a free film ends with a two-second Life2Film card.
 */
const read = (path: string) => readFileSync(join(root, `${path}.md`), 'utf8');

/** "Free at any length" said with the period it depends on. */
const YEAR_FREE = {
  en: 'With the year chosen as the period, the film is free at any length',
  es: 'Con el año elegido como periodo, la película es gratis sin importar cuánto dure',
  pt: 'Com o ano escolhido como período, o filme é grátis em qualquer duração',
  ru: 'Если период в приложении год, фильм бесплатный при любой длине',
  tr: 'Dönem olarak yıl seçiliyse film her uzunlukta ücretsizdir',
};
const YEAR_FILM_PAGES: [keyof typeof YEAR_FREE, string][] = [
  ...(['en', 'es', 'pt', 'ru', 'tr'] as const).map((l) => [l, `guides/${l}/new-year-video`] as [typeof l, string]),
  ...(['en', 'es', 'pt'] as const).map((l) => [l, `guides/${l}/christmas-greeting-video`] as [typeof l, string]),
  ['en', 'blog/video-christmas-card'],
  ['en', 'blog/christmas-slideshow-iphone'],
];
const LONGER_IS_PRO = /longer versions are in Pro|versiones más largas,? (están )?en Pro|versões mais longas (estão|ficam) no Pro|длинные версии входят в Pro|daha uzun sürümler Pro/;

describe('holiday articles say what the app does', () => {
  test.each(YEAR_FILM_PAGES)('%s %s: the film of the year is free at any length', (lang, page) => {
    expect(read(page)).toContain(YEAR_FREE[lang]);
    expect(read(page)).not.toMatch(LONGER_IS_PRO);
  });

  test.each([
    ['en', '**Happy New Year**', '**Your year in film**', '**Christmas**'],
    ['es', '**Feliz Año Nuevo**', '**Tu año en una película**', '**Navidad**'],
    ['pt', '**Feliz Ano Novo**', '**Seu ano em filme**', '**Natal**'],
  ])('%s New Year guide names the rows its phones show', (lang, absent, year, recap) => {
    const text = read(`guides/${lang}/new-year-video`);
    expect(text).not.toContain(absent);
    expect(text).toContain(year);
    expect(text).toContain(recap);
  });

  test.each([
    ['en', '**Christmas**', 'from 25 December to 10 January', '«Merry Christmas»', 'New Year holidays'],
    ['es', '**Navidad**', 'del 25 de diciembre al 10 de enero', '«Feliz Navidad»', 'Fiestas de Año Nuevo'],
    ['pt', '**Natal**', 'de 25 de dezembro a 10 de janeiro', '«Feliz Natal»', 'Feriados de Ano Novo'],
  ])('%s New Year guide: the Christmas row has its own dates and title, not the New Year row\'s', (lang, row, dates, title, other) => {
    const recap = read(`guides/${lang}/new-year-video`).split('\n').find((p) => p.includes(row));
    expect(recap).toContain(dates);
    expect(recap).toContain(title);
    expect(recap).not.toContain(other);
  });

  test.each([
    ['guides/en/new-year-video', 'free up to one minute'],
    ['guides/en/christmas-greeting-video', 'free up to one minute'],
    ['blog/family-christmas-video-ideas', 'free up to one minute'],
    ['guides/es/new-year-video', 'gratis hasta un minuto'],
    ['guides/es/christmas-greeting-video', 'gratis hasta un minuto'],
    ['guides/pt/new-year-video', 'grátis até um minuto'],
    ['guides/pt/christmas-greeting-video', 'grátis até um minuto'],
    ['guides/ru/new-year-video', 'до минуты бесплатный'],
    ['guides/tr/new-year-video', 'bir dakikaya kadar ücretsiz'],
  ])('%s: the film of the holiday itself is free up to one minute', (page, limit) => {
    // The paragraph about the days after the holiday, not the one about the year.
    const recap = read(page).split('\n').filter((p) => !Object.values(YEAR_FREE).some((s) => p.includes(s)));
    expect(recap.join('\n')).toContain(limit);
  });

  test.each([
    ['ru', '**Год в кадрах**', '**Ваш год одним фильмом**'],
    ['es', '**El año en imágenes**', '**Tu año en una película**'],
    ['pt', '**O ano em quadros**', '**Seu ano em filme**'],
    ['id', '**Setahun dalam bingkai**', '**Tahunmu dalam film**'],
    ['tr', '**Kareler hâlinde yıl**', '**Yılının filmi**'],
  ])('%s year in review: the year film leads the list in its season, not the chronicle', (lang, chronicle, year) => {
    const line = read(`guides/${lang}/year-in-review-video`).split('\n').find((p) => p.includes(chronicle));
    expect(line).toContain(year);
    expect(line).toMatch(/\b15\b/);
  });

  test.each([['ru', '**С Новым годом**'], ['tr', '**Mutlu yıllar**']])(
    '%s year in review: the New Year film of a year is the greeting row', (lang, row) => {
      expect(read(`guides/${lang}/year-in-review-video`)).toContain(row);
    });

  test('the free video card names the logo card at its end', () => {
    expect(read('blog/video-christmas-card')).toContain('two-second Life2Film card');
  });
});
