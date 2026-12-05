import type { APIRoute, GetStaticPaths } from 'astro';
import { TOOLS } from '../../../lib/tools';
import { toolManifestResponse } from '../../../lib/pwa';

// A tool is its own installable app: this manifest's scope is the tool's page (see lib/pwa.ts).
export const getStaticPaths: GetStaticPaths = () => TOOLS.map((tool) => ({ params: { tool: tool.slug } }));

export const GET: APIRoute = ({ params }) => toolManifestResponse(params.tool as string, 'en');
