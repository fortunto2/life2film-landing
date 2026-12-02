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
 * The tool's own words for this language, written into `#words` by `ToolStrings.astro`.
 * Empty when the page rendered none, so a missing key reads as `undefined`, as it did before.
 */
export function toolWords(): Record<string, string> {
  return JSON.parse(document.getElementById('words')?.dataset.words ?? '{}') as Record<string, string>;
}

/**
 * A file name without its last extension: `clip.final.mov` → `clip.final`. The stem of a saved
 * file's name; `fallback` when nothing is left (a file called `.mp4`). The package's `baseName`
 * (superduper-tools/video-to-frames) always falls back to `video`; tools here name their own.
 */
export const baseName = (name: string, fallback = ''): string => name.replace(/\.[^.]+$/, '') || fallback;
