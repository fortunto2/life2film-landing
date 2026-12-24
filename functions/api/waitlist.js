// POST /api/waitlist — one address, one list (android | studio = Studio for Windows/Linux).
//
// Stored under `email:<sha256(address)>`, so sending twice updates one row instead of
// adding a second; a per-reason counter is kept beside it. Besides the address the row keeps
// only what the form said: every list it joined, platform, language, and the tool page. No IP, no
// cookie, no user agent. GET answers the counts and nothing about any address.
//
// The `website` field is a honeypot: a bot that fills it gets a 204 and nothing stored.
// Before anything is stored or mailed: a Turnstile token verified with Cloudflare (no token or a bad
// one = 400) and at most PER_NETWORK_HOUR posts per network an hour (429), counted under a salted
// daily hash of the IP (LINK_SALT), never the IP. A post without JavaScript has no token: it is sent
// back to the form at #waitlist-retry, where CSS shows the "try again" line.
// Parsing lives in src/lib/waitlist.ts; the checks are superduper-site-kit/turnstile (tested there).
import {
  CONFIRMATION_TTL_S, confirmationHourKey, confirmedKey, listsOf, mailroomSource, mayConfirm, parseSignup,
} from '../../src/lib/waitlist';
import { networkHourKey, sha256, tokenOf, verifyTurnstile } from 'superduper-site-kit/turnstile';
import { PER_NETWORK_HOUR, TURNSTILE_HOSTS } from '../../src/lib/turnstile';

// reason -> Mailroom sign-up form (mailroom.life2film.com, Contacts > Sign-up forms), posted
// through the API with a sending key kept to news.life2film.com (secret MAILROOM_KEY, Mailroom >
// API keys > "life2film-site waitlist"): that door skips Mailroom's Turnstile and its per-IP
// limit, which would count every visitor's sign-up against this Function's one address.
const MAILROOM_FORMS = { android: 'frm_waitlistAndroid', studio: 'frm_waitlistWindows' };

// Form posts may omit Referer. Workers require an absolute Location.
function returnToForm(request, hash) {
  const home = new URL('/', request.url);
  const ref = request.headers.get('referer');
  const page = ref && URL.canParse(ref) ? new URL(ref) : home;
  const back = page.origin === home.origin && !page.username && !page.password ? page : home;
  back.hash = hash;
  return Response.redirect(back.href, 303);
}

export async function onRequestPost({ request, env, waitUntil }) {
  const type = request.headers.get('content-type') || '';
  const wantsJson = type.includes('application/json');
  const data = wantsJson
    ? await request.json().catch(() => ({}))
    : Object.fromEntries((await request.formData()).entries());

  const refuse = (status, why) =>
    wantsJson
      ? new Response(why, { status })
      : returnToForm(request, 'waitlist-retry');

  const parsed = parseSignup(data);
  if (!parsed.ok) {
    return parsed.status === 204 ? new Response(null, { status: 204 }) : refuse(400, parsed.error);
  }
  const { email, reason, platform, tool, lang } = parsed.signup;
  if (!env.WAITLIST || !env.LINK_SALT) return new Response('waitlist not configured', { status: 503 });

  const ip = request.headers.get('cf-connecting-ip') || '';
  const check = await verifyTurnstile({
    secret: env.TURNSTILE_SECRET, token: tokenOf(data), ip, action: 'waitlist', hosts: TURNSTILE_HOSTS,
  });
  if (!check.ok) {
    console.warn(`waitlist: turnstile refused (${check.why})`);
    return refuse(400, 'captcha');
  }
  const netKey = await networkHourKey('wl', env.LINK_SALT, ip, new Date());
  const fromNetwork = Number(await env.WAITLIST.get(netKey)) || 0;
  if (fromNetwork >= PER_NETWORK_HOUR) return refuse(429, 'too many sign-ups from this network, try in an hour');
  await env.WAITLIST.put(netKey, String(fromNetwork + 1), { expirationTtl: 7200 });

  // Where the sign-up came from: utm_* of the page the form sat on (the referer), so an email
  // campaign's clicks are counted to the end. Only the five utm keys, nothing about the visitor.
  const utm = {};
  try {
    const q = new URL(request.headers.get('referer') || '').searchParams;
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      const v = q.get(k) || data[k];
      if (v) utm[k] = String(v).slice(0, 100);
    }
  } catch {}
  const hash = await sha256(email);
  const key = `email:${hash}`;
  const now = new Date().toISOString();
  const prior = await env.WAITLIST.get(key, 'json');
  const lists = listsOf(prior);
  await env.WAITLIST.put(
    key,
    JSON.stringify({
      email, reason, reasons: { ...lists, [reason]: lists[reason] ?? now }, platform, tool, lang, ...utm,
      since: prior?.since ?? now, updated: now,
    }),
  );
  if (!(reason in lists)) {
    const counter = `count:${reason}`;
    const n = Number(await env.WAITLIST.get(counter)) || 0;
    await env.WAITLIST.put(counter, String(n + 1));
  }

  // A copy goes to Mailroom's sign-up form for that platform: it sends the double opt-in, and
  // the confirmed address lands in the "Waitlist <platform>" segment, ready for the launch email.
  // Best effort: the KV row above is the record, a Mailroom outage must not lose the sign-up.
  // Once per address and list while the link in the letter lives (confirmedKey), and at most
  // CONFIRMATIONS_PER_HOUR an hour: this door skips Mailroom's own captcha and IP limit, so without
  // a cap a bot makes us mail strangers (13-14 Dec 2026). Over the cap, or when Mailroom refuses,
  // the row above is still kept and nothing is recorded as sent, so the same address gets its
  // email when it signs up again.
  const form = MAILROOM_FORMS[reason];
  const hourKey = confirmationHourKey(new Date());
  const sentKey = confirmedKey(reason, hash);
  const [hourCount, sent] = await Promise.all([env.WAITLIST.get(hourKey), env.WAITLIST.get(sentKey, 'json')]);
  const sentThisHour = Number(hourCount) || 0;
  if (form && env.MAILROOM_KEY && mayConfirm(email, reason, sent, sentThisHour)) {
    await env.WAITLIST.put(hourKey, String(sentThisHour + 1), { expirationTtl: 7200 });
    const copy = fetch(`https://mailroom.life2film.com/api/signup-forms/${form}/signups`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.MAILROOM_KEY}` },
      body: JSON.stringify({ email, utm_source: utm.utm_source || mailroomSource(parsed.signup) }),
    })
      .then((r) => {
        if (!r.ok) return console.error(`waitlist: mailroom answered ${r.status}`);
        return env.WAITLIST.put(sentKey, JSON.stringify({ reason }), { expirationTtl: CONFIRMATION_TTL_S });
      })
      .catch((e) => console.error('waitlist: no confirmation recorded', e));
    if (waitUntil) waitUntil(copy);
  }

  if (wantsJson) return new Response(null, { status: 204 });
  return returnToForm(request, 'waitlist');
}

export async function onRequestGet({ env }) {
  if (!env.WAITLIST) return new Response('waitlist store not bound', { status: 503 });
  const [android, studio] = await Promise.all([
    env.WAITLIST.get('count:android'),
    env.WAITLIST.get('count:studio'),
  ]);
  return Response.json({ android: Number(android) || 0, studio: Number(studio) || 0 });
}
