/**
 * Cut the pauses out of a talking video (a "jump cut"): the sound is measured in 20 ms windows, spans
 * quieter than a threshold for longer than `minSilence` are dropped, a little padding kept on both
 * sides of speech so words are not clipped. Picture and sound are rebuilt from the kept ranges.
 */
import { loadMediabunny } from './encode';
import { FPS, canvasMp4, openVideo } from './canvas-out';
import { RATE, soundBeside, trackStereo, type Stereo } from './audio-io';
import { soundLostError } from './failure-text';
import { noteInput } from './source-facts';
import { soundEnd, type SoundEnd } from './sound/sound-end';
import { canvasesAt } from './decode/frames-at';

export const WINDOW = 0.02;

/** RMS of each WINDOW-second slice of a mono signal. */
export function windowRms(x: Float32Array, rate: number): Float32Array {
  const n = Math.max(1, Math.round(WINDOW * rate));
  const out = new Float32Array(Math.ceil(x.length / n));
  for (let w = 0; w < out.length; w++) {
    let s = 0;
    const end = Math.min(x.length, (w + 1) * n);
    for (let i = w * n; i < end; i++) s += x[i] * x[i];
    out[w] = Math.sqrt(s / Math.max(1, end - w * n));
  }
  return out;
}

/**
 * Ranges to keep, in seconds. A window is loud when its level is above `threshold` (linear RMS);
 * a quiet run shorter than `minSilence` is kept as part of the speech; every kept range is widened
 * by `pad` on both sides and overlapping ranges merge.
 */
export function keepRanges(rms: Float32Array, duration: number, threshold: number, minSilence = 0.5, pad = 0.12): [number, number][] {
  const loud: [number, number][] = [];
  let start = -1;
  for (let w = 0; w <= rms.length; w++) {
    const on = w < rms.length && rms[w] > threshold;
    if (on && start < 0) start = w;
    if (!on && start >= 0) { loud.push([start * WINDOW, w * WINDOW]); start = -1; }
  }
  const merged: [number, number][] = [];
  for (const [a, b] of loud) {
    const last = merged[merged.length - 1];
    if (last && a - last[1] < minSilence) last[1] = b;
    else merged.push([a, b]);
  }
  const out: [number, number][] = [];
  for (const [a, b] of merged) {
    const r: [number, number] = [Math.max(0, a - pad), Math.min(duration, b + pad)];
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = r[1];
    else out.push(r);
  }
  return out;
}

/** dBFS (e.g. -40) to linear RMS. */
export const fromDb = (db: number) => 10 ** (db / 20);

/**
 * The levels, with what the decoder never read counted as loud: its zeros are not a pause, and cutting
 * them deleted the rest of the film. What follows the sound's own end is a pause like any other. More than a moment unread is refused with the decoder's own error:
 * the tool cannot find pauses in sound it did not hear.
 */
export function heard(rms: Float32Array, stopped: Stereo['stopped']): Float32Array {
  if (!stopped) return rms;
  if (!stopped.clipped) throw stopped.error;
  return rms.fill(Infinity, Math.floor(stopped.at / WINDOW), Math.ceil((stopped.at + stopped.lost) / WINDOW));
}

/** The file's sound as 48 kHz stereo, read through mediabunny (the video itself is never loaded whole). */
async function decodeStereo(file: File): Promise<Stereo> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const track = await input.getPrimaryAudioTrack();
  const pcm = await trackStereo(track && { track, file }, await input.computeDuration());
  if (!pcm) throw new Error('This browser cannot decode the sound of that file. MP4 and MOV usually work.');
  return pcm;
}

export async function removeSilence(file: File, thresholdDb: number, minSilence: number, onProgress?: (f: number) => void): Promise<{ blob: Blob; before: number; after: number; cuts: number }> {
  const pcm = await decodeStereo(file);
  const [L, R] = pcm;
  const mono = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) mono[i] = (L[i] + R[i]) / 2;
  const before = L.length / RATE;
  const stopped = pcm.stopped && { ...pcm.stopped, error: soundLostError(file, pcm.stopped.error) };
  const ranges = keepRanges(heard(windowRms(mono, RATE), stopped), before, fromDb(thresholdDb), minSilence);
  if (!ranges.length) throw new Error('Nothing louder than the threshold was found. Try a lower threshold.');
  const r = await renderRanges(file, ranges, onProgress, pcm);
  return { blob: r.blob, before: r.before, after: r.after, cuts: Math.max(0, ranges.length - 1) };
}

/** The sound of `ranges` in order, `seconds` long, with 5 ms ramps so the joins do not click. */
function joinedSound(L: Float32Array, R: Float32Array, ranges: [number, number][], seconds: number): [Float32Array, Float32Array] {
  const n = Math.round(seconds * RATE);
  const oL = new Float32Array(n), oR = new Float32Array(n);
  const fade = Math.round(0.005 * RATE);
  let o = 0;
  for (const [a, b] of ranges) {
    const s0 = Math.round(a * RATE), s1 = Math.min(L.length, Math.round(b * RATE));
    const len = Math.min(s1 - s0, n - o);
    for (let i = 0; i < len; i++) {
      const g = Math.min(1, i / fade, (len - 1 - i) / fade);
      oL[o + i] = L[s0 + i] * g;
      oR[o + i] = R[s0 + i] * g;
    }
    o += len;
  }
  return [oL, oR];
}

/** The second of the source `at`, on the cut timeline: how much of `ranges` lies before it. */
export function keptBefore(ranges: [number, number][], at: number): number {
  return ranges.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, at) - a), 0);
}

/**
 * Keep only `ranges` (seconds, ascending, non-overlapping) of a video, joined in order: picture and
 * sound together, 5 ms ramps at every join. `pcm` skips decoding the sound again when the caller has it.
 */
export async function renderRanges(file: File, ranges: [number, number][], onProgress?: (f: number) => void, pcm?: Stereo): Promise<{ blob: Blob; before: number; after: number } & SoundEnd> {
  const clip = await openVideo(file);
  const { audio, duration: before, width, height } = clip;
  ranges = ranges.map(([a, b]) => [Math.max(0, a), Math.min(before, b)] as [number, number]).filter(([a, b]) => b - a > 1 / FPS);
  if (!ranges.length) throw new Error('Nothing would be left.');
  onProgress?.(0);
  pcm ??= (await trackStereo(audio, before)) ?? [new Float32Array(0), new Float32Array(0)];
  const [L, R] = pcm;
  const after = ranges.reduce((s, [a, b]) => s + (b - a), 0);
  const out = await canvasMp4(width, height, L.length > 0);
  const { ctx, vsource, asource } = out;
  const sound = asource && soundBeside(asource, ...joinedSound(L, R, ranges, after));

  // Output frame k shows the source moment that maps to k/FPS on the cut timeline.
  const count = Math.max(1, Math.floor(after * FPS));
  const times: number[] = [];
  let ri = 0, acc = 0;
  for (let k = 0; k < count; k++) {
    const t = k / FPS;
    while (ri < ranges.length - 1 && t >= acc + (ranges[ri][1] - ranges[ri][0])) { acc += ranges[ri][1] - ranges[ri][0]; ri++; }
    times.push(Math.min(before - 1e-3, ranges[ri][0] + (t - acc)));
  }
  let k = 0;
  for await (const wrapped of canvasesAt(clip, times, { width, height })) {
    if (wrapped) ctx.drawImage(wrapped.canvas as OffscreenCanvas, 0, 0, width, height);
    await sound?.(k / FPS);
    await vsource.add(k / FPS, 1 / FPS);
    if (k % 15 === 0) onProgress?.(Math.min(0.9, (k / count) * 0.9));
    k++;
  }
  vsource.close();
  await sound?.(Infinity);
  const blob = await out.finish();
  onProgress?.(1);
  return { blob, before, after, ...soundEnd(pcm.stopped && { ...pcm.stopped, at: keptBefore(ranges, pcm.stopped.at) }, after) };
}
