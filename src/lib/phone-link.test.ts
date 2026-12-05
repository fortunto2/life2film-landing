import { describe, expect, it } from 'vitest';
import { ctFor, letterFor, parseLinkRequest } from './phone-link';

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
