/**
 * Subtitles on their way from the tool that wrote them to the one that burns them in: the link used to open an
 * empty page and the transcription was gone. Kept in this tab only, and taken once.
 */
const KEY = 'subtitles';

export function handOver(name: string, srt: string): void {
  try { sessionStorage.removeItem(KEY); sessionStorage.setItem(KEY, JSON.stringify({ name, srt })); } catch { /* no storage: the next page asks for the file, as before */ }
}

export function takeOver(): File | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { name: string; srt: string } | null;
    sessionStorage.removeItem(KEY);
    return kept && new File([kept.srt], kept.name, { type: 'application/x-subrip' });
  } catch { return null; }
}
