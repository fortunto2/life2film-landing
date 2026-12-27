/**
 * DOM pieces the hand-wired tools repeat (the ones not on `mountTool` yet: tools that probe a file
 * before the run button, collect files across picks, or record). Same ids as `ToolStatus.astro` and
 * `ToolDrop.astro`. A tool on `mountTool` needs none of this: the shell does both.
 */

import type { StatusFn } from 'superduper-tools/shell';
import type { Lang } from '../i18n';
import { saveBlob } from './encode';
import { fill } from './strings';
import { track } from './track';

/**
 * Show `message` in the status line; `fraction` (0..1) moves the bar; `isError` styles it as a failure.
 * The same contract as the `status` that `mountTool` hands a tool (superduper-tools shell/tool.ts):
 * its signature (`StatusFn`), the fraction clamped to 0..1, a missing element skipped (a page with
 * `<ToolStatus bar={false} />` has no bar). Like there, a call without a fraction leaves the bar alone.
 */
export const showStatus: StatusFn = (message, fraction, isError = false) => {
  const box = document.getElementById('status');
  const text = document.getElementById('statusText');
  const bar = document.getElementById('fill');
  if (box) { box.hidden = false; box.classList.toggle('err', isError); }
  if (text) text.textContent = message;
  if (bar && fraction !== undefined) bar.style.width = `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
};

/** Take the status line off the screen again (a file opened fine, a notice timed out). */
export function hideStatus(): void {
  const box = document.getElementById('status');
  if (box) box.hidden = true;
}

/**
 * Mark the dropzone with `over` while a drag hovers, and stop the browser opening the dropped file.
 * The hover half of what `mountTool` wires; the tool adds its own `drop` handler after it.
 */
export function dropHover(drop: HTMLElement): void {
  for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const type of ['dragleave', 'drop']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('over'); });
}

/**
 * Hand each pick of `input` to `take`, then clear the input. Cleared, so the same file can be picked
 * again (a browser fires no change for an unchanged value). A file picked before this script ran is
 * taken too: the input works from first paint, the listener came seconds later on a slow page, and
 * the first pick was lost on 8+ tools (tester, 7 Dec 2026).
 */
export function onPick(input: HTMLInputElement, take: (files: File[]) => void): void {
  const fire = () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) take(files);
  };
  input.addEventListener('change', fire);
  if (input.files?.length) queueMicrotask(fire);
}

/**
 * The picks of a tool that opens one file at a time. `keep` hands back a copy in OPFS to use instead of
 * the picked File: Android Chrome may withdraw that one while the person sets handles and sizes, and the
 * save then failed with NotReadableError (the splitter, one week: 43 saves, 7 people). `keepReadable`
 * removes this page's earlier copies, so a run calls `hold` first: a file picked while it encodes must
 * not delete the copy it reads. The shell's two functions come from the caller: vitest cannot load them.
 */
export function onePick({ newPick, keepReadable }: Pick<typeof import('superduper-tools/shell'), 'newPick' | 'keepReadable'>) {
  let latest = '';
  let held = '';
  return {
    begin: (): string => (latest = newPick()),
    /** False once a newer file was picked: whatever was read from this one is dropped. */
    isLatest: (pick: string): boolean => pick === latest,
    keep: async (file: File, pick: string): Promise<File> => (await keepReadable([file], pick, held ? [held] : []))[0],
    /** Keep the open file's copy until the returned function is called. */
    hold: (): (() => void) => {
      held = latest;
      return () => { held = ''; };
    },
  };
}

/**
 * The line shown when a picked file cannot be opened, in the page's language: an empty file says so
 * (`empty`), and a reason that ends in a full stop does not get a second one.
 */
export function readFailure(file: File, error: unknown, cannotRead: string, empty: string, hint = ''): string {
  if (file.size === 0) return empty;
  const reason = error instanceof Error ? error.message.trim().replace(/[.\s]+$/, '') : '';
  return `${fill(cannotRead, { reason: reason || '?' })}.${hint ? ` ${hint}` : ''}`;
}

/** Whether an open failed because the browser could not read the file's bytes at all (`openVideo` puts `head=unreadable:…` in the context). */
export const unreadable = (error: unknown): boolean =>
  /head=unreadable/.test(String((error as { context?: unknown } | null)?.context ?? ''));

/**
 * After an unreadable pick, make the next one open the phone's file list instead of its photo picker:
 * Android Chrome shows the photo picker when `accept` holds only pictures and video. 28 days to 23 Dec
 * 2026, Android: 18 of 245 people on `video/*` pages picked a file the browser could not read, 0 of 92
 * on pages that also take audio.
 */
export function filesPicker(input: { accept: string }): void {
  if (!/audio\//.test(input.accept)) input.accept += ',audio/*';
}

/**
 * «Save again» under a finished result. A phone asks before it downloads, and one tap on Cancel lost a film
 * that took minutes to make. The button (`<ToolStatus again lang={lang} />`) hands over the same file, with no
 * second render; the file is kept until the next run starts.
 */
export const SAVE_AGAIN: Record<Lang, string> = {
  en: 'Save again', ru: 'Сохранить ещё раз', es: 'Guardar otra vez', pt: 'Salvar de novo', id: 'Simpan lagi', tr: 'Yeniden indir', ar: 'احفظ مرة أخرى',
};

export function saveResult(blob: Blob, name: string): void {
  saveBlob(blob, name);
  const button = document.getElementById('again');
  if (!button) return;
  button.onclick = () => { saveBlob(blob, name); track('save_again', { placement: 'result' }); };
  button.hidden = false;
  document.getElementById('run')?.addEventListener('click', () => { button.hidden = true; button.onclick = null; }, { once: true });
}
