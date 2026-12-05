import type { APIRoute } from 'astro';
import { siteManifestResponse } from '../lib/pwa';

export const GET: APIRoute = () => siteManifestResponse();
