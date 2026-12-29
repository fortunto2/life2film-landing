/**
 * One picture of a picked clip, for the tiles of a list and the previews, through a <video> that lives only
 * until the picture is taken. The lists used to keep a playing-size <video> per clip, on an address revoked at
 * every redraw; on iPhones they failed with «video failed to load: blob:…» and left an empty tile (7-29 Dec
 * 2026, cause not known yet). So: at most two clips open at once per place, a second try on a new address,
 * then a plain tile with the clip's length, and the refusal is reported with what the player said.
 */
import type { Input } from 'mediabunny';
import { track } from '../track';

export interface Still { canvas: HTMLCanvasElement; width: number; height: number }

/** Where the picture goes: each place has its own line, so a list of a hundred clips does not hold up the preview. */
export type Place = 'list' | 'preview' | 'first';

const OPEN_MS = 8000;
const READ_MS = 4000;
const AT_ONCE = 2;
/** The error counter of the page stops at five as well (superduper-analytics snippet). */
const MAX_REPORTS = 5;

/** Why the player gave no picture. `code`: MediaError.code, or `timeout` / `nopicture` (it opened, with nothing to show). */
interface Refusal { code: string; network: number; ready: number; open: number; seconds: number }

let open = 0;
let reports = 0;

async function tryOnce(file: File, at: (seconds: number) => number, fit: (width: number, height: number) => number): Promise<Still | Refusal> {
  const v = document.createElement('video'), url = URL.createObjectURL(file);
  open++;
  const event = (name: string) => new Promise<boolean>((done) => {
    const end = (ok: boolean) => { clearTimeout(timer); done(ok); };
    const timer = setTimeout(() => end(false), OPEN_MS);
    v.addEventListener(name, () => end(true), { once: true });
    v.addEventListener('error', () => end(false), { once: true });
  });
  const refused = (code: string): Refusal => ({ code: v.error ? String(v.error.code) : code, network: v.networkState, ready: v.readyState, open, seconds: v.duration });
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    const loaded = event('loadeddata');
    v.src = `${url}#t=0.1`; // iPhone loads a frame only when a time is asked for
    if (!(await loaded)) return refused('timeout');
    if (!v.videoWidth) return refused('nopicture');
    const sought = event('seeked');
    v.currentTime = Number.isFinite(v.duration) ? Math.max(0, at(v.duration)) : 0;
    await sought; // a seek that never lands still leaves the clip's first picture, better than none
    if (v.error) return refused('');
    const s = Math.min(1, fit(v.videoWidth, v.videoHeight)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(v.videoWidth * s)); canvas.height = Math.max(1, Math.round(v.videoHeight * s));
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
    return { canvas, width: canvas.width, height: canvas.height };
  } finally {
    open--;
    v.removeAttribute('src'); v.load();
    URL.revokeObjectURL(url);
  }
}

/** Size as a range: enough to see that big files fail, too little to tell a file by. */
export function sizeRange(bytes: number): string {
  const mb = bytes / 1_048_576;
  return mb < 10 ? '<10' : mb < 50 ? '10-50' : mb < 200 ? '50-200' : mb < 1000 ? '200-1000' : '>1000';
}

/** Codec and length from the file itself, when the player would not say. */
async function read(file: File): Promise<{ codec: string; seconds: number }> {
  let input: Input | undefined, codec = 'unreadable', timer = 0, over = false;
  // the length of a file without an index is found by reading all of it: not worth the wait
  const enough = new Promise<number>((done) => { timer = setTimeout(() => done(NaN), READ_MS) as unknown as number; });
  const seconds = (async () => {
    const { Input, BlobSource, ALL_FORMATS } = await (await import('../encode')).loadMediabunny();
    if (over) return NaN;
    input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    const video = await input.getPrimaryVideoTrack();
    codec = video ? (await video.getCodecParameterString().catch(() => null)) ?? video.codec ?? 'unknown' : 'none';
    return input.computeDuration();
  })().catch(() => NaN);
  try {
    return { seconds: await Promise.race([seconds, enough]), codec };
  } finally {
    over = true;
    clearTimeout(timer);
    try { input?.dispose(); } catch { /* it was only asked for a length */ }
  }
}

function report(file: File, place: Place, first: Refusal, again: string, codec: string): void {
  if (reports >= MAX_REPORTS || document.hidden) return; // a tab in the background is not given pictures
  reports++;
  const ext = file.name.match(/\.([a-z0-9]{1,5})$/i)?.[1].toLowerCase() ?? 'none';
  const kept = (file as File & Record<symbol, unknown>)[Symbol.for('superduper-tools.keptCopy')] === true;
  track('js_error', {
    placement: `clip-${place}`, code: first.code, again, network: String(first.network), ready: String(first.ready), open: String(first.open),
    ext, mime: (file.type || 'unknown').slice(0, 60), codec: codec.slice(0, 40), size: sizeRange(file.size), copy: kept ? 'opfs' : 'orig',
  }, undefined, { kind: 'resource', message: `clip-${place} got no picture: code ${first.code}, then ${again}` });
}

const lines = new Map<Place, { busy: number; waiting: (() => void)[] }>();
let held = false;
function move(line: { busy: number; waiting: (() => void)[] }): void {
  while (!held && line.busy < AT_ONCE && line.waiting.length) { line.busy++; line.waiting.shift()!(); }
}
async function inLine<T>(place: Place, work: () => Promise<T>): Promise<T> {
  let line = lines.get(place);
  if (!line) lines.set(place, (line = { busy: 0, waiting: [] }));
  await new Promise<void>((go) => { line.waiting.push(go); move(line); });
  try {
    return await work();
  } finally {
    line.busy--;
    move(line);
  }
}

/** No more clips are opened while a film is made: the phone's decoder and memory are for the film. */
export function holdStills(on: boolean): void {
  held = on;
  for (const line of lines.values()) move(line);
}

type NoStill = { canvas: null; seconds: number; /** Worth asking again: nobody waited for it, or the player was silent. */ later: boolean };
const NOT_WANTED: NoStill = { canvas: null, seconds: NaN, later: true };

/**
 * The picture at `at(length)` seconds, `fit(width, height)` times its size, or null with the length when the
 * player refuses the clip twice. `wanted` is asked when the clip's turn comes: a file taken out of the list
 * meanwhile is not opened. Never throws.
 */
export function clipStill(file: File, place: Place, at: (seconds: number) => number, fit: (width: number, height: number) => number, wanted: () => boolean = () => true): Promise<Still | NoStill> {
  return inLine(place, async () => {
    if (!wanted()) return NOT_WANTED;
    const got = await tryOnce(file, at, fit).catch((): Refusal => ({ code: 'threw', network: 0, ready: 0, open, seconds: NaN }));
    if ('canvas' in got) return got;
    // A clip that took eight seconds for nothing would hold the line for eight more.
    const silent = got.code === 'timeout', again = silent ? got : await tryOnce(file, at, fit).catch(() => got);
    const facts = await read(file);
    // A song among the clips has no picture, and that is no failure.
    if (!file.type.startsWith('audio/')) report(file, place, got, 'canvas' in again ? 'ok' : silent ? 'none' : again.code, facts.codec);
    if ('canvas' in again) return again;
    return { canvas: null, seconds: Number.isFinite(facts.seconds) ? facts.seconds : got.seconds, later: silent };
  });
}

/** `0:07`; a clip nobody can read shows its kind instead (`MOV`). */
export function tileText(name: string, seconds: number): string {
  if (Number.isFinite(seconds) && seconds > 0) {
    const s = Math.max(1, Math.round(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  return name.match(/\.([a-z0-9]{1,5})$/i)?.[1].toUpperCase() ?? '▶';
}

/** Short side of a tile's picture: 96 to 130 CSS pixels on a phone with two or three dots to a pixel. */
const TILE = 240;
const tiles = new WeakMap<File, HTMLElement>();
const askAgain = new WeakSet<File>();

/**
 * A clip's tile: its picture at one second, or its length when there is none. One element per file, so a list
 * that is drawn again moves it and opens nothing; a clip the player was silent about is asked again then.
 */
export function clipTile(file: File): HTMLElement {
  const made = tiles.get(file);
  if (made && !askAgain.delete(file)) return made;
  const tile = made ?? document.createElement('div');
  tile.className = 'clip-tile';
  tiles.set(file, tile);
  // the caller puts the tile on the page after this returns
  void Promise.resolve().then(() => clipStill(file, 'list', (s) => Math.min(1, s / 2), (w, h) => TILE / Math.min(w, h), () => tile.isConnected)).then((still) => {
    if (!still.canvas) {
      if (still.later) askAgain.add(file);
      if (still !== NOT_WANTED) tile.textContent = tileText(file.name, still.seconds);
      return;
    }
    // a JPEG in the element itself: sixty canvases are memory a phone does not have, and there is no address to revoke
    tile.replaceChildren(Object.assign(document.createElement('img'), { src: still.canvas.toDataURL('image/jpeg', 0.8), alt: '' }));
    still.canvas.width = still.canvas.height = 0; // Safari gives a canvas's memory back late otherwise
  });
  return tile;
}
