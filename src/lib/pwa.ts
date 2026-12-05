import { iconSet, siteManifest, toolManifest, type ManifestOptions } from 'superduper-tools/pwa';
import { toolById } from 'superduper-tools/registry';
import { toolName } from './tools/index';
import { TOOL } from './tools';
import type { Lang } from '../i18n';

/**
 * The install identity of life2film.com: one place for the colors and icons every manifest shares.
 * #000023 is the brand mark's own background; the icons are rendered from it by scripts/pwa-icons.sh.
 */
export const PWA: ManifestOptions = {
  siteName: 'Life2Film',
  themeColor: '#000023',
  backgroundColor: '#000023',
  icons: iconSet('/pwa/'),
  shortcuts: 4,
  description: 'Free video and audio tools that run in your browser, and the Life2Film app.',
};

const JSON_HEADERS = { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' };

export const siteManifestResponse = (): Response =>
  new Response(JSON.stringify(siteManifest('life2film', PWA), null, 2), { headers: JSON_HEADERS });

/** A tool's own app manifest in `lang` (scope = its page path). 404 for a slug the registry lacks. */
export function toolManifestResponse(slug: string, lang: Lang): Response {
  const row = toolById(slug);
  const base = TOOL[slug];
  if (!row || !base) return new Response('Not found', { status: 404 });
  const m = toolManifest(row, lang, { ...PWA, name: toolName(slug, lang, base.name) });
  return new Response(JSON.stringify(m, null, 2), { headers: JSON_HEADERS });
}
