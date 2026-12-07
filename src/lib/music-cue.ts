/**
 * Where a song should start under a video: its first drop, on a bar line.
 *
 * A port of the energy branch of `video_core::music_cue::first_drop` (VG crate `video-core`), which is
 * itself the phone's `MusicCue.firstDrop`: the first bars of a song are a ramp, so a 20 s clip with the
 * music laid from 0:00 is over before the song gets going. Constants are the core's, one for one.
 */

/** Nothing before this is a start: a «drop» in the first bars is the song opening at full power. */
export const EARLIEST = 4.0;
/** Nor is a lift in the last 40% of the song. */
export const LATEST_FRACTION = 0.6;
/** Below this spread between quiet and loud bars there is no drop to name. */
export const MINIMUM_CONTRAST = 0.18;
/** The first bar over this share of the quiet-to-loud range is the drop. */
const DROP_FRACTION = 0.55;

/** RMS of the samples between each beat and the next, scaled so the loudest beat is 1. */
export function beatEnergies(samples: Float32Array, rate: number, beats: number[]): number[] {
  const raw = beats.map((t, i) => {
    const from = Math.max(0, Math.floor(t * rate));
    const to = Math.min(samples.length, Math.floor((beats[i + 1] ?? t + 0.5) * rate));
    let sum = 0;
    for (let k = from; k < to; k++) sum += samples[k]! * samples[k]!;
    return to > from ? Math.sqrt(sum / (to - from)) : 0;
  });
  const top = Math.max(0, ...raw);
  return top > 0 ? raw.map((e) => e / top) : raw;
}

/**
 * The downbeat the first drop lands on, or null: no drop worth naming, or cueing there would leave a
 * `target`-second video short of music. Null means «play from the top».
 */
export function firstDrop(downbeats: number[], beats: number[], energies: number[], duration: number, target: number): number | null {
  if (!(duration > 0)) return null;
  const latest = Math.min(duration * LATEST_FRACTION, duration - Math.max(0, target));
  if (latest < EARLIEST) return null;
  if (downbeats.length < 4 || beats.length !== energies.length || beats.length === 0) return null;

  const bars: [number, number][] = [];
  downbeats.forEach((start, i) => {
    const end = downbeats[i + 1] ?? Infinity;
    let sum = 0;
    let n = 0;
    beats.forEach((t, j) => {
      if (t >= start && t < end) { sum += energies[j]!; n++; }
    });
    if (n > 0) bars.push([start, sum / n]);
  });
  if (bars.length < 4) return null;

  const sorted = bars.map((b) => b[1]).sort((a, b) => a - b);
  const quiet = sorted[Math.floor(sorted.length / 4)]!;
  const loud = sorted[sorted.length - 1]!;
  if (loud - quiet < MINIMUM_CONTRAST) return null;
  const threshold = quiet + (loud - quiet) * DROP_FRACTION;
  // The first crossing: a loud bar after a loud bar is the middle of a passage.
  const i = bars.findIndex((b, k) => b[1] >= threshold && (k === 0 || bars[k - 1]![1] < threshold));
  if (i < 0) return null;
  const cue = bars[i]![0];
  return cue >= EARLIEST && cue <= latest ? cue : null;
}
