/**
 * DOM pieces the hand-wired tools repeat (the ones not on `mountTool` yet: tools that probe a file
 * before the run button, collect files across picks, or record). Same ids as `ToolStatus.astro` and
 * `ToolDrop.astro`. A tool on `mountTool` needs none of this: the shell does both.
 */

import type { StatusFn } from 'superduper-tools/shell';

/**
 * Show `message` in the status line; `fraction` (0..1) moves the bar; `isError` styles it as a failure.
 * Typed as the shell's `StatusFn`, so it cannot drift from the `status` that `mountTool` hands a tool.
 */
export const showStatus: StatusFn = (message, fraction, isError = false) => {
  const box = document.getElementById('status')!;
  box.hidden = false;
  box.classList.toggle('err', isError);
  document.getElementById('statusText')!.textContent = message;
  // No bar on a page that rendered `<ToolStatus bar={false} />`: the fraction is then ignored.
  const bar = document.getElementById('fill');
  if (bar && fraction !== undefined) bar.style.width = `${Math.round(fraction * 100)}%`;
};

/** Take the status line off the screen again (a file opened fine, a notice timed out). */
export function hideStatus(): void {
  document.getElementById('status')!.hidden = true;
}

/**
 * Mark the dropzone with `over` while a drag hovers, and stop the browser opening the dropped file.
 * The hover half of what `mountTool` wires; the tool adds its own `drop` handler after it.
 */
export function dropHover(drop: HTMLElement): void {
  for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const type of ['dragleave', 'drop']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('over'); });
}
