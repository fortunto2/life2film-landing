/**
 * Automatic montage in the browser: several clips and a song in, the best moments cut to the beat
 * out, nothing uploaded. The same planner as the Life2Film app (`beat_sync_timeline`, profile
 * music-video), loaded on first use from /wasm/montage/ (the full engine, 1.3 MB) — only this page
 * fetches it, and only when someone presses the button.
 *
 * Steps: score frames at 2 fps per clip (score_frame on a 160 px picture) → 2-second segments, scored
 * by the mean of their frames → the song's beats (detect_beats at 22.05 kHz mono) → the plan → each
 * shot decoded from its clip at 30 fps onto one canvas, cover-fit → the song under it, faded out.
 */
import { coverFrame } from './frame-size';
import { loadMediabunny } from './encode';
import { openVideo, type OpenedVideo } from './canvas-out';
import { frameSchedule, renderShots, type Shot } from './render-shots';
import type { Cut } from './edit-export';
import { decodeAnyAudio } from './audio-io';
import { namingFiles } from './split-screen';

export { frameSchedule, type Shot };

export interface Segment { segment_id: number; source_id: number; source_file: string; start: number; end: number; score: number; is_garbage: boolean; best_frame_ts: number }

interface Planner {
  default: (o: { module_or_path: string }) => Promise<unknown>;
  score_frame: (w: number, h: number, rgb: Uint8Array, t: number, genre: string | null) => string;
  detect_beats: (samples: Float32Array, rate: number, config: string | null) => string;
  beat_sync_timeline: (input: string) => string;
}
const URL_JS = '/wasm/montage/va_wasm.js';
const URL_WASM = '/wasm/montage/va_wasm_bg.wasm';
let loading: Promise<Planner> | null = null;
function loadPlanner(): Promise<Planner> {
  loading ??= (async () => {
    const m = (await import(/* @vite-ignore */ URL_JS)) as Planner;
    await m.default({ module_or_path: URL_WASM });
    return m;
  })().catch((e: unknown) => { loading = null; throw e; });
  return loading;
}

export const SEGMENT = 2;
export const SAMPLE_FPS = 2;

/**
 * Frame scores (one per 1/SAMPLE_FPS s) into SEGMENT-long windows: mean score, best frame, garbage
 * below 0.25. `clip` is the 0-based clip index; the planner wants `source_id` from 1 and a distinct
 * `source_file` per clip — without `source_file` it treats every segment as one file and fills the
 * film from the first clip (seen 20 Nov 2026: 15 of 15 shots from clip 1 of 3).
 */
export function toSegments(frames: { t: number; score: number }[], duration: number, clip: number, firstId: number): Segment[] {
  const out: Segment[] = [];
  for (let start = 0, k = 0; start < duration - 0.5; start += SEGMENT, k++) {
    const end = Math.min(duration, start + SEGMENT);
    const inside = frames.filter((f) => f.t >= start && f.t < end);
    if (!inside.length) continue;
    const score = inside.reduce((s, f) => s + f.score, 0) / inside.length;
    const best = inside.reduce((a, b) => (b.score > a.score ? b : a));
    out.push({ segment_id: firstId + k, source_id: clip + 1, source_file: `clip-${clip + 1}`, start, end, score, is_garbage: score < 0.25, best_frame_ts: best.t });
  }
  return out;
}

/**
 * The 1-based clip a planned shot comes from, read from the `source_file` we gave it (`clip-N`).
 * AI-NOTE: with one clip the planner returns `source_id: 0` (measured 26 Nov 2026, 12 of 12 asks);
 * the renderer then read `iters[-1]` and every one-clip montage died with «reading 'next'».
 */
export function clipOf(s: { source_id: number; source_file?: string }, clips: number): number {
  const named = Number(/^clip-(\d+)$/.exec(s.source_file ?? '')?.[1]);
  const id = named >= 1 ? named : clips === 1 ? 1 : s.source_id;
  if (!(id >= 1 && id <= clips)) throw new Error(`The planner named clip ${s.source_file ?? s.source_id}, which is not one of the ${clips} added.`);
  return id;
}

async function scoreClip(p: Planner, clip: OpenedVideo, onFrame: () => void): Promise<{ t: number; score: number }[]> {
  const { CanvasSink } = await loadMediabunny();
  const w = 160, h = Math.max(2, Math.round((160 * clip.height) / clip.width / 2) * 2);
  const times: number[] = [];
  for (let t = 0.25; t < clip.duration; t += 1 / SAMPLE_FPS) times.push(t);
  const frames: { t: number; score: number }[] = [];
  const rgb = new Uint8Array(w * h * 3);
  let i = 0;
  for await (const c of new CanvasSink(clip.video, { width: w, height: h, fit: 'fill', poolSize: 1 }).canvasesAtTimestamps(times)) {
    const t = times[i++];
    onFrame();
    if (!c) continue;
    const ctx = (c.canvas as OffscreenCanvas).getContext('2d')!;
    const rgba = ctx.getImageData(0, 0, w, h).data;
    for (let a = 0, b = 0; a < rgba.length; a += 4, b += 3) { rgb[b] = rgba[a]; rgb[b + 1] = rgba[a + 1]; rgb[b + 2] = rgba[a + 2]; }
    const r = JSON.parse(p.score_frame(w, h, rgb, t, null)) as { score: number };
    frames.push({ t, score: r.score });
  }
  return frames;
}

async function songBeats(p: Planner, song: File): Promise<{ beats: number[]; bpm: number; duration: number }> {
  const ac = new AudioContext();
  let raw: AudioBuffer;
  try { raw = await decodeAnyAudio(song, ac); } catch { throw Object.assign(new Error(`${song.name}: this browser cannot decode it. MP3, M4A and WAV work.`), { fileNames: [song.name] }); } finally { void ac.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.round(raw.duration * 22_050)), 22_050);
  const n = off.createBufferSource();
  n.buffer = raw; n.connect(off.destination); n.start();
  const mono = (await off.startRendering()).getChannelData(0);
  const r = JSON.parse(p.detect_beats(mono, 22_050, null)) as { beats: number[]; bpm: number };
  return { beats: r.beats, bpm: r.bpm, duration: raw.duration };
}

/**
 * The clips and the song from what the person gave. An audio file dropped among the clips is the
 * song; with no song at all the montage is cut to the sound of the largest clip instead of refusing
 * (25 Nov-9 Dec 2026: 5 of 11 people who pressed Make and got nothing had added no song).
 */
export function pickSong(files: File[], song: File | null): { clips: File[]; song: File | null; source: 'picked' | 'dropped' | 'own' } {
  const isAudio = (f: File) => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|flac)$/i.test(f.name);
  const clips = files.filter((f) => !isAudio(f)).slice(0, 10);
  if (song) return { clips, song, source: 'picked' };
  const dropped = files.find(isAudio);
  if (dropped) return { clips, song: dropped, source: 'dropped' };
  const largest = clips.reduce<File | null>((a, b) => (!a || b.size > a.size ? b : a), null);
  return { clips, song: largest, source: 'own' };
}

/** The clip whose sound the montage is cut to when nobody gave a song: the largest one that has a sound track. */
export async function clipWithSound(clips: File[], opened: Pick<OpenedVideo, 'input'>[]): Promise<File | null> {
  // The track itself, not `OpenedVideo.audio`: that is null for sound WebCodecs cannot decode, and `decodeAnyAudio` often can.
  const tracks = await Promise.all(opened.map((o) => o.input.getPrimaryAudioTrack()));
  return clips.reduce<File | null>((a, b, i) => (tracks[i] && (!a || b.size > a.size) ? b : a), null);
}

/** The beats a film without any sound is cut to: an even two a second. */
const evenBeats = (seconds: number) => ({ beats: Array.from({ length: Math.floor(seconds * 2) + 1 }, (_, i) => i / 2), bpm: 120, duration: seconds });

/** The planned shots as an edit: `source_id` counts the clips from 1. */
export function cutsOf(shots: Shot[], clips: { name: string }[]): Cut[] {
  return shots.map((s) => ({ file: clips[s.source_id - 1].name, srcIn: s.trim_start, srcOut: s.trim_end, recIn: s.output_start, speed: s.speed }));
}

/** `song`: whose sound is under the film; null when there was none to take. */
export interface MontageResult { blob: Blob; duration: number; shots: number; clipsUsed: number; bpm: number; cuts: Cut[]; song: File | null }

/** `song` may be one of the clips (`pickSong` found no other): then the largest clip that has sound gives it. */
export async function autoMontage(
  clips: File[], song: File, target: number, shape: 'auto' | '9:16' | '16:9',
  onStage: (stage: 'engine' | 'analyze' | 'music' | 'render', fraction: number) => void,
): Promise<MontageResult> {
  if (!clips.length) throw new Error('Add at least one clip.');
  onStage('engine', 0);
  const p = await loadPlanner();
  const opened = await Promise.all(clips.map((f) => namingFiles([f], openVideo(f, true))));
  const totalFrames = opened.reduce((s, c) => s + Math.ceil(c.duration * SAMPLE_FPS), 0);
  let done = 0;
  const segments: Segment[] = [];
  for (const [i, c] of opened.entries()) {
    const frames = await scoreClip(p, c, () => onStage('analyze', ++done / totalFrames));
    segments.push(...toSegments(frames, c.duration, i, segments.length));
  }
  onStage('music', 0);
  const under = clips.includes(song) ? await clipWithSound(clips, opened) : song;
  const music = under ? await songBeats(p, under) : evenBeats(target);
  const ask = Math.min(target, music.duration);
  type Plan = { shots?: Shot[]; total_duration?: number; error?: string };
  const planFor = (segs: Segment[]) => JSON.parse(p.beat_sync_timeline(JSON.stringify({ segments: segs, beats: music.beats, profile: 'music-video', target_duration: ask }))) as Plan;
  let plan = planFor(segments);
  // AI-NOTE: dim or flat clips score under the garbage line in every segment and the planner keeps
  // nothing (7 Dec 2026: 3 phone runs on 15-18 s clips ended so). The person chose these clips, so
  // the second ask cuts from the best of them instead of refusing.
  if (!plan.shots?.length && segments.length) plan = planFor(segments.map((g) => ({ ...g, is_garbage: false })));
  if (plan.error || !plan.shots?.length) throw new Error(plan.error ?? 'The planner found nothing worth keeping. Try brighter or longer clips.');
  const shots = plan.shots.map((s) => ({ ...s, source_id: clipOf(s, opened.length) }));
  const duration = plan.total_duration ?? ask;

  // Output shape: the majority of the clips, ties portrait (the app's rule).
  const portrait = shape === '9:16' || (shape === 'auto' && opened.filter((c) => c.height > c.width).length * 2 >= opened.length);
  const [W, H] = portrait ? coverFrame(720, 1280, opened) : coverFrame(1280, 720, opened);
  const { blob } = await renderShots(opened, shots, { W, H, song: under, onProgress: (f) => onStage('render', f) });
  // the same plan as an edit an editor can open (Premiere, Resolve, Final Cut)
  const cuts = cutsOf(shots, clips);
  return { blob, duration, shots: shots.length, clipsUsed: new Set(shots.map((s) => s.source_id)).size, bpm: music.bpm, cuts, song: under };
}

