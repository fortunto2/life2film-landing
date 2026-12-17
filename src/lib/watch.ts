import { localePath, type Lang } from '../i18n';
import { TOOLS } from './tools';
import { localesFor, toolName, toolPath, TRANSLATIONS } from './tools/index';
import { TOOL_SHORTS, shortFiles } from './tool-videos';

const origin = 'https://life2film.com';
export const watchPath = (slug: string, lang: Lang = 'en') => localePath(lang, `/watch/${slug}/`);
export const watchLocales = (slug: string) => localesFor(slug).filter(lang =>
  lang === 'en' || TOOL_SHORTS[slug]?.langs?.includes(lang));

export const videos = TOOLS.filter(t => TOOL_SHORTS[t.slug]).flatMap(tool => {
  const { slug } = tool;
  const locales = watchLocales(slug);
  const short = TOOL_SHORTS[slug];
  return locales.map(lang => {
    const files = shortFiles(slug, lang);
    const name = toolName(slug, lang, tool.name);
    const seconds = short.lang_seconds?.[lang] ?? short.seconds;
    const video = {
      url: origin + watchPath(slug, lang),
      name: `${name} · ${Math.round(seconds)} s`,
      description: TRANSLATIONS[lang]?.[slug]?.blurb ?? tool.blurb,
      contentUrl: origin + files.mp4,
      thumbnailUrl: origin + files.poster,
      duration: `PT${seconds}S`,
      inLanguage: lang,
      uploadDate: short.lang_at?.[lang] ?? short.uploaded,
    };
    return { slug, lang, locales, name, seconds, files, toolUrl: toolPath(lang, slug), video };
  });
});

/**
 * Which watch pages Google may index: the English ones only.
 * Rustam, 2026-12-17: 307 watch pages were too many. A dubbed film already plays, with its
 * VideoObject, on the localized tool page, so a localized watch page only competed with that page
 * on the same query, with ~30 words of its own. Those pages stay for the player's feed: noindex,
 * outside both sitemaps (astro.config.mjs filter, video-sitemap.xml.ts) and without hreflang.
 * The English 52 are the cross-site feed (read 31 Dec).
 */
export const indexedWatch = (lang: Lang) => lang === 'en';
