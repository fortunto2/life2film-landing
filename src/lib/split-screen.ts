/**
 * Two videos in one frame: side by side (16:9) or one above the other (9:16), each filling its half
 * (cropped to cover, never stretched), playing together for as long as the shorter one lasts. Sound
 * from the first, the second, or both mixed. In the browser.
 */
import { dropRender } from './decode/drop-render';
import { soundEnd } from './sound/sound-end';
import { FPS, canvasMp4, openVideo } from './canvas-out';
import { canvasesAt } from './decode/frames-at';
import { RATE, addStereo, streamStereo, type Stereo } from './audio-io';
import { cover, type Rect } from './blur-fill';
import { coverFactor, frameScale, scaled } from './frame-size';

export type Layout = 'side' | 'stack' | 'pip';
export type SoundFrom = 'a' | 'b' | 'both';

/** Output size and the two cells for a layout, with a `gap` px divider. */
export function cells(layout: Layout, gap = 8): { width: number; height: number; a: Rect; b: Rect } {
  if (layout === 'side') {
    const width = 1920, height = 1080, cw = (width - gap) / 2;
    return { width, height, a: { x: 0, y: 0, w: cw, h: height }, b: { x: cw + gap, y: 0, w: cw, h: height } };
  }
  if (layout === 'pip') {
    // The first fills a 16:9 frame; the second sits in the bottom-right quarter-width corner.
    const width = 1920, height = 1080, w = 480, h = 270, m = 32;
    return { width, height, a: { x: 0, y: 0, w: width, h: height }, b: { x: width - w - m, y: height - h - m, w, h } };
  }
  const width = 1080, height = 1920, ch = (height - gap) / 2;
  return { width, height, a: { x: 0, y: 0, w: width, h: ch }, b: { x: 0, y: ch + gap, w: width, h: ch } };
}

/** Mix two mono-or-stereo channel sets to stereo at equal weight, clamped. */
export function mixStereo(a: Float32Array[] | null, b: Float32Array[] | null, length: number): [Float32Array, Float32Array] {
  const L = new Float32Array(length), R = new Float32Array(length);
  const sets = [a, b].filter((s): s is Float32Array[] => !!s);
  const k = sets.length > 1 ? 0.7 : 1;
  for (const s of sets) {
    const l = s[0], r = s[1] ?? s[0];
    for (let i = 0; i < length; i++) { L[i] += (l[i] ?? 0) * k; R[i] += (r[i] ?? 0) * k; }
  }
  for (let i = 0; i < length; i++) { L[i] = Math.max(-1, Math.min(1, L[i])); R[i] = Math.max(-1, Math.min(1, R[i])); }
  return [L, R];
}

/**
 * Up to four clips side by side in a 2x2 grid (1920x1080); three put the first on the left half and
 * the other two stacked on the right. Gap 8 px.
 */
export function gridCells(n: number, gap = 8): { width: number; height: number; cells: Rect[] } {
  const width = 1920, height = 1080, cw = (width - gap) / 2, ch = (height - gap) / 2;
  const tl = { x: 0, y: 0, w: cw, h: ch }, tr = { x: cw + gap, y: 0, w: cw, h: ch };
  const bl = { x: 0, y: ch + gap, w: cw, h: ch }, br = { x: cw + gap, y: ch + gap, w: cw, h: ch };
  if (n <= 2) { const c = cells('side', gap); return { width, height, cells: [c.a, c.b] }; }
  if (n === 3) return { width, height, cells: [{ x: 0, y: 0, w: cw, h: height }, tr, br] };
  return { width, height, cells: [tl, tr, bl, br] };
}

export function splitScreen(fa: File, fb: File, layout: Layout, sound: SoundFrom, onProgress?: (f: number) => void) {
  const { width, height, a, b } = cells(layout);
  return compose([fa, fb], { width, height, cells: [a, b] }, sound === 'a' ? [0] : sound === 'b' ? [1] : [0, 1], onProgress);
}

/** 2 to 4 clips in a grid; sound from the first. */
export function collage(files: File[], onProgress?: (f: number) => void) {
  if (files.length < 2) throw new Error('Choose two to four videos.');
  const list = files.slice(0, 4);
  return compose(list, gridCells(list.length), [0], onProgress);
}

/** The frame and its cells shrunk so the sharpest clip is not enlarged in its cell (`frameScale`). */
export function shrinkToSources(
  frame: { width: number; height: number; cells: Rect[] },
  clips: { width: number; height: number }[],
): { width: number; height: number; cells: Rect[] } {
  const factors = clips.flatMap((c, i) => (c.width > 0 && c.height > 0 && frame.cells[i] ? [coverFactor(c.width, c.height, frame.cells[i].w, frame.cells[i].h)] : []));
  if (!factors.length) return frame;
  const k = frameScale(frame.width, frame.height, Math.min(...factors));
  if (k === 1) return frame;
  const [width, height] = scaled(frame.width, frame.height, k);
  const sx = width / frame.width, sy = height / frame.height;
  return { width, height, cells: frame.cells.map((r) => ({ x: r.x * sx, y: r.y * sy, w: r.w * sx, h: r.h * sy })) };
}

/**
 * `work` on files a person picked. What it throws may name one of them («b.mov: this browser cannot
 * decode it»): the person reads which, and the error carries the name as `fileNames`, which track.ts
 * takes out of the text before the failure is counted; names are personal.
 */
export async function namingFiles<T>(files: File[], work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const fileNames = files.map((f) => f.name).filter((name) => error.message.includes(name));
    throw fileNames.length ? Object.assign(error, { fileNames }) : error;
  }
}

/** Draw each clip into its cell (cropped to cover) for as long as the shortest; mix the chosen sounds. */
async function compose(files: File[], frame: { width: number; height: number; cells: Rect[] }, soundFrom: number[], onProgress?: (f: number) => void) {
  const clips = await Promise.all(files.map((f) => namingFiles([f], openVideo(f, true))));
  const duration = Math.min(...clips.map((c) => c.duration));
  frame = shrinkToSources(frame, clips);
  const { width, height } = frame;
  const out = await canvasMp4(width, height, soundFrom.some((i) => clips[i].audio));
  const { ctx, vsource, asource } = out;

  const count = Math.max(1, Math.floor(duration * FPS));
  const times = Array.from({ length: count }, (_, i) => i / FPS);
  const iters = clips.map((c) => canvasesAt(c, times));
  const draw = (c: OffscreenCanvas | HTMLCanvasElement, cell: Rect) => {
    const r = cover(c.width, c.height, cell.w, cell.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(cell.x, cell.y, cell.w, cell.h);
    ctx.clip();
    ctx.drawImage(c, cell.x + r.x, cell.y + r.y, r.w, r.h);
    ctx.restore();
  };
  ctx.fillStyle = '#000';
  const stops: { film: number; stopped: Stereo['stopped'] }[] = [];
  const streams: Awaited<ReturnType<typeof streamStereo>>[] = [];
  try {
  if (asource) for (const index of soundFrom) streams.push(await streamStereo(clips[index].audio, duration, undefined, (stopped) => stops.push({ film: index, stopped })));
  const total = Math.round(duration * RATE);
  let at = 0;
  for (let i = 0; i < count; i++) {
    const got = await Promise.all(iters.map((it) => it.next()));
    ctx.fillRect(0, 0, width, height);
    got.forEach((g, k) => { if (!g.done && g.value) draw(g.value.canvas as OffscreenCanvas, frame.cells[k]); });
    while (asource && at < total && (at <= i / FPS * RATE || i === count - 1)) {
      const [a, b] = streams;
      await addStereo(asource, ...mixStereo(await a?.read() ?? null, await b?.read() ?? null, Math.min(RATE, total - at)));
      at += RATE;
    }
    await vsource.add(i / FPS, 1 / FPS);
    if (i % 15 === 0) onProgress?.(Math.min(0.9, (i / count) * 0.9));
  }
  vsource.close();
  asource?.close();
  } catch (error) {
    await dropRender(out, iters);
    throw error;
  } finally { await Promise.all(streams.map(s => s?.close())); }
  const blob = await out.finish();
  onProgress?.(1);
  const soundEnds = stops.flatMap(({ film, stopped }) => {
    const { soundEndsAt } = soundEnd(stopped, duration);
    return soundEndsAt === undefined ? [] : [{ film, soundEndsAt }];
  }).sort((a, b) => a.film - b.film);
  return { blob, duration, soundEnds };
}
