import type { APIRoute, GetStaticPaths } from 'astro';
import { TOOLS } from '../../../../lib/tools';
import { toolLangPaths } from '../../../../lib/tools/index';
import { toolManifestResponse } from '../../../../lib/pwa';
import type { Lang } from '../../../../i18n';

// One manifest per built locale page, from the same list that builds the pages.
export const getStaticPaths: GetStaticPaths = () =>
  TOOLS.flatMap((tool) => toolLangPaths(tool.slug).map((p) => ({ params: { lang: p.params.lang, tool: tool.slug } })));

export const GET: APIRoute = ({ params }) => toolManifestResponse(params.tool as string, params.lang as Lang);
