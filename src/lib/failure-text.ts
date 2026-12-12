import { FILE_LOST_MESSAGE, isFileLost } from './encode';

/**
 * The sentence a person reads for a failure the browser words as a bare exception, or null when the
 * error already speaks for itself. Tools built on the encoder get this from `describeFailure`; the
 * canvas tools (fade, editor, border, boomerang, ...) hand their errors straight to the shell, and
 * «NotFoundError: A requested file or directory could not be found» reached people raw: 18 events in
 * 7 days to 8 Dec 2026, most from one person on /pt/tools/fade-video/ who ran a file again ~30 s after
 * saving its result, by when the original had moved. AVI picked into a canvas tool read as
 * «UnsupportedInputFormatError» the same way.
 */
export const FORMAT_REFUSED_MESSAGE =
  'Browsers cannot open this kind of file (AVI, MPEG, WMV and some camera formats). Convert it to MP4 (H.264) first, then choose it again.';

/**
 * The browser could not get memory for the whole sound or picture of a long file. Seen raw as
 * «NotSupportedError: Failed to construct 'AudioBuffer': createBuffer(2, 44441600, 48000) failed»
 * (fade-video, 926 s) and «RangeError: Array buffer allocation failed» (audio-joiner, 280 s, Chrome 109)
 * in the 4 days to 12 Dec 2026.
 */
export const OUT_OF_MEMORY_MESSAGE =
  'This file is too long for the memory this browser gives one tab. Close other tabs and try again, or cut it into shorter parts first with the Video Splitter (life2film.com/tools/video-splitter/).';

export function isOutOfMemory(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    (error.name === 'RangeError' && /array buffer allocation failed/i.test(error.message)) ||
    /createBuffer\([^)]*\) failed/i.test(error.message) ||
    /out of memory/i.test(error.message)
  );
}

export function explainFailure(error: unknown): string | null {
  if (isFileLost(error)) return FILE_LOST_MESSAGE;
  if (error instanceof Error && error.name === 'UnsupportedInputFormatError') return FORMAT_REFUSED_MESSAGE;
  if (isOutOfMemory(error)) return OUT_OF_MEMORY_MESSAGE;
  return null;
}
