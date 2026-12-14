// POST /api/phone-link — one email with the App Store link, for someone on a computer who wants
// Life2Film on their iPhone (the card after a tool's result). Parsing and the letter live in
// src/lib/phone-link.ts (tested there).
//
// Sent through Mailroom (mailroom.life2film.com) with the site's sending key (secret MAILROOM_KEY,
// kept to news.life2film.com). Kept in WAITLIST, beside the waitlist rows:
//   link:<sha256(address)>        {email, tool, lang, since, last}: the address and when it was sent
//   linknet:<sha256(salt|ip|day)>  sends from one network today (expires in a day); no IP is stored
//   linkday:<YYYY-MM-DD>           sends from the whole site today (expires in two days)
// The limits keep the form from mailing strangers: an address gets one letter a day, a network
// three, the site 300. Over a limit the visitor is told it was sent: the honeypot rule, a script
// learns nothing from the answer. Before the limits: a Turnstile token verified with Cloudflare
// (superduper-site-kit/turnstile); without one the answer is 400 and nothing is sent.
import { LIMITS, ctFor, letterFor, parseLinkRequest } from '../../src/lib/phone-link';
import { sha256, tokenOf, verifyTurnstile } from 'superduper-site-kit/turnstile';
import { TURNSTILE_HOSTS } from '../../src/lib/turnstile';

const done = (wantsJson, request) =>
  wantsJson
    ? new Response(null, { status: 204 })
    : Response.redirect(`${(request.headers.get('referer') || '/').split('#')[0]}#phone-link`, 303);

export async function onRequestPost({ request, env }) {
  const type = request.headers.get('content-type') || '';
  const wantsJson = type.includes('application/json');
  const data = wantsJson
    ? await request.json().catch(() => ({}))
    : Object.fromEntries((await request.formData()).entries());

  const parsed = parseLinkRequest(data);
  if (!parsed.ok) {
    return parsed.status === 204 ? done(wantsJson, request) : new Response(parsed.error, { status: 400 });
  }
  if (!env.WAITLIST || !env.MAILROOM_KEY || !env.LINK_SALT) return new Response('not configured', { status: 503 });
  const { email, tool, lang } = parsed.request;
  const ip = request.headers.get('cf-connecting-ip') || '';
  const check = await verifyTurnstile({
    secret: env.TURNSTILE_SECRET, token: tokenOf(data), ip, action: 'phone-link', hosts: TURNSTILE_HOSTS,
  });
  if (!check.ok) {
    console.warn(`phone-link: turnstile refused (${check.why})`);
    return wantsJson
      ? new Response('captcha', { status: 400 })
      : Response.redirect(`${(request.headers.get('referer') || '/').split('#')[0]}#phone-link-retry`, 303);
  }

  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const key = `link:${await sha256(email)}`;
  const prior = await env.WAITLIST.get(key, 'json');
  if (prior?.last && now.getTime() - Date.parse(prior.last) < LIMITS.perAddressHours * 3600e3) return done(wantsJson, request);

  const netKey = `linknet:${await sha256(`${env.LINK_SALT}|${ip}|${day}`)}`;
  const siteKey = `linkday:${day}`;
  const [net, site] = await Promise.all([env.WAITLIST.get(netKey), env.WAITLIST.get(siteKey)]);
  if (Number(net) >= LIMITS.perNetworkDay || Number(site) >= LIMITS.perSiteDay) return done(wantsJson, request);

  const letter = letterFor(parsed.request);
  const res = await fetch('https://mailroom.life2film.com/api/emails', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.MAILROOM_KEY}`,
      // One letter per address per day, even when two requests race past the KV check.
      'idempotency-key': `phone-link-${key.slice(5, 37)}-${day}`,
    },
    body: JSON.stringify({
      from: 'Life2Film <hello@news.life2film.com>',
      to: [email],
      reply_to: ['hello@reply.life2film.com'],
      subject: letter.subject,
      text: letter.text,
      html: letter.html,
      tags: [
        // superduper-analytics' Mailroom hook files the email's events under `source`.
        { name: 'source', value: 'life2film' },
        { name: 'kind', value: 'phone-link' },
        { name: 'ct', value: ctFor(tool) },
      ],
    }),
  });
  if (!res.ok) {
    console.error(`phone-link: mailroom answered ${res.status}`);
    return new Response('not sent', { status: 502 });
  }
  await Promise.all([
    env.WAITLIST.put(key, JSON.stringify({ email, tool, lang, since: prior?.since ?? now.toISOString(), last: now.toISOString() })),
    env.WAITLIST.put(netKey, String(Number(net) + 1), { expirationTtl: 86400 }),
    env.WAITLIST.put(siteKey, String(Number(site) + 1), { expirationTtl: 172800 }),
  ]);
  return done(wantsJson, request);
}
