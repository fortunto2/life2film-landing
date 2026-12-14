import type { APIRoute } from 'astro';
import { rssResponse } from 'superduper-site-kit/rss';
import { feedFor } from '../lib/feeds';

export const GET: APIRoute = async () => rssResponse(await feedFor('en'));
