/**
 * The status line read aloud. The line itself is hidden until a tool speaks, and a screen reader does not watch
 * a region that was not there, so its text is copied into one that always is (`#statusLive` in ToolStatus.astro).
 */

/** Seconds between two readings of the same line with other numbers in it: progress changes many times a second. */
export const PROGRESS_GAP_S = 10;

/** What to read when the line says `text` at second `now`: null for progress that was read a moment ago. */
export function announcer(): (text: string, now: number, error?: boolean) => string | null {
  let last = '', at = 0;
  return (text, now, error = false) => {
    // Two refusals are two, whatever they share: «1.mp4: no picture» and «2.mp4: no picture».
    const words = error ? text : text.replace(/[\p{Nd}\s.,:%٪]+/gu, ' ').trim();
    if (!error && words && words === last && now - at < PROGRESS_GAP_S) return null;
    [last, at] = [words, now];
    return text;
  };
}

export function announceStatus(): void {
  const box = document.getElementById('status'), text = document.getElementById('statusText'), live = document.getElementById('statusLive');
  if (!box || !text || !live) return;
  const next = announcer();
  let again: ReturnType<typeof setTimeout> | undefined;
  const read = () => {
    const said = next(box.hidden ? '' : text.textContent ?? '', performance.now() / 1000, box.classList.contains('err'));
    if (said === null) return;
    clearTimeout(again);
    // The same words again are no change to a screen reader: the region is emptied first.
    if (said && said === live.textContent) { live.textContent = ''; again = setTimeout(() => { live.textContent = said; }, 50); }
    else live.textContent = said;
  };
  new MutationObserver(read).observe(box, { attributes: true, attributeFilter: ['hidden'], childList: true, characterData: true, subtree: true });
}
