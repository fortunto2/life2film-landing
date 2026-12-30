/**
 * How long a run still takes, from its own speed so far. Burning subtitles into a film takes minutes
 * to an hour (14 days to 30 Dec 2026: half of the finished runs over 8 minutes), and a bare percent does not
 * say whether to wait.
 */

/** Below this the speed is the warm-up's, not the run's. */
const WARM_MS = 5000;
/** The first few frames say nothing about the rest. */
const WARM_PART = 0.003;

/** Seconds left at `fraction` done after `elapsed` ms; null while it is too early to say. */
export function secondsLeft(fraction: number, elapsed: number): number | null {
  if (!(elapsed >= WARM_MS) || !(fraction >= WARM_PART) || fraction >= 1) return null;
  return (elapsed / 1000) * (1 / fraction - 1);
}

/** Whole minutes to show, rounded up so the wait is never longer than said; 0 = under a minute. */
export function minutesLeft(fraction: number, elapsed: number): number | null {
  const s = secondsLeft(fraction, elapsed);
  return s === null ? null : s < 60 ? 0 : Math.ceil(s / 60);
}
