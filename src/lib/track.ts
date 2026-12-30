/**
 * Goals on the tools, sent from the code rather than from markup.
 *
 * Markup (`data-sda-event`) reports a CLICK, and on these pages the click is not the goal:
 *  - The dropzone is a <label> around a hidden <input>. One click on it is two click events (the
 *    label's, then the synthetic one on the input bubbling back through the label), so markup
 *    counted every pick twice. It also counted a cancelled file dialog, and missed drag-and-drop.
 *  - The converter and video-to-mp3 save automatically after encoding; there is no button to
 *    click, so `result_saved` could not exist there at all.
 *  - A click on "Save" is not a saved file when encoding can still fail after it.
 *
 * So the tools call `track` at the moment the thing actually happened. The snippet stays the
 * only transport; this is a typed doorway to `window.sda`.
 *
 * Events, the same names on every tool so the tools can be compared:
 *   file_chosen    a file actually reached the tool (picker or drop), with its kind and size
 *   result_shown   analysis finished and the result is on screen (splitter, bpm, scenes)
 *   result_saved   a file was handed to the user
 *   tool_failed    with `stage` and `reason` — silence after a step looks the same for someone
 *                  who changed their mind, someone whose browser failed, and a lost event
 */

import { explainFailure } from './failure-text';
import { lastSource } from './source-facts';

export { noteSource } from './source-facts';

type Props = Record<string, string>;
type Metrics = Record<string, number>;
/** What an error event is grouped by on the errors page; without it a `js_error` is not shown there. */
type ErrorNote = { kind: 'resource'; message: string };
type Sda = ((name: string, props?: Props, metrics?: Metrics, error?: ErrorNote) => void) & { q?: unknown[] };

/** The ingest caps a prop value at 200 characters. */
const MAX_REASON = 160;

export function track(name: string, props?: Props, metrics?: Metrics, error?: ErrorNote): void {
  if (typeof window === 'undefined') return;
  // The page reacts to a finished result (ToolPage shows the app offer then). Dispatched BEFORE the
  // analytics call and outside its try: a throwing counter must not hide the offer.
  // `tool:shown` too: a tool whose result is the answer itself (a BPM, a list of scenes) is often never
  // saved, and its page showed no offer at all (bpm-detector, 165 visitors in 14 days, 0 offers, 20 Nov 2026).
  // `tool:started`: work began (a run button, or a file for tools that start on their own). The page
  // shows the offer while a long job runs, counted as `tool-<slug>-wait` (ToolPage).
  // `tool:failed` carries the stage: sink.ts deletes the half-written file of a failed 'run'.
  if (name === 'tool_run' || name === 'file_chosen' || name === 'tool_failed') {
    const kind = name === 'tool_failed' ? 'tool:failed' : 'tool:started';
    try { window.dispatchEvent(new CustomEvent(kind, { detail: name === 'tool_failed' ? props?.stage : name })); } catch { /* no DOM */ }
  }
  if (name === 'result_saved' || name === 'result_shown') {
    const kind = name === 'result_saved' ? 'tool:saved' : 'tool:shown';
    try { window.dispatchEvent(new CustomEvent(kind)); } catch { /* no DOM, nothing to show */ }
  }
  const w = window as unknown as { sda?: Sda };
  try {
    if (!w.sda) {
      // The snippet is `defer`red and drains `sda.q` when it starts.
      const stub = function (...args: unknown[]) { (stub.q ??= []).push(args); } as Sda;
      w.sda = stub;
    }
    if (error) w.sda(name, props, metrics, error); else w.sda(name, props, metrics);
  } catch {
    // Analytics never breaks a tool.
  }
}

/** What is worth knowing about a file without knowing anything about the person: kind and size. */
export function fileFacts(file: File, via: 'picker' | 'drop'): { props: Props; metrics: Metrics } {
  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
  return {
    props: { placement: 'dropzone', via, ext: ext || 'none', mime: (file.type || 'unknown').slice(0, 60) },
    metrics: { size_mb: Math.round((file.size / 1_048_576) * 10) / 10 },
  };
}

type Picked = File | readonly File[] | null;

/**
 * Take visitors' file names out of a text: the ones the caller passes and the ones the error carries
 * as `fileNames` (a library that puts a name in its message adds it: `Object.assign(new Error(message),
 * { fileNames: [file.name] })`). Longest first, so removing `b.mov` does not leave the `Anna ` of `Anna b.mov` behind.
 * Call it before any slicing: a name cut in half no longer matches.
 */
function withoutNames(text: string, error: unknown, passed: readonly string[]): string {
  const own = (error as { fileNames?: unknown } | null | undefined)?.fileNames;
  const names = [...passed, ...(Array.isArray(own) ? own : [])]
    .filter((name): name is string => typeof name === 'string' && name !== '')
    .sort((a, b) => b.length - a.length);
  for (const name of names) text = text.split(name).join('<file>');
  return text;
}

/** An error as a short reason, with the files' names taken out — names are personal. */
export function failureReason(error: unknown, ...fileNames: string[]): string {
  let text: string;
  if (error instanceof Error || (typeof DOMException !== 'undefined' && error instanceof DOMException)) {
    const e = error as Error;
    const generic = !e.name || e.name === 'Error';
    // A refusal said in the page's language is counted in English (`inPageLanguage` in failure-text.ts).
    const { english } = e as Error & { english?: unknown };
    text = typeof english === 'string' ? english : generic ? e.message : `${e.name}: ${e.message}`;
  } else if (typeof error === 'string') {
    text = error;
  } else {
    text = '';
  }
  return withoutNames(text, error, fileNames).trim().slice(0, MAX_REASON) || 'unknown';
}

export function fileChosen(file: File, via: 'picker' | 'drop'): void {
  const { props, metrics } = fileFacts(file, via);
  track('file_chosen', props, metrics);
}

/**
 * Browser family, major version and OS from a user agent: "Chrome 141 / Windows". Coarse on
 * purpose: enough to see that a refusal belongs to one browser, too little to tell people apart.
 */
export function browserOf(userAgent: string): string {
  const ua = userAgent || '';
  const pick = (re: RegExp) => ua.match(re)?.[1];
  const browser =
    (pick(/\b(?:Edg|EdgA|EdgiOS)\/(\d+)/) && `Edge ${pick(/\b(?:Edg|EdgA|EdgiOS)\/(\d+)/)}`) ||
    (pick(/\bOPR\/(\d+)/) && `Opera ${pick(/\bOPR\/(\d+)/)}`) ||
    (pick(/\b(?:YaBrowser)\/(\d+)/) && `Yandex ${pick(/\bYaBrowser\/(\d+)/)}`) ||
    (pick(/\b(?:Firefox|FxiOS)\/(\d+)/) && `Firefox ${pick(/\b(?:Firefox|FxiOS)\/(\d+)/)}`) ||
    (pick(/\b(?:Chrome|CriOS)\/(\d+)/) && `Chrome ${pick(/\b(?:Chrome|CriOS)\/(\d+)/)}`) ||
    (pick(/Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari/) && `Safari ${pick(/Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari/)}`) ||
    'other';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(ua)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux|X11/.test(ua)
            ? 'Linux'
            : 'other';
  return `${browser} / ${os}`;
}

type Stage = 'open' | 'analyse' | 'run' | 'save';

/** `picked`: the file the run read, or every file of a tool that takes several. */
export function toolFailed(stage: Stage, error: unknown, picked?: Picked): void {
  track('tool_failed', toolFailedProps(stage, error, picked));
}

/** The props of a failure: the sentence the person read as `reason`, the raw exception in `cfg`. */
export function toolFailedProps(stage: Stage, error: unknown, picked?: Picked): Props {
  const files = picked ? [picked].flat() : [];
  const file = files[0];
  const names = files.map((f) => f.name);
  const raw = failureReason(error, ...names);
  const sentence = explainFailure(error);
  const props: Props = { stage, reason: sentence ? sentence.slice(0, MAX_REASON) : raw };
  if (typeof navigator !== 'undefined') props.ua = browserOf(navigator.userAgent);
  // The encoder attaches what it tried and what the file held (codec strings, sizes); see `describeFailure`.
  const context = error instanceof Error ? (error as Error & { context?: unknown }).context : undefined;
  if (typeof context === 'string') {
    props.cfg = withoutNames(context, error, names).slice(0, 200);
  } else if (lastSource()) {
    props.cfg = `src=${lastSource()}`;
  }
  if (sentence) props.cfg = `${props.cfg ? `${props.cfg} | ` : ''}${raw}`.slice(0, 200);
  // Whether the run read the shell's OPFS copy or the original as picked (the copy failed or was skipped).
  // The mark is superduper-tools' `KEPT_COPY` (Symbol.for), read here without importing the shell.
  const kept = file ? (file as File & Record<symbol, unknown>)[Symbol.for('superduper-tools.keptCopy')] === true : false;
  if (file) props.cfg = `copy=${kept ? 'opfs' : 'orig'} ${props.cfg ?? ''}`.trim().slice(0, 200);
  return props;
}
