/**
 * A holiday greeting video in the browser: photos and clips in, one song, a festive title on the
 * first shot and a short line on the last, every cut on a beat of the song, saved as MP4. Nothing
 * is uploaded.
 *
 * Pieces shared with the other tools: the song's beats come from the engine's `detect_beats` (the
 * same call add-music-to-video makes), a user's own song starts at its first drop (`music-cue`),
 * the photos get the slideshow's slow zoom, clips are opened and the MP4 written through
 * `canvas-out`, the song resampled through `trackStereo`.
 */
import type { AudioBufferSource } from 'mediabunny';
import { loadMediabunny } from './encode';
import { FPS, canvasMp4, openVideo, type OpenedVideo } from './canvas-out';
import { dropRender } from './decode/drop-render';
import { progressOverRuns, withSoftwareRetry, type Acceleration } from './failure-text';
import { RATE, addStereo, decodeAnyAudio, pushStereo, trackStereo } from './audio-io';
import { cover } from './blur-fill';
import { canvasesAt } from './decode/frames-at';
import { namingFiles } from './split-screen';
import { zoomAt } from './slideshow';
import { openPhoto } from './photo';
import { loadEngine } from './engine';
import { beatEnergies, firstDrop } from './music-cue';
import type { Lang } from '../i18n';

export type Shape = 'auto' | '9:16' | '16:9' | '1:1';
const FRAME: Record<Exclude<Shape, 'auto'>, [number, number]> = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] };

// --- what the person gave ---

export const isSong = (f: { type: string; name: string }) => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|flac)$/i.test(f.name);
export const isPhoto = (f: { type: string; name: string }) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(f.name);
export const isClip = (f: { type: string; name: string }) => !isSong(f) && !isPhoto(f) && (f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));

/** Most shots one film takes: a minute of 2-second shots. */
export const MAX_SHOTS = 30;

// --- the words on the picture ---

/**
 * The title and the end line a locale gets on a date. Christmas locales say Merry Christmas until
 * 26 December and Happy New Year after (to 15 January); Russian and Turkish celebrate the New Year, so
 * they say it all season. The person can rewrite both.
 */
export function greeting(lang: Lang, date: Date): { title: string; end: string } {
  const m = date.getMonth(), d = date.getDate();
  const newYear = (m === 11 && d >= 26) || (m === 0 && d <= 15);
  const year = m === 0 ? date.getFullYear() : date.getFullYear() + 1;
  const words: Record<Lang, { xmas: string; ny: string; end: string }> = {
    en: { xmas: 'Merry Christmas', ny: `Happy New Year ${year}`, end: 'With love' },
    es: { xmas: 'Feliz Navidad', ny: `Feliz Año Nuevo ${year}`, end: 'Con cariño' },
    pt: { xmas: 'Feliz Natal', ny: `Feliz Ano Novo ${year}`, end: 'Com carinho' },
    id: { xmas: 'Selamat Natal', ny: `Selamat Tahun Baru ${year}`, end: 'Dengan cinta' },
    ru: { xmas: `С Новым ${year} годом!`, ny: `С Новым ${year} годом!`, end: 'С любовью' },
    tr: { xmas: `Mutlu Yıllar ${year}`, ny: `Mutlu Yıllar ${year}`, end: 'Sevgiyle' },
    ar: { xmas: 'سنة سعيدة', ny: `سنة سعيدة ${year}`, end: 'مع الحب' },
  };
  const w = words[lang] ?? words.en;
  return { title: newYear ? w.ny : w.xmas, end: w.end };
}

// --- the plan: which item is on screen when, cut on the song's beats ---

export interface PlannedShot { item: number; start: number; end: number }

/** Seconds a shot aims for; the first holds twice as long under the title, the last 1.5x under the end line. */
export const PER_SHOT = 2.2;
/** The end line needs this long to be read before the film fades: it matters where a shot is one second. */
const END_SHOT = 2.5;
/** No shot shorter than this: a flash of a photo reads as a glitch. */
export const MIN_SHOT = 1;

/** Most shots a song has room for, at a second each or more (the title shot counts twice). */
export const shotsThatFit = (songSeconds: number): number => Math.max(1, Math.floor(songSeconds / (MIN_SHOT * 1.25)) - 2);

/**
 * Cut points for `count` items over a song with these beats. Each boundary is the beat nearest its
 * ideal place (never the same beat twice), so every cut lands on the music. Without beats (a song the
 * detector found no pulse in) the cuts fall on the ideal places. The film ends where the last shot
 * does, never past the song.
 */
export function planShots(items: number, beats: number[], songSeconds: number, per = PER_SHOT): PlannedShot[] {
  const count = Math.min(items, shotsThatFit(songSeconds));
  if (count < 1) return [];
  const weights = Array.from({ length: count }, (_, i) => (i === 0 ? 2 : i === count - 1 && count > 1 ? Math.max(1.5, END_SHOT / per) : 1));
  const want = weights.reduce((a, b) => a + b, 0) * per;
  const total = Math.min(want, songSeconds);
  const scale = total / want;
  const usable = beats.filter((b) => b > 0.3 && b < total - 0.3);
  const cuts: number[] = [0];
  let ideal = 0;
  for (let i = 0; i < count - 1; i++) {
    ideal += weights[i] * per * scale;
    const prev = cuts[cuts.length - 1];
    const candidates = usable.filter((b) => b > prev + MIN_SHOT * 0.8);
    const best = candidates.reduce<number | null>((a, b) => (a === null || Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a), null);
    cuts.push(best !== null && Math.abs(best - ideal) < per * scale ? best : Math.max(prev + MIN_SHOT * 0.8, ideal));
  }
  // the last shot ends on a beat too, when one is near the planned end
  const last = cuts[cuts.length - 1];
  const tail = beats.filter((b) => b > last + 1 && b <= songSeconds).reduce<number | null>((a, b) => (a === null || Math.abs(b - total) < Math.abs(a - total) ? b : a), null);
  const end = tail !== null && Math.abs(tail - total) < per ? tail : total;
  return cuts.map((start, i) => ({ item: i, start, end: i + 1 < cuts.length ? cuts[i + 1] : Math.min(songSeconds, Math.max(start + MIN_SHOT, end)) }));
}

/** Opacity of a line that fades in from `at` over `rise` seconds (and out over the last `fall` before `end`). */
export function lineAlpha(t: number, at: number, end = Infinity, rise = 0.6, fall = 1): number {
  const a = Math.min(1, Math.max(0, (t - at) / rise));
  const b = Math.min(1, Math.max(0, (end - t) / fall));
  return Math.min(a, b);
}

/** Split a line into rows that fit `max` px, word by word; a no-break space holds its words together. */
export function wrapWords(text: string, max: number, measure: (s: string) => number): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(/[ \t\n]+/).filter(Boolean)) {
    const next = row ? `${row} ${word}` : word;
    if (row && measure(next) > max) { rows.push(row); row = word; } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}

/**
 * The festive line, centred low in the frame, white with a soft shadow, large for a title.
 * Shared by the live preview and the render, so what you see is what is saved.
 */
export function drawLine(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, W: number, H: number, kind: 'title' | 'end' | 'caption', alpha: number): void {
  if (!text.trim() || alpha <= 0) return;
  const short = Math.min(W, H);
  const px = Math.round(short * (kind === 'title' ? 0.11 : kind === 'end' ? 0.07 : 0.08));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${px}px "Space Grotesk Variable", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rows = wrapWords(text, W * 0.86, (s) => ctx.measureText(s).width);
  const lh = px * 1.15;
  const middle = H * (kind === 'title' ? 0.62 : kind === 'end' ? 0.5 : 0.8);
  const top = middle - (lh * rows.length) / 2;
  // The dark that lets white words read on snow hugs the letters: a wash across the frame is a grey stripe there.
  ctx.fillStyle = '#fff';
  for (const [blur, dark] of [[0.6, 0.6], [0.16, 0.7]]) {
    ctx.shadowColor = `rgba(0,0,0,${dark})`;
    ctx.shadowBlur = px * blur;
    rows.forEach((r, i) => ctx.fillText(r, W / 2, top + lh * (i + 0.5)));
  }
  ctx.restore();
}

// --- rendering ---

export interface HolidayOptions {
  /** Seconds a shot aims for (PER_SHOT unless given): one on the second-a-day page. */
  per?: number;
  /** Most shots the film takes (MAX_SHOTS unless given). */
  max?: number;
  title: string;
  end: string;
  /**
   * The files the film takes when it has room for `most` (a short song spreads over the whole year too), and a short
   * line low on each («Day 2» on the travel page). Without it, the first ones and no lines.
   */
  pick?: (most: number) => { files: File[]; captions?: string[] };
  shape: Shape;
  /** Our own track (starts at 0) or the person's song (starts at its first drop). */
  songIsOurs: boolean;
  /** The tempo of a track of ours, exact because we rendered it; without it the beats are detected. */
  bpm?: number;
  onStage?: (stage: 'music' | 'render' | 'sound', fraction: number) => void;
}

export interface HolidayResult { blob: Blob; duration: number; shots: number; used: number; bpm: number; cue: number }

interface Beats { beats: number[]; bpm: number; cue: number; seconds: number }

/**
 * Beats of a song played from 0 at a steady `bpm`, as our own tracks are rendered (scripts/site-music). The
 * detector put 2 of 11 cuts a third of a beat off on Open Road (29 Dec 2026), so a tempo we know is not guessed.
 */
export const steadyBeats = (bpm: number, seconds: number): number[] => Array.from({ length: Math.ceil((seconds * bpm) / 60) }, (_, i) => (i * 60) / bpm);

export async function songBeats(song: File, ours: boolean, bpm?: number): Promise<Beats> {
  const ac = new AudioContext();
  let raw: AudioBuffer;
  try { raw = await decodeAnyAudio(song, ac); } catch { throw Object.assign(new Error(`${song.name}: this browser cannot decode it. MP3, M4A and WAV work.`), { fileNames: [song.name] }); } finally { void ac.close(); }
  if (ours && bpm) return { beats: steadyBeats(bpm, raw.duration), bpm, cue: 0, seconds: raw.duration };
  const rate = 22_050;
  const off = new OfflineAudioContext(1, Math.max(1, Math.round(raw.duration * rate)), rate);
  const n = off.createBufferSource();
  n.buffer = raw; n.connect(off.destination); n.start();
  const mono = (await off.startRendering()).getChannelData(0);
  const engine = await loadEngine();
  const r = JSON.parse(engine.detect_beats(mono, rate, null)) as { beats?: number[]; downbeats?: number[]; bpm?: number };
  const beats = r.beats ?? [];
  // A song of ours opens on its first bar; someone's own song is cued at its drop, as on add-music.
  const cue = ours ? 0 : firstDrop(r.downbeats ?? [], beats, beatEnergies(mono, rate, beats), raw.duration, 20) ?? 0;
  return { beats: beats.filter((b) => b >= cue).map((b) => b - cue), bpm: r.bpm ?? 0, cue, seconds: raw.duration - cue };
}

export async function photoCanvas(file: File, W: number, H: number): Promise<OffscreenCanvas> {
  const bitmap = await namingFiles([file], openPhoto(file));
  // cover the frame at full zoom, then forget the full-size bitmap (as the slideshow does)
  const s = Math.max((W * zoomAt(1)) / bitmap.width, (H * zoomAt(1)) / bitmap.height);
  const c = new OffscreenCanvas(Math.ceil(bitmap.width * s), Math.ceil(bitmap.height * s));
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c;
}

/**
 * One shot's own sound, exactly as long as its `n` pictures, its edges softened so a cut does not click.
 * Silence for a photo, a clip without sound, and whatever a clip shorter than its shot leaves over.
 */
export async function shotSound(clip: Pick<OpenedVideo, 'audio'> | null, from: number, n: number): Promise<[Float32Array, Float32Array]> {
  const length = Math.round((n / FPS) * RATE);
  const pcm = clip && (await trackStereo(clip.audio, n / FPS, undefined, from));
  return [0, 1].map((c) => {
    const out = new Float32Array(length);
    if (pcm) out.set(pcm[c].subarray(0, length));
    const edge = Math.min(480, length >> 1);
    for (let i = 0; i < edge; i++) { out[i] *= i / edge; out[length - 1 - i] *= i / edge; }
    return out;
  }) as [Float32Array, Float32Array];
}

/** Output size: the shape asked for, or the majority of the items (ties portrait, the app's rule). */
export function frameFor(shape: Shape, sizes: { width: number; height: number }[]): [number, number] {
  if (shape !== 'auto') return FRAME[shape];
  const portrait = sizes.filter((s) => s.height > s.width).length * 2 >= sizes.length;
  return portrait ? FRAME['9:16'] : FRAME['16:9'];
}

export async function sizeOf(f: File): Promise<{ width: number; height: number }> {
  if (isPhoto(f)) {
    const b = await namingFiles([f], openPhoto(f));
    const s = { width: b.width, height: b.height };
    b.close();
    return s;
  }
  const v = await namingFiles([f], openVideo(f, true));
  return { width: v.width, height: v.height };
}

/** Put `song` under a film of `seconds`, from its second `cue`, faded out over the last second and a half. Closes the source. */
export async function laySong(asource: AudioBufferSource, song: File, seconds: number, cue = 0): Promise<void> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const track = await new Input({ source: new BlobSource(song), formats: ALL_FORMATS }).getPrimaryAudioTrack();
  const pcm = await trackStereo(track, seconds, (off) => {
    const g = off.createGain();
    g.gain.setValueAtTime(1, Math.max(0, seconds - 1.5));
    g.gain.linearRampToValueAtTime(0, seconds);
    g.connect(off.destination);
    return g;
  }, cue);
  if (pcm) await pushStereo(asource, pcm[0], pcm[1]);
  else asource.close();
}

/** `song` null: every clip keeps its own sound, and nothing but `max` bounds the length. */
export function makeHolidayVideo(items: File[], song: File | null, o: HolidayOptions): Promise<HolidayResult> {
  const progress = progressOverRuns((f) => o.onStage?.('render', f));
  return withSoftwareRetry((acceleration) => makeOnce(items, song, {
    ...o,
    onStage: (stage, f) => {
      if (stage === 'render') progress(acceleration, f);
      // The second run analyses the same song again: the page keeps what it showed.
      else if (stage === 'sound' || acceleration === 'no-preference') o.onStage?.(stage, f);
    },
  }, acceleration));
}

async function makeOnce(items: File[], song: File | null, o: HolidayOptions, acceleration: Acceleration): Promise<HolidayResult> {
  if (!items.length) throw new Error('Add at least one photo or clip.');
  const { per = PER_SHOT, max = MAX_SHOTS } = o;
  if (song) o.onStage?.('music', 0);
  const music: Beats = song ? await songBeats(song, o.songIsOurs, o.bpm) : { beats: [], bpm: 0, cue: 0, seconds: Infinity };
  const { files, captions }: ReturnType<NonNullable<HolidayOptions['pick']>> = o.pick?.(Math.min(max, shotsThatFit(music.seconds))) ?? { files: items };
  const used = files.slice(0, max);
  const plan = planShots(used.length, music.beats, music.seconds, per);
  const duration = plan[plan.length - 1].end;
  // the majority of up to MAX_SHOTS files spread over the film: a year of days is not opened twice
  const step = Math.ceil(used.length / MAX_SHOTS);
  const [W, H] = frameFor(o.shape, await Promise.all(used.filter((_, i) => i % step === 0).map(sizeOf)));

  const out = await canvasMp4(W, H, true, acceleration);
  const { ctx, vsource, asource } = out;
  const frames = Math.max(1, Math.round(duration * FPS));
  let framesAt: ReturnType<typeof canvasesAt> | undefined;
  try {
  let frame = 0;
  for (const shot of plan) {
    const f = used[shot.item];
    const n = Math.round(shot.end * FPS) - Math.round(shot.start * FPS);
    const length = n / FPS;
    let draw: (k: number) => Promise<void>;
    let sound: [OpenedVideo, number] | null = null;
    if (isPhoto(f)) {
      const img = await photoCanvas(f, W, H);
      draw = async (k) => {
        const z = zoomAt(k / n) / zoomAt(1);
        const dw = img.width * z, dh = img.height * z;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      };
    } else {
      const clip: OpenedVideo = await namingFiles([f], openVideo(f, true));
      // the middle of the clip, where a phone video is steady and something is happening
      const from = Math.max(0, (clip.duration - length) / 2);
      sound = [clip, from];
      const times = Array.from({ length: n }, (_, k) => Math.min(clip.duration - 1e-3, from + ((k / FPS) % Math.max(0.1, clip.duration))));
      const it = canvasesAt(clip, times);
      framesAt = it;
      draw = async () => {
        const next = await it.next();
        const c = next.value?.canvas as OffscreenCanvas | undefined;
        if (c) { const r = cover(c.width, c.height, W, H); ctx.drawImage(c, r.x, r.y, r.w, r.h); }
      };
    }
    if (!song && asource) await addStereo(asource, ...(await shotSound(sound?.[0] ?? null, sound?.[1] ?? 0, n)));
    for (let k = 0; k < n; k++) {
      const t = frame / FPS;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      await draw(k);
      // gone by the cut, together with the first shot's date
      if (shot.item === 0) drawLine(ctx, o.title, W, H, 'title', plan.length > 1 ? lineAlpha(t, 0.3, shot.end, 0.6, 0.3) : lineAlpha(t, 0.3, duration - 1.2));
      if (shot.item === plan.length - 1 && plan.length > 1) drawLine(ctx, o.end, W, H, 'end', lineAlpha(t, shot.start + 0.3, duration));
      const into = t - shot.start;
      // a one-second shot has no time to fade a date in and out
      drawLine(ctx, captions?.[shot.item] ?? '', W, H, 'caption', per < PER_SHOT ? 1 : lineAlpha(into, 0.05, length, 0.3, 0.3));
      // the film fades to black over its last second
      const fade = Math.min(1, Math.max(0, duration - t));
      if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
      await vsource.add(t, 1 / FPS);
      if (frame % 15 === 0) o.onStage?.('render', frame / frames);
      frame++;
    }
  }
  vsource.close();

  if (asource && !song) asource.close();
  else if (asource && song) {
    o.onStage?.('sound', 0);
    await laySong(asource, song, frame / FPS, music.cue);
  }
  const blob = await out.finish();
  return { blob, duration: frame / FPS, shots: plan.length, used: plan.length, bpm: music.bpm, cue: music.cue };
  } catch (error) {
    await dropRender(out, [framesAt]);
    throw error;
  }
}
