/**
 * One sign-up to the app waitlist, read from a form post (functions/api/waitlist.js).
 *
 * Two forms post here: the home page's (reason chosen by the visitor) and the card after a saved
 * result on a tool page (platform detected in the browser, the tool's slug as the source). A
 * platform implies the list: Android waits for the Android app, a computer for Life2Film Studio
 * on it (Windows, Linux; a Mac already has Studio and never sees the form).
 */

export type Reason = 'android' | 'studio';
export type Platform = 'android' | 'windows' | 'linux' | 'mac';

const REASONS = new Set<string>(['android', 'studio']);
const PLATFORMS = new Set<string>(['android', 'windows', 'linux', 'mac']);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG = /^[a-z0-9-]{1,60}$/;
/** Domains that can never receive mail (RFC 2606): a test address is stored, never sent a confirmation. */
const UNDELIVERABLE = /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|example|test|invalid|localhost)$/;

export interface Signup {
  email: string;
  reason: Reason;
  /** Empty when the form did not say (the home page's). */
  platform: Platform | '';
  /** The tool page the form sat on, or empty. */
  tool: string;
  lang: string;
}

export type Parsed = { ok: true; signup: Signup } | { ok: false; status: 204 | 400; error: string };

export function parseSignup(data: Record<string, unknown>): Parsed {
  // The honeypot: a bot that fills it is told it worked, and nothing is stored.
  if (data.website) return { ok: false, status: 204, error: 'honeypot' };
  const email = String(data.email ?? '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, status: 400, error: 'an email address is needed' };
  const platform = PLATFORMS.has(String(data.platform)) ? (String(data.platform) as Platform) : '';
  const reason: Reason = REASONS.has(String(data.reason))
    ? (String(data.reason) as Reason)
    : platform === 'android' || platform === '' ? 'android' : 'studio';
  const tool = SLUG.test(String(data.tool ?? '')) ? String(data.tool) : '';
  const lang = /^[a-z]{2}(?:-[a-zA-Z]{2})?$/.test(String(data.lang ?? '')) ? String(data.lang) : 'en';
  return { ok: true, signup: { email, reason, platform, tool, lang } };
}

/** Where Mailroom files the sign-up (its utm_source, `[\w .:/@-]` only): the tool and platform, or the home form. */
export function mailroomSource(s: Signup): string {
  return s.tool ? `life2film-tool-${s.tool}${s.platform ? `-${s.platform}` : ''}` : 'life2film-waitlist';
}

/** False for an address no mail server will ever accept: no confirmation email is sent to it. */
export function deliverable(email: string): boolean {
  return !UNDELIVERABLE.test(email);
}

/**
 * Confirmation emails a form may send in one UTC hour. The waitlist was bombed on 13-14 Dec 2026
 * (59 confirmations to strangers in a night, none confirmed): an honest list gets a few a day, so
 * five an hour never stops a person and caps what a bot can make us send.
 * Paused (0) on 14 Dec 2026 while the bot hit the cap every hour; back to 5 the same night, once
 * the form had Turnstile verified on the server and a per-network hourly limit (turnstile.ts).
 */
export const CONFIRMATIONS_PER_HOUR = 5;

/** The KV counter of confirmation emails for the UTC hour of `now`. */
export function confirmationHourKey(now: Date): string {
  return `confirm:${now.toISOString().slice(0, 13)}`;
}

/** A confirmation link in Mailroom's letter lives seven days; after that the address may ask again. */
export const CONFIRMATION_TTL_S = 7 * 86_400;

/**
 * The KV record that Mailroom accepted a confirmation email for this address and list: `{reason}`,
 * kept CONFIRMATION_TTL_S. It is written only after Mailroom answers ok, so a sign-up that met the
 * hourly cap or a Mailroom error gets its email on the next try.
 */
export function confirmedKey(reason: Reason, emailHash: string): string {
  return `confirmed:${reason}:${emailHash}`;
}

/**
 * Whether this sign-up may make Mailroom email the address: only while no confirmation is on record
 * for it and the list (`sent`, read from confirmedKey), only to a deliverable address, and only while
 * the hour's cap has room.
 */
export function mayConfirm(
  email: string,
  reason: Reason,
  sent: { reason?: string } | null,
  sentThisHour: number,
  cap = CONFIRMATIONS_PER_HOUR,
): boolean {
  if (sent && sent.reason === reason) return false;
  if (!deliverable(email)) return false;
  return sentThisHour < cap;
}

/** The lists a stored row is on, each with the time it joined. A row written before `reasons` names one. */
export function listsOf(
  row: { reason?: string; since?: string; reasons?: Record<string, string> } | null,
): Record<string, string> {
  return row?.reasons ?? (row?.reason ? { [row.reason]: row.since ?? '' } : {});
}

/** Which device a user agent is, for the after-save card. Mirrors the inline script in ToolPage.astro. */
export function deviceOf(userAgent: string, touchPoints: number): Platform | 'ios' {
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 0)) return 'ios';
  if (/Macintosh/.test(userAgent)) return 'mac';
  if (/Windows/.test(userAgent)) return 'windows';
  return 'linux';
}
