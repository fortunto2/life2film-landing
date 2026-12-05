import type { APIRoute } from 'astro';
import { serviceWorker } from 'superduper-tools/pwa';

/**
 * The service worker. `version` is the build time, so each deploy replaces the page cache (heavy files
 * keep their own cache, see the package). Served no-cache (public/_headers) so a new one is found fast.
 */
const VERSION = new Date().toISOString().slice(0, 16).replace(/\D/g, '');

export const GET: APIRoute = () =>
  new Response(serviceWorker({ version: VERSION, staticVersion: '1' }), {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
