import { afterEach, describe, expect, it, vi } from 'vitest';
import { PER_NETWORK_HOUR, networkHourKey, tokenOf, verdict, verifyTurnstile } from './turnstile';
// Pages Functions in plain JS, tested through their handlers.
import { onRequestPost as waitlistPost } from '../../functions/api/waitlist.js';
import { onRequestPost as phoneLinkPost } from '../../functions/api/phone-link.js';

const noop = () => {};
const good = { success: true, hostname: 'life2film.com', action: 'waitlist' };

describe('tokenOf', () => {
  it('reads our field or Turnstile own, refuses empty and oversized', () => {
    expect(tokenOf({ turnstile: 'abc' })).toBe('abc');
    expect(tokenOf({ 'cf-turnstile-response': 'xyz' })).toBe('xyz');
    expect(tokenOf({})).toBe('');
    expect(tokenOf({ turnstile: 42 })).toBe('');
    expect(tokenOf({ turnstile: 'a'.repeat(2049) })).toBe('');
  });
});

describe('verdict', () => {
  it('passes our hostnames with the right action', () => {
    expect(verdict(good, 'waitlist').ok).toBe(true);
    expect(verdict({ ...good, hostname: 'www.life2film.com' }, 'waitlist').ok).toBe(true);
    expect(verdict({ ...good, hostname: 'abc123.life2film-site.pages.dev' }, 'waitlist').ok).toBe(true);
  });
  it('refuses a token solved on the other site sharing the widget, or for the other form', () => {
    expect(verdict({ ...good, hostname: 'superduperai.co' }, 'waitlist')).toMatchObject({ ok: false });
    expect(verdict({ ...good, hostname: 'evil-life2film.com' }, 'waitlist')).toMatchObject({ ok: false });
    expect(verdict(good, 'phone-link')).toMatchObject({ ok: false, why: 'action waitlist' });
  });
  it('refuses a failure and says why', () => {
    expect(verdict({ success: false, 'error-codes': ['timeout-or-duplicate'] }, 'waitlist')).toEqual({
      ok: false, why: 'timeout-or-duplicate',
    });
  });
});

describe('verifyTurnstile', () => {
  const answer = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body)));

  it('fails closed without a secret or a token, never calling Cloudflare', async () => {
    const f = answer(good);
    expect((await verifyTurnstile(undefined, 't', '1.2.3.4', 'waitlist', f)).ok).toBe(false);
    expect((await verifyTurnstile('s', '', '1.2.3.4', 'waitlist', f)).ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it('sends secret, token and ip to siteverify and reads the answer', async () => {
    const f = answer(good);
    expect((await verifyTurnstile('s3cret', 'tok', '1.2.3.4', 'waitlist', f)).ok).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    const body = init.body as FormData;
    expect([body.get('secret'), body.get('response'), body.get('remoteip')]).toEqual(['s3cret', 'tok', '1.2.3.4']);
  });
  it('fails closed when Cloudflare is unreachable', async () => {
    const f = vi.fn(async () => { throw new Error('down'); });
    expect((await verifyTurnstile('s', 't', '', 'waitlist', f)).ok).toBe(false);
  });
});

describe('networkHourKey', () => {
  const at = new Date('2026-12-14T19:30:00Z');
  it('keeps no IP and changes with the hour, the day and the salt', async () => {
    const k = await networkHourKey('wl', 'salt', '203.0.113.7', at);
    expect(k).toMatch(/^wlnet:[0-9a-f]{64}:19$/);
    expect(k).not.toContain('203.0.113.7');
    expect(await networkHourKey('wl', 'salt', '203.0.113.7', new Date('2026-12-14T19:59:00Z'))).toBe(k);
    expect(await networkHourKey('wl', 'salt', '203.0.113.7', new Date('2026-12-14T20:00:00Z'))).not.toBe(k);
    expect(await networkHourKey('wl', 'salt', '203.0.113.7', new Date('2026-12-15T19:30:00Z'))).not.toBe(k);
    expect(await networkHourKey('wl', 'other', '203.0.113.7', at)).not.toBe(k);
  });
});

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
