import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONFIRMATIONS_PER_HOUR,
  confirmationHourKey,
  deliverable,
  deviceOf,
  mailroomSource,
  mayConfirm,
  parseSignup,
} from './waitlist';
import { onRequestPost } from '../../functions/api/waitlist.js';

const ok = (data: Record<string, unknown>) => {
  const r = parseSignup(data);
  if (!r.ok) throw new Error(`refused: ${r.error}`);
  return r.signup;
};

describe('parseSignup', () => {
  it('reads a tool-page sign-up: platform picks the list, the tool is the source', () => {
    expect(ok({ email: ' Test+1@Example.com ', platform: 'windows', tool: 'fade-video', lang: 'ru' })).toEqual({
      email: 'test+1@example.com', reason: 'studio', platform: 'windows', tool: 'fade-video', lang: 'ru',
    });
    expect(ok({ email: 'a@b.co', platform: 'android' }).reason).toBe('android');
    expect(ok({ email: 'a@b.co', platform: 'linux' }).reason).toBe('studio');
  });

  it('keeps the home form working: an explicit reason wins, none means android', () => {
    expect(ok({ email: 'a@b.co', reason: 'studio' }).reason).toBe('studio');
    expect(ok({ email: 'a@b.co' })).toMatchObject({ reason: 'android', platform: '', tool: '', lang: 'en' });
  });

  it('drops values it does not know instead of storing them', () => {
    expect(ok({ email: 'a@b.co', platform: 'beos', tool: '../../etc', lang: '<script>' })).toMatchObject({
      platform: '', tool: '', lang: 'en',
    });
  });

  it('refuses a bad address and stores nothing for the honeypot', () => {
    expect(parseSignup({ email: 'nope' })).toMatchObject({ ok: false, status: 400 });
    expect(parseSignup({ email: `${'a'.repeat(250)}@b.co` })).toMatchObject({ ok: false, status: 400 });
    expect(parseSignup({ email: 'a@b.co', website: 'http://spam' })).toMatchObject({ ok: false, status: 204 });
  });
});

describe('mailroomSource and deliverable', () => {
  it('names the tool and platform for Mailroom', () => {
    expect(mailroomSource(ok({ email: 'a@b.co', platform: 'android', tool: 'boomerang-video' }))).toBe('life2film-tool-boomerang-video-android');
    expect(mailroomSource(ok({ email: 'a@b.co' }))).toBe('life2film-waitlist');
  });

  it('sends no confirmation to reserved test domains', () => {
    expect(deliverable('test+x@example.com')).toBe(false);
    expect(deliverable('x@mail.example.org')).toBe(false);
    expect(deliverable('x@foo.test')).toBe(false);
    expect(deliverable('x@gmail.com')).toBe(true);
    expect(deliverable('x@notexample.com')).toBe(true);
  });
});

describe('deviceOf', () => {
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36';
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
  const DROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Mobile Safari/537.36';
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  it('tells the five apart; an iPad says Macintosh but has touch', () => {
    expect(deviceOf(WIN, 0)).toBe('windows');
    expect(deviceOf(MAC, 0)).toBe('mac');
    expect(deviceOf(MAC, 5)).toBe('ios');
    expect(deviceOf(DROID, 5)).toBe('android');
    expect(deviceOf(IPHONE, 5)).toBe('ios');
    expect(deviceOf('Mozilla/5.0 (X11; Linux x86_64)', 0)).toBe('linux');
  });
});

describe('mayConfirm', () => {
  it('emails a new address once per list', () => {
    expect(mayConfirm('a@gmail.com', 'android', null, 0, 5)).toBe(true);
    expect(mayConfirm('a@gmail.com', 'android', { reason: 'android' }, 0, 5)).toBe(false);
    expect(mayConfirm('a@gmail.com', 'studio', { reason: 'android' }, 0, 5)).toBe(true);
  });
  it('stops at the hourly cap and for undeliverable addresses', () => {
    expect(mayConfirm('a@gmail.com', 'android', null, 4, 5)).toBe(true);
    expect(mayConfirm('a@gmail.com', 'android', null, 5, 5)).toBe(false);
  });
  it('defaults to five an hour, and a cap of 0 pauses every confirmation', () => {
    expect(CONFIRMATIONS_PER_HOUR).toBe(5);
    expect(mayConfirm('a@gmail.com', 'android', null, 0)).toBe(true);
    expect(mayConfirm('a@gmail.com', 'android', null, 0, 0)).toBe(false);
    expect(mayConfirm('a@example.com', 'android', null, 0)).toBe(false);
  });
  it('counts per UTC hour', () => {
    expect(confirmationHourKey(new Date('2026-12-14T19:59:59Z'))).toBe('confirm:2026-12-14T19');
    expect(confirmationHourKey(new Date('2026-12-14T20:00:00Z'))).toBe('confirm:2026-12-14T20');
  });
});

/** The Function with a KV in memory: who gets a confirmation email, and what the row remembers. */
describe('a sign-up that did not get its confirmation', () => {
  let rows: Map<string, { value: string; ttl?: number }>;
  let mails: string[];
  let mailroom: number;
  beforeEach(() => {
    rows = new Map();
    mails = [];
    mailroom = 200;
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T10:30:00Z') });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: string }) => {
      if (String(url).includes('siteverify')) return new Response(JSON.stringify({ success: true, hostname: 'life2film.com', action: 'waitlist' }));
      mails.push(`${String(url).split('/').at(-2)} ${JSON.parse(String(init?.body)).email}`);
      return new Response('{}', { status: mailroom });
    }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const WAITLIST = {
    get: async (k: string, type?: string) => {
      const row = rows.get(k);
      return row ? (type === 'json' ? JSON.parse(row.value) : row.value) : null;
    },
    put: async (k: string, value: string, o?: { expirationTtl?: number }) => void rows.set(k, { value, ttl: o?.expirationTtl }),
  };
  const row = () => JSON.parse([...rows].find(([k]) => k.startsWith('email:'))![1].value);
  let ip = 0;
  const signUp = async (reason: string) => {
    const pending: Promise<unknown>[] = [];
    const r = await onRequestPost({
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
      env: { WAITLIST, LINK_SALT: 'salt', TURNSTILE_SECRET: 's', MAILROOM_KEY: 'k' },
      request: new Request('https://life2film.com/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': `203.0.113.${++ip}` },
        body: JSON.stringify({ email: 'ana@life2film.com', reason, turnstile: 't' }),
      }),
    });
    await Promise.all(pending);
    expect(r.status).toBe(204);
  };

  it('over the hourly cap: nothing is sent, and the same address an hour later is mailed once', async () => {
    await WAITLIST.put(confirmationHourKey(new Date()), String(CONFIRMATIONS_PER_HOUR));
    await signUp('android');
    expect(mails).toEqual([]);
    vi.setSystemTime(new Date('2026-12-24T11:30:00Z'));
    await signUp('android');
    await signUp('android');
    expect(mails).toEqual(['frm_waitlistAndroid ana@life2film.com']);
    const sent = [...rows].filter(([k]) => k.startsWith('confirmed:android:'));
    expect(sent).toHaveLength(1);
    expect(sent[0][1].ttl).toBe(7 * 86_400);
  });

  it('after a Mailroom error the next try is mailed', async () => {
    mailroom = 502;
    await signUp('android');
    mailroom = 200;
    await signUp('android');
    await signUp('android');
    expect(mails).toHaveLength(2);
  });

  it('keeps both lists in the row and counts each once, also for a row from before the lists', async () => {
    await signUp('android');
    const since = row().since;
    // The older shape: one list, no `reasons`.
    const { reasons: _, ...old } = row();
    await WAITLIST.put([...rows.keys()].find((k) => k.startsWith('email:'))!, JSON.stringify(old));
    vi.setSystemTime(new Date('2026-12-24T10:40:00Z'));
    await signUp('studio');
    await signUp('android');
    expect(row().reasons).toEqual({ android: since, studio: '2026-12-24T10:40:00.000Z' });
    expect(rows.get('count:android')!.value).toBe('1');
    expect(rows.get('count:studio')!.value).toBe('1');
    expect(mails).toEqual(['frm_waitlistAndroid ana@life2film.com', 'frm_waitlistWindows ana@life2film.com']);
  });
});
