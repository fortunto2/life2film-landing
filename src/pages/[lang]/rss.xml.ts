import type { APIRoute } from 'astro';
import { rssResponse } from 'superduper-site-kit/rss';
import { defaultLang, type Lang } from '../../i18n';
import { feedFor, feedLangs } from '../../lib/feeds';

export async function getStaticPaths() {
  return (await feedLangs()).filter((l) => l !== defaultLang).map((lang) => ({ params: { lang } }));
}

export const GET: APIRoute = async ({ params }) => rssResponse(await feedFor(params.lang as Lang));
