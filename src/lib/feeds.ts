/**
 * RSS feeds (superduper-site-kit/rss): /rss.xml is the English blog and guides, /<lang>/rss.xml the
 * guides of a language that has any. Base.astro links the feed of the page's language when it exists.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import type { RssChannel, RssItem } from 'superduper-site-kit/rss';
import { defaultLang, languages, localePath, type Lang } from '../i18n';
import { guidesFor } from './guides';

export const SITE = 'https://life2film.com';

async function itemsFor(lang: Lang): Promise<RssItem[]> {
  const guides: RssItem[] = (await guidesFor(lang)).map((g) => ({
    title: g.data.title,
    link: localePath(lang, `/guides/${g.id.split('/')[1]}`),
    date: g.data.updated ?? g.data.date,
    description: g.data.description,
    category: 'guide',
  }));
  const blog: RssItem[] =
    lang === defaultLang
      ? (await getCollection('blog', ({ data }: CollectionEntry<'blog'>) => !data.draft)).map((p: CollectionEntry<'blog'>) => ({
          title: p.data.title,
          link: `/blog/${p.id}/`,
          date: p.data.date,
          description: p.data.description,
          category: 'blog',
        }))
      : [];
  const time = (i: RssItem) => new Date(i.date ?? 0).getTime() || 0;
  return [...blog, ...guides].sort((a, b) => time(b) - time(a));
}

export async function feedFor(lang: Lang): Promise<RssChannel> {
  return {
    title: lang === defaultLang ? 'Life2Film: blog and guides' : 'Life2Film: guides',
    site: SITE,
    self: localePath(lang, '/rss.xml').replace(/\/$/, ''),
    description: 'Articles and guides on making video montages from your phone, from Life2Film.',
    lang,
    home: localePath(lang, '/'),
    items: await itemsFor(lang),
  };
}

/** Languages that have a feed: English always, others when they have a guide. */
export async function feedLangs(): Promise<Lang[]> {
  const out: Lang[] = [];
  for (const lang of Object.keys(languages) as Lang[])
    if (lang === defaultLang || (await guidesFor(lang)).length) out.push(lang);
  return out;
}
