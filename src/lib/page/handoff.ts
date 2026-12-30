/**
 * Subtitles on their way from the tool that wrote them to the one that burns them in: the link used to open an
 * empty page and the transcription was gone. Kept in this tab only, taken once, and only by a visit through that link:
 * the page opened any other way is for another film, and what waited is dropped.
 */
const KEY = 'subtitles', HASH = `#${KEY}`;

export function handOver(link: { hash: string }, name: string, srt: string): void {
  link.hash = HASH;
  try { sessionStorage.removeItem(KEY); sessionStorage.setItem(KEY, JSON.stringify({ name, srt })); } catch { /* no storage: the next page asks for the file, as before */ }
}

export function takeOver(): File | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { name: string; srt: string } | null;
    sessionStorage.removeItem(KEY);
    return kept && location.hash === HASH ? new File([kept.srt], kept.name, { type: 'application/x-subrip' }) : null;
  } catch { return null; }
}
