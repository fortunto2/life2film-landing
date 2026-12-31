/**
 * The picture of a clip at a list of times, for the canvas renderers, surviving a video decoder that
 * stops partway.
 *
 * WebCodecs says a file is decodable from its codec string alone, then Safari ends it with
 * «EncodingError: Decoder failure» and Android Chrome with «Decoding error.»: 33 people in the 28 days
 * to 24 Dec 2026, in 13 tools, 20 of them left with no result. Many were saved by pressing Run again,
 * so a fresh decoder comes first; a file that stops the same way twice goes to `<video>`, the system
 * player, which plays most of them. Boomerang had this alone from 16 Dec 2026.
 *
 * On an iPhone the decoder also stops when the page goes to the background: of the three people whose Burn
 * Subtitles run ended this way in the nine days to 31 Dec 2026, two had left the page seconds after the start
 * (`run_left` hidden) and the third sent nothing else. That a fresh decoder is stopped there too is inferred.
 * So one that brings nothing while the page is hidden is asked again when the page is back (`onScreen`).
 */
import type { InputVideoTrack } from 'mediabunny';
import { isFileLost, loadMediabunny } from '../encode';
import { isDecoderStop } from '../failure-text';
import { seek } from '../frames';
import { lastSource } from '../source-facts';
import { track } from '../track';

/** What the renderers draw: null where the clip has no picture at that time. */
export type Picture = { canvas: HTMLCanvasElement | OffscreenCanvas } | null;

export interface PictureSize { width?: number; height?: number }

/** Resolves when the page is on screen: at once when it is. */
export function onScreen(page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'> | undefined = globalThis.document): Promise<void> {
  if (!page?.hidden) return Promise.resolve();
  return new Promise((resolve) => {
    const seen = () => { if (!page.hidden) { page.removeEventListener('visibilitychange', seen); resolve(); } };
    page.addEventListener('visibilitychange', seen);
  });
}

/** A decoder that brought this many pictures did real work: the attempts are counted anew after it (10 s of a 30 fps clip). */
export const REAL_WORK = 300;

/** Fresh decoders tried before the player takes over. Each one starts again from the last keyframe. */
export const FRESH_DECODERS = 2;

export type Rescue = 'fresh' | 'player';

/**
 * `count` pictures in order: from `decode(i)`, again from the picture it stopped at, then optionally from
 * `player(i)`. Only a decoder that stopped is survived; any other error passes through, and when the
 * player fails too the person reads the decoder's own error. `onRescue` hears of each way out once, at
 * its first picture: a renderer that counts its own frames never asks for the end of the list.
 */
export async function* survivingPictures<T>(
  count: number,
  decode: (from: number) => AsyncIterable<T>,
  player?: (from: number) => AsyncIterable<T>,
  onRescue?: (how: Rescue, at: number) => void,
): AsyncGenerator<T, void, unknown> {
  let i = 0;
  let stopped: unknown;
  const told = new Set<Rescue>();
  const rescued = (how: Rescue) => { if (!told.has(how)) { told.add(how); onRescue?.(how, i); } };
  for (let fresh = 0; fresh <= FRESH_DECODERS; fresh++) {
    const from = i;
    try {
      for await (const picture of decode(from)) {
        if (fresh) rescued('fresh');
        yield picture;
        i++;
      }
      return;
    } catch (error) {
      if (!isDecoderStop(error)) throw error;
      stopped ??= error;
      // Not one picture further than the decoder before it: the file stops them all here.
      if (fresh && i === from) {
        if (!globalThis.document?.hidden) break;
        await onScreen();
        fresh = 0;
      } else if (i - from >= REAL_WORK) fresh = 0;
    }
  }
  if (!player) throw stopped;
  try {
    for await (const picture of player(i)) {
      rescued('player');
      yield picture;
      i++;
    }
  } catch (error) {
    throw isFileLost(error) ? error : stopped;
  }
}

/** The clip's pictures at `times` (seconds, any order), stretched to `size` when it is given. */
export async function* canvasesAt(
  clip: { file: File; video: InputVideoTrack },
  times: number[],
  size: PictureSize = {},
): AsyncGenerator<Picture, void, unknown> {
  const { CanvasSink } = await loadMediabunny();
  const { width, height } = size;
  const options = width && height ? { width, height, fit: 'fill' as const, poolSize: 2 } : { poolSize: 2 };
  yield* survivingPictures<Picture>(
    times.length,
    (from) => new CanvasSink(clip.video, options).canvasesAtTimestamps(times.slice(from)),
    (from) => playerPictures(clip.file, times.slice(from), size),
    (how, at) => track('decoder_rescued', { how, cfg: `src=${lastSource()}` }, { at_picture: at, pictures: times.length }),
  );
}

/** How long the player may take to show the first picture of a local file. */
const PLAYER_OPEN_MS = 10_000;
/**
 * The player rounds a time down to the microsecond, so the start of a picture (65/30 s) lands on the one
 * before it: every third picture of a 30 fps clip came out one early (24 Dec 2026). A millisecond in is safe.
 */
const INTO_PICTURE = 0.001;

async function* playerPictures(file: File, times: number[], size: PictureSize): AsyncGenerator<Picture, void, unknown> {
  const player = document.createElement('video');
  const url = URL.createObjectURL(file);
  const release = () => {
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(url);
  };
  try {
    player.muted = true;
    player.playsInline = true;
    player.preload = 'auto';
    await new Promise<void>((resolve, reject) => {
      const refuse = () => { clearTimeout(timer); reject(new Error('The player could not open that file.')); };
      const timer = setTimeout(refuse, PLAYER_OPEN_MS);
      player.onloadeddata = () => { clearTimeout(timer); resolve(); };
      player.onerror = refuse;
      player.src = url;
    });
    const canvas = new OffscreenCanvas(size.width || player.videoWidth, size.height || player.videoHeight);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');
    for (const [k, t] of times.entries()) {
      await seek(player, t + INTO_PICTURE);
      ctx.drawImage(player, 0, 0, canvas.width, canvas.height);
      // Let the file go with the last picture drawn: nobody may ask for the end of the list.
      if (k === times.length - 1) release();
      yield { canvas };
    }
  } finally {
    release();
  }
}
