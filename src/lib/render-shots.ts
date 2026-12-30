/**
 * Render a list of shots from several clips onto one canvas, cover-fit, 30 fps, with an optional
 * song under the whole film (faded over its last 1.5 s) and optionally each shot's own sound.
 * Shared by the auto montage (shots from the planner) and the video editor (shots from the timeline).
 */
import { RATE, pushStereo, releaseSound, requireSound } from './audio-io';
import { FPS, canvasMp4, type OpenedVideo } from './canvas-out';
import { dropRender } from './decode/drop-render';
import { progressOverRuns, withSoftwareRetry, type Acceleration } from './failure-text';
import { shotStereo } from './sound/shot';
import { songStereo } from './sound/song';
import { cover } from './blur-fill';
import { canvasesAt } from './decode/frames-at';

export interface Shot { trim_start: number; trim_end: number; output_start: number; speed: number; segment_id: number; source_id: number }

/** Output frame times of a planned film: for each frame, which clip (0-based) and which moment in it. */
export function frameSchedule(shots: Shot[], fps = FPS): { source: number; t: number }[] {
  const out: { source: number; t: number }[] = [];
  for (const s of shots) {
    const n = shotFrames(s, fps);
    for (let i = 0; i < n; i++) out.push({ source: s.source_id - 1, t: s.trim_start + (i / fps) * (s.speed || 1) });
  }
  return out;
}

export const shotFrames = (s: Shot, fps = FPS) => Math.max(1, Math.round(((s.trim_end - s.trim_start) / (s.speed || 1)) * fps));

/** Song gain under kept clip sound: -12 dB. */
export const SONG_UNDER = 10 ** (-12 / 20);
export const FADE_OUT = 1.5;

export interface RenderOptions {
  W: number;
  H: number;
  song?: File | null;
  /** Keep each shot's own sound (speed-1 shots only); the song then plays at SONG_UNDER. */
  keepClipSound?: boolean;
  onProgress?: (fraction: number) => void;
}

/** When the encoder gives up on the frames, once more in software: auto-montage on Windows, 4 in the week to 27 Dec 2026. */
export function renderShots(opened: OpenedVideo[], shots: Shot[], o: RenderOptions): Promise<{ blob: Blob; duration: number }> {
  const progress = progressOverRuns((f) => o.onProgress?.(f));
  return withSoftwareRetry((acceleration) => renderOnce(opened, shots, { ...o, onProgress: (f) => progress(acceleration, f) }, acceleration));
}

async function renderOnce(opened: OpenedVideo[], shots: Shot[], o: RenderOptions, acceleration: Acceleration): Promise<{ blob: Blob; duration: number }> {
  const { W, H } = o;
  const clipSound = !!o.keepClipSound && shots.some((s) => opened[s.source_id - 1]?.audio);
  // Refused before the picture is rendered. One clip's sound in memory at a time, here and below: ten long
  // clips read whole (no AudioDecoder) are gigabytes.
  const audioOf = (s: Shot) => ((s.speed || 1) === 1 ? opened[s.source_id - 1]?.audio ?? null : null);
  if (clipSound) for (const audio of new Set(shots.map(audioOf))) {
    for (const s of shots) if (audioOf(s) === audio) await requireSound(audio, s.trim_start, s.trim_start + shotFrames(s) / FPS);
    releaseSound(audio);
  }
  const out = await canvasMp4(W, H, !!o.song || clipSound, acceleration);
  const { ctx, vsource, asource } = out;
  let iters: (ReturnType<typeof canvasesAt> | null)[] = [];
  try {
  const schedule = frameSchedule(shots);
  // One decoder per clip, fed only that clip's times, in output order.
  iters = opened.map((c, i) => {
    const ts = schedule.filter((f) => f.source === i).map((f) => Math.min(c.duration - 1e-3, f.t));
    return ts.length ? canvasesAt(c, ts) : null;
  });
  for (const [k, f] of schedule.entries()) {
    const next = await iters[f.source]!.next();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const c = next.value?.canvas as OffscreenCanvas | undefined;
    if (c) { const r = cover(c.width, c.height, W, H); ctx.drawImage(c, r.x, r.y, r.w, r.h); }
    await vsource.add(k / FPS, 1 / FPS);
    if (k % 15 === 0) o.onProgress?.(k / schedule.length);
  }
  vsource.close();
  const duration = schedule.length / FPS;
  if (asource) {
    const N = Math.max(1, Math.round(duration * RATE));
    const L = new Float32Array(N), R = new Float32Array(N);
    let any = false;
    if (clipSound) {
      let at = 0;
      const placed = shots.map((s) => { const frames = shotFrames(s), start = at; at += frames; return { s, frames, start }; });
      // Clip by clip, not in the film's order: a clip read whole is let go of before the next one.
      for (const audio of new Set(shots.map(audioOf))) {
        if (!audio) continue;
        for (const { s, frames, start } of placed.filter((p) => audioOf(p.s) === audio)) {
          const pcm = await shotStereo(audio, frames / FPS, s.trim_start), first = Math.round((start / FPS) * RATE);
          if (pcm) { mixInto(L, pcm[0], first); mixInto(R, pcm[1], first); any = true; }
        }
        releaseSound(audio);
      }
    }
    if (o.song) {
      const pcm = await songStereo(o.song, duration, { level: clipSound ? SONG_UNDER : 1, fade: FADE_OUT });
      mixInto(L, pcm[0], 0); mixInto(R, pcm[1], 0); any = true;
    }
    if (any) await pushStereo(asource, L, R);
    else asource.close();
  }
  return { blob: await out.finish(), duration };
  } catch (error) {
    await dropRender(out, iters);
    throw error;
  }
}

/** Add `src` into `dst` from sample `at`, clipped to dst's length. */
export function mixInto(dst: Float32Array, src: Float32Array, at: number): void {
  const n = Math.min(src.length, dst.length - at);
  for (let i = 0; i < n; i++) dst[at + i] += src[i];
}
