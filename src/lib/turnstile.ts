/**
 * This site's part of the captcha on the forms that make us send mail (functions/api/waitlist.js,
 * functions/api/phone-link.js). The check itself is superduper-site-kit/turnstile, the browser
 * half superduper-site-kit/turnstile-client; `site-mail-gate` in the build refuses a mail-sending
 * Function without it. The waitlist was bombed through a Mailroom API key on 13-14 Dec 2026.
 */

/** Hostnames a token may be solved on: the widget is shared with superduperai.co and visayes.app. */
export const TURNSTILE_HOSTS = ['life2film.com', 'www.life2film.com', '.life2film-site.pages.dev'] as const;

/** Waitlist sign-ups one network may make in an hour. A household signs up once or twice; a bot stops at three. */
export const PER_NETWORK_HOUR = 3;
