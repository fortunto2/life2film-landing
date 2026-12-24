import { beforeAll, describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { onRequestGet as invitePage } from '../../../functions/r/[code].js';
import { onRequestGet as inviteCount } from '../../../functions/api/r/[code].js';

/** life2film.com/r/<CODE> through its handlers, with the counter's KV in memory. */
const kv = () => {
  const m = new Map<string, string>();
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) };
};
const open = async (code: string, REFERRALS = kv()) => {
  const pending: Promise<unknown>[] = [];
  const res = await invitePage({
    params: { code },
    env: { REFERRALS },
    request: new Request(`https://life2film.com/r/${code}`),
    waitUntil: (p: Promise<unknown>) => void pending.push(p),
  });
  await Promise.all(pending);
  return { res, html: await res.text(), REFERRALS };
};

describe('the invite page', () => {
  let html = '';
  beforeAll(async () => { html = (await open('ANNA')).html; });

  it('counts the store tap under the code', () => {
    const button = html.match(/<a class="get"[^>]*>/)?.[0] ?? '';
    expect(button).toContain('ct=r-ANNA&mt=8"');
    expect(button).toContain('data-sda-event="app_store_opened"');
    expect(button).toContain('data-sda-placement="r-ANNA"');
  });

  it('is one code in any letter case: page, counter and answer', async () => {
    const { html: lower, REFERRALS } = await open('anna');
    expect(lower).toBe(html);
    await open('ANNA', REFERRALS);
    expect(REFERRALS.m.get('clicks:ANNA')).toBe('2');
    expect([...REFERRALS.m.keys()].sort()).toEqual(['clicks:ANNA', 'since:ANNA']);
    const answer = await inviteCount({ params: { code: 'aNNa' }, env: { REFERRALS } });
    expect(await answer.json()).toMatchObject({ code: 'ANNA', clicks: 2 });
  });

  it('gives a computer the QR of the same store link, and Android the waitlist, both with the code', async () => {
    const store = 'https://apps.apple.com/app/id6761656888?pt=128499174&ct=r-ANNA&mt=8';
    const qr = await QRCode.toString(store, { type: 'svg', margin: 1, width: 112, color: { dark: '#000000', light: '#ffffff' } });
    expect(html).toContain(qr);
    expect(html).toContain('href="/?utm_source=invite&amp;utm_campaign=r-ANNA#waitlist"');
    // The way to the site keeps the code too.
    expect(html).not.toContain('href="/"');
  });

  it('sends a string that is not a code to the home page and counts nothing', async () => {
    const { res, REFERRALS } = await open('no spaces!');
    expect(res.status).toBe(302);
    expect(REFERRALS.m.size).toBe(0);
  });
});
