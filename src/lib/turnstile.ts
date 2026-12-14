/**
 * Cloudflare Turnstile and the per-network limit for the forms that make us send mail
 * (functions/api/waitlist.js, functions/api/phone-link.js).
 *
 * Both Functions post to Mailroom with an API key, a door that skips Mailroom's own Turnstile and
 * per-IP limit; on 13-14 Dec 2026 a bot used the waitlist to make us mail strangers. So the checks
 * Mailroom would have run run here: a token from the page, verified with siteverify, and a cap
 * per network per hour. The widget is the one superduperai.co uses ("superduperai.co contact
 * form"), its allowed hostnames extended to life2film.com on 14 Dec 2026; its secret is the Pages
 * secret TURNSTILE_SECRET. The client half is src/lib/turnstile-client.ts.
 */

export const TURNSTILE_SITE_KEY = '0x4AAAAAAFxIWHhoAMxZDGGg';

/** What a form tells Turnstile it is (the widget's `action`), checked again on the server. */
export type TurnstileAction = 'waitlist' | 'phone-link';

/**
 * Hostnames a token may come from. The widget is shared with superduperai.co, so a token solved
 * there verifies too; the hostname in siteverify's answer keeps it from being spent here.
 */
const OUR_HOSTS = /^(?:www\.)?life2film\.com$|^(?:[a-z0-9-]+\.)?life2film-site\.pages\.dev$/;

/** The token a form sent: `turnstile` from our script, or Turnstile's own field name. */
export function tokenOf(data: Record<string, unknown>): string {
  const t = data.turnstile ?? data['cf-turnstile-response'];
  return typeof t === 'string' && t.length > 0 && t.length <= 2048 ? t : '';
}

export interface Siteverify {
  success?: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
}

/** Whether siteverify's answer passes for this form: success, our hostname, this form's action. */
export function verdict(out: Siteverify, action: TurnstileAction): { ok: boolean; why: string } {
  if (!out.success) return { ok: false, why: (out['error-codes'] ?? []).join(',') || 'refused' };
  if (!OUR_HOSTS.test(out.hostname ?? '')) return { ok: false, why: `hostname ${out.hostname ?? '?'}` };
  if (out.action !== action) return { ok: false, why: `action ${out.action ?? '?'}` };
  return { ok: true, why: '' };
}

/**
 * Asks Cloudflare whether the token is good. Fails closed: no secret, no token or Cloudflare
 * unreachable all refuse, since a pass here is what lets the form make us send an email.
 */
export async function verifyTurnstile(
  secret: string | undefined,
  token: string,
  ip: string,
  action: TurnstileAction,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: boolean; why: string }> {
  if (!secret) return { ok: false, why: 'TURNSTILE_SECRET not set' };
  if (!token) return { ok: false, why: 'no token' };
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const r = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    return verdict((await r.json()) as Siteverify, action);
  } catch (e) {
    return { ok: false, why: `siteverify unreachable: ${String(e).slice(0, 100)}` };
  }
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Sign-ups one network may make in an hour. A household signs up once or twice; a bot is stopped at three. */
export const PER_NETWORK_HOUR = 3;

/**
 * The KV counter of one network's posts to a form in the UTC hour of `now`: the IP hashed with a
 * salt and the day (as superduper-forms does), so a stored key cannot be turned back into an IP.
 */
export async function networkHourKey(form: string, salt: string, ip: string, now: Date): Promise<string> {
  const stamp = now.toISOString();
  return `${form}net:${await sha256(`${salt}|${ip}|${stamp.slice(0, 10)}`)}:${stamp.slice(11, 13)}`;
}
