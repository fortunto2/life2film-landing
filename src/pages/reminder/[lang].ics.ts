import type { APIRoute } from 'astro';
import type { Lang } from '../../i18n';
import { REMINDER, icsFile } from '../../data/daily-reminder';

export const getStaticPaths = () => Object.keys(REMINDER).map((lang) => ({ params: { lang } }));

export const GET: APIRoute = ({ params }) =>
  new Response(icsFile(params.lang as Lang), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
