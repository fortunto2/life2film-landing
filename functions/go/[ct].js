/**
 * life2film.com/go/<CT> — the branded form of the shared counted store door.
 *
 * Links in our letters stay on our own domain (better for deliverability and trust); the tap is
 * counted by superduper-analytics at analytics.superduperai.co/go/life2film/<CT> (event
 * app_store_opened, placement=<CT>), which then 302s to the App Store with ct=<CT>. The browser
 * goes there itself, so the counter sees the visitor's edge, not this function's.
 */
const CT = /^[A-Za-z0-9_-]{1,40}$/;

export function onRequestGet(context) {
  const raw = String(context.params.ct ?? '');
  const ct = CT.test(raw) ? raw : 'go-invalid';
  return new Response(null, {
    status: 302,
    headers: { location: `https://analytics.superduperai.co/go/life2film/${ct}`, 'cache-control': 'no-store' },
  });
}
