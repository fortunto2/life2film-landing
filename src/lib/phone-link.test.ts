import { afterEach, describe, expect, it, vi } from 'vitest';
import { ctFor, letterFor, parseLinkRequest } from './phone-link';
import { onRequestPost } from '../../functions/api/phone-link.js';

const ok = (data: Record<string, unknown>) => {
  const r = parseLinkRequest(data);
  if (!r.ok) throw new Error(`refused: ${r.error}`);
  return r.request;
};

describe('parseLinkRequest', () => {
  it('reads the address, the tool and the language', () => {
    expect(ok({ email: ' Ana@Mail.COM ', tool: 'video-splitter', lang: 'ru' })).toEqual({
      email: 'ana@mail.com', tool: 'video-splitter', lang: 'ru',
    });
  });

  it('drops a tool or language it does not know', () => {
    expect(ok({ email: 'a@b.co', tool: '../x', lang: 'xx' })).toEqual({ email: 'a@b.co', tool: '', lang: 'en' });
  });

  it('answers a filled honeypot as if sent, and refuses addresses that cannot receive mail', () => {
    expect(parseLinkRequest({ email: 'a@b.co', website: 'x' })).toMatchObject({ ok: false, status: 204 });
    expect(parseLinkRequest({ email: 'nope' })).toMatchObject({ ok: false, status: 400 });
    expect(parseLinkRequest({ email: 'a@example.com' })).toMatchObject({ ok: false, status: 400 });
  });
});

describe('the letter', () => {
  it('links through life2film.com/go with a campaign token per tool, within /go\'s 40 characters', () => {
    expect(ctFor('video-splitter')).toBe('mail-video-splitter');
    expect(ctFor('')).toBe('mail-site');
    const long = ctFor('a'.repeat(30) + '-bbbbbbbbbbbb');
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long).toMatch(/^[A-Za-z0-9_-]+[A-Za-z0-9_]$/);
    expect(letterFor({ email: 'a@b.co', tool: 'fade-video', lang: 'en' }).url).toBe('https://life2film.com/go/mail-fade-video');
  });

  it('is in the page language, with the link in both text and HTML, and right-to-left in Arabic', () => {
    const ru = letterFor({ email: 'a@b.co', tool: 'fade-video', lang: 'ru' });
    expect(ru.subject).toBe('Life2Film на iPhone');
    expect(ru.text).toContain('https://life2film.com/go/mail-fade-video');
    expect(ru.html).toContain('href="https://life2film.com/go/mail-fade-video"');
    expect(ru.html).not.toContain('dir="rtl"');
    expect(letterFor({ email: 'a@b.co', tool: '', lang: 'ar' }).html).toContain('dir="rtl"');
  });

});

describe('what the site keeps after sending the link', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stores no address, lets every row expire, and still sends one letter a day', async () => {
    const mails: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: string }) => {
      if (String(url).includes('siteverify')) return new Response(JSON.stringify({ success: true, hostname: 'life2film.com', action: 'phone-link' }));
      mails.push(String(init?.body));
      return new Response('{}');
    }));
    const rows = new Map<string, { value: string; ttl?: number }>();
    const WAITLIST = {
      get: async (k: string, type?: string) => {
        const row = rows.get(k);
        return row ? (type === 'json' ? JSON.parse(row.value) : row.value) : null;
      },
      put: async (k: string, value: string, o?: { expirationTtl?: number }) => void rows.set(k, { value, ttl: o?.expirationTtl }),
    };
    const env = { WAITLIST, LINK_SALT: 'salt', TURNSTILE_SECRET: 's', MAILROOM_KEY: 'k' };
    const send = () => onRequestPost({ env, request: new Request('https://life2film.com/api/phone-link', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' },
      body: JSON.stringify({ email: 'ana@life2film.com', tool: 'fade-video', lang: 'ru', turnstile: 't' }),
    }) });

    expect((await send()).status).toBe(204);
    expect((await send()).status).toBe(204);
    expect(mails).toHaveLength(1);
    const link = [...rows].filter(([k]) => k.startsWith('link:'));
    expect(link).toHaveLength(1);
    expect(Object.keys(JSON.parse(link[0][1].value))).toEqual(['last']);
    expect(link[0][1].ttl).toBe(172800);
    for (const [k, row] of rows) {
      expect(`${k} ${row.value}`).not.toContain('@');
      expect(row.ttl).toBeGreaterThan(0);
    }
  });
});
