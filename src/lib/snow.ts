/**
 * Falling snow over a video or a photo, in the browser. The flakes are a pure function of time
 * (seeded, no state), so the live preview and the saved MP4 draw the same snow, and any frame can be
 * drawn alone. Near flakes are larger, faster and brighter than far ones (parallax), each sways on
 * its own phase. A video keeps its sound and size (redraw.ts); a photo becomes a silent 8-second MP4.
 */
import { redrawVideo } from './redraw';
import { FPS, canvasMp4 } from './canvas-out';
import { cover } from './blur-fill';

export type Density = 'light' | 'medium' | 'heavy';
export type FlakeSize = 'small' | 'medium' | 'large';
export type When = 'all' | 'first3' | 'first5' | 'after2';

/** Flakes on a 1080x1920 frame; other sizes scale by area. */
export const FLAKES: Record<Density, number> = { light: 110, medium: 240, heavy: 480 };
/** Radius of the nearest flake, as a share of the frame's short edge. */
export const RADIUS: Record<FlakeSize, number> = { small: 0.0045, medium: 0.007, large: 0.011 };
/** Seconds the snow takes to come in or stop. */
export const RAMP = 0.7;
/** A photo becomes a clip this long. */
export const PHOTO_SECONDS = 8;

export interface SnowOptions { density: Density; size: FlakeSize; when: When }

export interface Flake { x: number; y: number; r: number; alpha: number }

/** A small fast generator (mulberry32): the same seed gives the same snow on every run. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Seed { x: number; y: number; depth: number; phase: number; sway: number; freq: number }
const seeds = new Map<number, Seed[]>();
function seedsFor(n: number): Seed[] {
  let s = seeds.get(n);
  if (!s) {
    const r = rng(2026 + n);
    // depth 0 = far, 1 = near; far flakes are the many, as in a real snowfall
    s = Array.from({ length: n }, () => ({ x: r(), y: r(), depth: r() ** 1.8, phase: r() * Math.PI * 2, sway: 0.4 + r() * 0.6, freq: 0.15 + r() * 0.35 }));
    seeds.set(n, s);
  }
  return s;
}

/** How much snow is falling at time t (0..1): the window the person chose, ramped in and out. */
export function snowLevel(t: number, duration: number, when: When): number {
  const [from, to] = when === 'first3' ? [0, 3] : when === 'first5' ? [0, 5] : when === 'after2' ? [2, Infinity] : [0, Infinity];
  const end = Math.min(to, duration);
  if (t < from || t > end) return 0;
  const rampIn = from > 0 ? Math.min(1, (t - from) / RAMP) : 1;
  const rampOut = to < Infinity && to < duration ? Math.min(1, (end - t) / RAMP) : 1;
  return Math.max(0, Math.min(rampIn, rampOut));
}

/**
 * Every flake on a `width`x`height` frame at time t. A flake falls at 9-28% of the frame height per
 * second by its depth, sways sideways by up to 2.5% of the width, and wraps from the bottom to the
 * top; `level` thins the snow (each flake comes in when the level passes its own threshold) rather
 * than fading it all at once, so the snow starts and stops the way real snow does.
 */
export function flakesAt(t: number, width: number, height: number, o: Pick<SnowOptions, 'density' | 'size'>, level = 1): Flake[] {
  const n = Math.max(1, Math.round((FLAKES[o.density] * width * height) / (1080 * 1920)));
  const short = Math.min(width, height);
  const out: Flake[] = [];
  seedsFor(n).forEach((s, i) => {
    // each flake has its own threshold under 0.85, and fades in over 0.15 of level past it
    const threshold = ((i + 0.5) / n) * 0.85;
    if (threshold >= level) return;
    const show = Math.min(1, (level - threshold) / 0.15);
    const r = short * RADIUS[o.size] * (0.3 + 0.7 * s.depth);
    const speed = height * (0.09 + 0.19 * s.depth);
    const span = height + 4 * r;
    const y = ((s.y * span + speed * t) % span) - 2 * r;
    const x = (((s.x * width + Math.sin(s.phase + t * s.freq * Math.PI * 2) * width * 0.025 * s.sway) % width) + width) % width;
    out.push({ x, y, r, alpha: (0.45 + 0.5 * s.depth) * show });
  });
  return out;
}

/** A soft round flake, drawn once and scaled: a radial gradient per flake per frame would cost 10x more. */
let sprite: OffscreenCanvas | HTMLCanvasElement | null = null;
function flakeSprite(): OffscreenCanvas | HTMLCanvasElement {
  if (sprite) return sprite;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = c.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  sprite = c;
  return c;
}

/** Draw the snow of time t over whatever is on `ctx` already. */
export function drawSnow(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, t: number, duration: number, width: number, height: number, o: SnowOptions): void {
  const level = snowLevel(t, duration, o.when);
  if (level <= 0) return;
  const img = flakeSprite();
  ctx.save();
  for (const f of flakesAt(t, width, height, o, level)) {
    ctx.globalAlpha = f.alpha;
    ctx.drawImage(img, f.x - f.r * 1.6, f.y - f.r * 1.6, f.r * 3.2, f.r * 3.2);
  }
  ctx.restore();
}

export const isPhotoFile = (f: { type: string; name: string }) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name);

/** A photo's frame: its own shape, the long edge at most 1920 px, even sides for the encoder. */
export function photoFrame(width: number, height: number): [number, number] {
  const s = Math.min(1, 1920 / Math.max(width, height));
  const even = (v: number) => Math.max(2, Math.round((v * s) / 2) * 2);
  return [even(width), even(height)];
}

export async function addSnow(file: File, o: SnowOptions, onProgress?: (f: number) => void): Promise<{ blob: Blob; duration: number; photo: boolean }> {
  if (!isPhotoFile(file)) {
    const r = await redrawVideo(file, { decorate: (ctx, t, duration, w, h) => drawSnow(ctx, t, duration, w, h, o) }, onProgress);
    return { ...r, photo: false };
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name}: this browser cannot open it. JPG, PNG and WebP work everywhere; HEIC only in Safari.`);
  });
  const [W, H] = photoFrame(bitmap.width, bitmap.height);
  const still = new OffscreenCanvas(W, H);
  const r = cover(bitmap.width, bitmap.height, W, H);
  still.getContext('2d')!.drawImage(bitmap, r.x, r.y, r.w, r.h);
  bitmap.close();
  const out = await canvasMp4(W, H, false);
  const frames = PHOTO_SECONDS * FPS;
  for (let k = 0; k < frames; k++) {
    const t = k / FPS;
    out.ctx.drawImage(still, 0, 0);
    drawSnow(out.ctx, t, PHOTO_SECONDS, W, H, o);
    await out.vsource.add(t, 1 / FPS);
    if (k % 15 === 0) onProgress?.(k / frames);
  }
  out.vsource.close();
  const blob = await out.finish();
  onProgress?.(1);
  return { blob, duration: PHOTO_SECONDS, photo: true };
}
