/**
 * A tab opened before a deploy asks for a chunk the deploy removed, and the tool died with
 * «Failed to fetch dynamically imported module» (7 tool_failed, 3 people, 14 days to 9 Dec 2026).
 * Vite fires `vite:preloadError` for that import; one reload fetches the new page and its chunks.
 * At most once per path per window, so a chunk that is really missing cannot loop the page.
 */
/**
 * The three wordings of a chunk that is gone: Chrome «Failed to fetch dynamically imported module»,
 * Firefox «error loading dynamically imported module», Safari «Importing a module script failed.»
 * Safari's reached people raw on /ru/tools/boomerang-video/ (Safari 27 / iOS, 15 Dec 2026).
 */
export function isStaleChunkError(error: unknown): boolean {
  return error instanceof TypeError && /dynamically imported module|importing a module script failed/i.test(error.message);
}

export const STALE_CHUNK_KEY = 'sd-stale-chunk-reload';
export const STALE_CHUNK_WINDOW_MS = 60_000;

/** Whether to reload now, given the last reload this tab made (`"<path>|<ms>"` or null). */
export function shouldReload(last: string | null, path: string, now: number): boolean {
  if (!last) return true;
  const cut = last.lastIndexOf('|');
  const lastPath = last.slice(0, cut);
  const at = Number(last.slice(cut + 1));
  if (lastPath !== path || !Number.isFinite(at)) return true;
  return now - at > STALE_CHUNK_WINDOW_MS;
}

export function reloadOnStaleChunk(): void {
  window.addEventListener('vite:preloadError', () => {
    const path = location.pathname;
    let last: string | null = null;
    try { last = sessionStorage.getItem(STALE_CHUNK_KEY); } catch { /* private mode: still reload once */ }
    if (!shouldReload(last, path, Date.now())) return; // the error reaches the tool as before
    try { sessionStorage.setItem(STALE_CHUNK_KEY, `${path}|${Date.now()}`); } catch { /* ignore */ }
    location.reload();
  });
}
