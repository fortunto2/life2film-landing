import { afterEach, describe, expect, it, vi } from 'vitest';
import { PER_NETWORK_HOUR } from './turnstile';
// Pages Functions in plain JS, tested through their handlers. The checks themselves are tested in
// superduper-site-kit (src/turnstile.test.ts); here: that both Functions refuse before they act.
import { onRequestPost as waitlistPost } from '../../functions/api/waitlist.js';
import { onRequestPost as phoneLinkPost } from '../../functions/api/phone-link.js';

const noop = () => {};
const good = { success: true, hostname: 'life2film.com', action: 'waitlist' };

/** The Functions, end to end with a KV in memory and fetch stubbed: what a bot can make us do. */
describe('the mail-sending Functions', () => {
  const kv = () => {
    const m = new Map<string, string>();
    return {
      m,
      get: async (k: string, type?: string) => (m.has(k) ? (type === 'json' ? JSON.parse(m.get(k)!) : m.get(k)) : null),
      put: async (k: string, v: string) => void m.set(k, v),
    };
  };
  const post = (body: Record<string, unknown>, ip = '203.0.113.7') =>
    new Request('https://life2film.com/api/waitlist', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, referer: 'https://life2film.com/' },
      body: JSON.stringify(body),
    });
  const stubFetch = (siteverify: unknown) => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(String(url));
      return String(url).includes('siteverify') ? new Response(JSON.stringify(siteverify)) : new Response('{}');
    }));
    return calls;
  };
  afterEach(() => vi.unstubAllGlobals());

  it('waitlist: no token or a bad one is 400 with nothing stored or mailed', async () => {
    const calls = stubFetch({ success: false });
    const WAITLIST = kv();
    const env = { WAITLIST, LINK_SALT: 'salt', TURNSTILE_SECRET: 's', MAILROOM_KEY: 'k' };
    expect((await waitlistPost({ waitUntil: noop, request: post({ email: 'a@life2film.com' }), env })).status).toBe(400);
    expect((await waitlistPost({ waitUntil: noop, request: post({ email: 'a@life2film.com', turnstile: 'bad' }), env })).status).toBe(400);
    expect(WAITLIST.m.size).toBe(0);
    expect(calls.filter((u) => u.includes('mailroom'))).toEqual([]);
  });

  it('waitlist: a good token stores the sign-up; the network is stopped after the hourly cap', async () => {
    stubFetch(good);
    const WAITLIST = kv();
    const env = { WAITLIST, LINK_SALT: 'salt', TURNSTILE_SECRET: 's', MAILROOM_KEY: 'k' };
    for (let i = 0; i < PER_NETWORK_HOUR; i++) {
      expect((await waitlistPost({ waitUntil: noop, request: post({ email: `p${i}@life2film.com`, turnstile: 't' }), env })).status).toBe(204);
    }
    expect((await waitlistPost({ waitUntil: noop, request: post({ email: 'late@life2film.com', turnstile: 't' }), env })).status).toBe(429);
    expect([...WAITLIST.m.keys()].filter((k) => k.startsWith('email:'))).toHaveLength(PER_NETWORK_HOUR);
    expect((await waitlistPost({ waitUntil: noop, request: post({ email: 'other@life2film.com', turnstile: 't' }, '198.51.100.1'), env })).status).toBe(204);
  });

  it('waitlist: a form post without JavaScript goes back to the form with the retry line', async () => {
    stubFetch(good);
    const request = new Request('https://life2film.com/api/waitlist', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', referer: 'https://life2film.com/ru/' },
      body: 'email=a%40life2film.com&reason=android',
    });
    const r = await waitlistPost({ waitUntil: noop, request, env: { WAITLIST: kv(), LINK_SALT: 'salt', TURNSTILE_SECRET: 's' } });
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('https://life2film.com/ru/#waitlist-retry');
  });

  it('phone-link: no token is 400 and Mailroom is never called', async () => {
    const calls = stubFetch({ success: false });
    const WAITLIST = kv();
    const env = { WAITLIST, LINK_SALT: 'salt', TURNSTILE_SECRET: 's', MAILROOM_KEY: 'k' };
    expect((await phoneLinkPost({ request: post({ email: 'a@life2film.com', tool: 'fade-video' }), env })).status).toBe(400);
    expect(calls.filter((u) => u.includes('mailroom'))).toEqual([]);
    expect(WAITLIST.m.size).toBe(0);
  });
});
