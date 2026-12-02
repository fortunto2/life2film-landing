import type { ToolStatus } from './tools-i18n';

/**
 * Reading the tool's strings inside a client script.
 *
 * The words are chosen at build time but needed at run time, and Astro's `define:vars` would make
 * the script inline — which breaks the imports these tools rely on. So the strings ride along in a
 * data attribute and are read back here.
 *
 * English is the fallback in the type, not in the data: every locale ships a complete set, and a
 * missing key would be a build error rather than a silent English word in a Turkish sentence.
 */
export function toolStrings(): ToolStatus {
  const holder = document.getElementById('i18n');
  const raw = holder?.dataset.strings;
  if (!raw) throw new Error('Tool strings missing — the page did not render the #i18n element.');
  return JSON.parse(raw) as ToolStatus;
}

/** `say('Encoding — {n}%', { n: 42 })`. Values are substituted verbatim. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key) =>
    key in values ? String(values[key]) : whole,
  );
}

/** An element by id, typed: `el<HTMLSelectElement>('speed').value`. The page's markup guarantees it. */
export const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

/**
 * The tool's own words for this language, written into `#words` by `ToolStrings.astro`. Throws at
 * load when the page rendered none, as `toolStrings()` does: the inline parse this replaced threw
 * there too, and a silent `{}` would surface only as a TypeError in the middle of a run.
 */
export function toolWords(): Record<string, string> {
  const raw = document.getElementById('words')?.dataset.words;
  if (!raw) throw new Error('Tool words missing — the page did not render the #words element.');
  return JSON.parse(raw) as Record<string, string>;
}

/**
 * A file name without its last extension: `clip.final.mov` → `clip.final`. The stem of a saved
 * file's name; `fallback` when nothing is left (a file called `.mp4`). The package's `baseName`
 * (superduper-tools/video-to-frames) always falls back to `video`; tools here name their own.
 */
export const baseName = (name: string, fallback = ''): string => name.replace(/\.[^.]+$/, '') || fallback;
