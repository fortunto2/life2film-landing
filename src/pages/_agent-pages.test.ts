// The underscore keeps Astro from building this file as a page.
import { describe, expect, it, vi } from 'vitest';

// The build reads the Studio release from GitHub and the MCP server reports each call: neither in a test.
vi.mock('../lib/studio-release', () => ({ studioRelease: async () => null }));
vi.mock('superduper-site-kit/mcp-events', () => ({ countMcp: () => {} }));

import { onRequest } from '../../functions/mcp';
import { GET as llms } from './llms.txt';
import { GET as llmsFull } from './llms-full.txt';
import { MCP_TOOLS, agentCard, agentPolicyText, mcpServerCard } from '../lib/agent';
import { TOOLS } from '../lib/tools';

type Route = typeof llms;
const page = async (route: Route) => (await route({} as Parameters<Route>[0])).text();

/** What the MCP server itself answers to tools/list. */
async function served(): Promise<string[]> {
  const request = new Request('https://life2film.com/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  const answer = await onRequest({ request, env: {}, waitUntil: () => {} } as unknown as Parameters<typeof onRequest>[0]);
  const { result } = (await answer.json()) as { result: { tools: { name: string }[] } };
  return result.tools.map((t) => t.name);
}

describe('what the site tells agents', () => {
  it('llms.txt sends people to the released iPhone app and names the macOS that Studio needs', async () => {
    const install = (await page(llms)).split('\n## Install\n')[1];
    expect(install).toContain('https://apps.apple.com/app/id6761656888?pt=128499174&ct=llms&mt=8');
    expect(install).not.toMatch(/pending review|submitted/i);
    expect(install).toContain('macOS 15+');
  });

  it('llms-full.txt counts the tools it lists', async () => {
    const body = await page(llmsFull);
    expect(body).toContain(`${TOOLS.length} browser tools`);
    expect(body.match(/^Markdown: https:\/\/life2film\.com\/tools\//gm)).toHaveLength(TOOLS.length);
  });

  it('the cards and agents.txt name every tool the MCP server serves', async () => {
    const names = await served();
    expect(names).toContain('get_tool');
    expect(MCP_TOOLS.map((t) => t.id)).toEqual(names);
    expect(JSON.stringify(mcpServerCard())).toContain('"get_tool"');
    expect(JSON.stringify(agentCard())).toContain('"get_tool"');
    for (const name of names) expect(agentPolicyText()).toContain(name);
  });
});

describe('what the site says about the app and your footage', () => {
  it('names the optional chat instead of claiming there is nowhere to send anything', async () => {
    const { ui } = await import('../i18n');
    for (const [lang, t] of Object.entries(ui)) {
      expect(t.aboutP5, lang).not.toMatch(/no server|servidor|tidak ada server|sunucu|خادم|сервера нет/);
      expect(t.privNote.split(/[.!] /).length, lang).toBeGreaterThanOrEqual(3); // plan, upload, chat
    }
    const analysis = (await page(llms)).split('- The analysis is local.')[1].split('\n- ')[0];
    expect(analysis).toContain('optional chat');
    expect(analysis).not.toContain('no server');
  });
});
