/**
 * The output frame, shrunk so the sharpest source is not enlarged in it. Every composing tool used a
 * fixed 720p or 1080p frame, so a 640x360 clip came out 1280x720 or 1920x1080: no sharper, about
 * 13 times the bytes (tester, 7 Dec 2026). `need` is the smallest enlargement any source gets in the
 * full-size frame; above 1.25 everything is being visibly upscaled, and the frame shrinks by that much, but not
 * below `minLong` on its long edge, so a tiny clip still gives a watchable file.
 */
export function frameScale(width: number, height: number, need: number, minLong = 720): number {
  // A slight enlargement (a portrait clip cropped into a landscape frame) is not worth a smaller film.
  if (!(need > 1.25)) return 1;
  return Math.min(1, Math.max(1 / need, minLong / Math.max(width, height)));
}

/** `width`x`height` times `scale`, rounded to even numbers (H.264 wants them). */
export function scaled(width: number, height: number, scale: number): [number, number] {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return [even(width * scale), even(height * scale)];
}

/** How much a `sw`x`sh` picture is enlarged to cover a `tw`x`th` box. */
export const coverFactor = (sw: number, sh: number, tw: number, th: number) => Math.max(tw / sw, th / sh);

/** How much a `sw`x`sh` picture is enlarged to fit inside a `tw`x`th` box. */
export const fitFactor = (sw: number, sh: number, tw: number, th: number) => Math.min(tw / sw, th / sh);

/** A frame shrunk so the clip enlarged least is shown at its own size (cover-fit into the frame). */
export function coverFrame(width: number, height: number, clips: { width: number; height: number }[], minLong = 720): [number, number] {
  const sized = clips.filter((c) => c.width > 0 && c.height > 0);
  if (!sized.length) return [width, height];
  const need = Math.min(...sized.map((c) => coverFactor(c.width, c.height, width, height)));
  return scaled(width, height, frameScale(width, height, need, minLong));
}
