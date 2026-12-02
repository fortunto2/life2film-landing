/**
 * Which target sizes make a video smaller, and which one to preselect.
 *
 * The resize tool never scales up. Its list used to offer every size with 720p preselected, so a
 * phone clip that was already 720p or less got «nothing is scaled up» on the first press of the
 * button: in the week to 2 Dec 2026, 8 runs gave 0 saved files and 0 recorded failures.
 */

/** Sizes (longest edge, px) strictly smaller than the source's longest edge. An unread source allows all. */
export function smallerSizes(sizes: readonly number[], sourceEdge: number): number[] {
  return sourceEdge > 0 ? sizes.filter((s) => s < sourceEdge) : [...sizes];
}

/** `wanted` when it still shrinks the source, else the largest size that does; `null` when none does. */
export function pickSize(sizes: readonly number[], sourceEdge: number, wanted: number): number | null {
  const ok = smallerSizes(sizes, sourceEdge);
  if (!ok.length) return null;
  return ok.includes(wanted) ? wanted : Math.max(...ok);
}
