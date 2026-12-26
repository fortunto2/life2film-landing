/**
 * Which target sizes a video can be given, and which one to preselect.
 *
 * The list used to offer every size with 720p preselected, and a clip already that small got «nothing is
 * scaled up» on the first press (week to 2 Dec 2026: 8 runs, 0 saved). Then the sizes above the source were
 * disabled, and a clip of 640 px or less was refused at the pick: 4 people in the 28 days to 26 Dec 2026
 * (400x272, 480x360, two 640x360). Those clips are the ones people bring to be enlarged, so now they are.
 */

/** How many times the longer edge may grow: 480p reaches 1080p, and a 400 px clip never asks a phone for 4K. */
export const MAX_GROWTH = 4;

/**
 * Sizes (longest edge, px) this source can be given: every smaller one, and larger ones up to `MAX_GROWTH`
 * times. A tiny source still gets the smallest size on the list. An unread source allows all.
 */
export function offeredSizes(sizes: readonly number[], sourceEdge: number): number[] {
  if (sourceEdge <= 0) return [...sizes];
  const cap = Math.max(sourceEdge * MAX_GROWTH, Math.min(...sizes));
  return sizes.filter((s) => s !== sourceEdge && s <= cap);
}

/** `wanted` when it shrinks the source, else the largest size that does, else the offered size nearest `wanted`. */
export function pickSize(sizes: readonly number[], sourceEdge: number, wanted: number): number {
  const offered = offeredSizes(sizes, sourceEdge);
  const smaller = offered.filter((s) => sourceEdge <= 0 || s < sourceEdge);
  if (smaller.length) return smaller.includes(wanted) ? wanted : Math.max(...smaller);
  return offered.reduce((best, s) => (Math.abs(s - wanted) < Math.abs(best - wanted) ? s : best));
}
