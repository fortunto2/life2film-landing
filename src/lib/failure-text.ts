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

export function explainFailure(error: unknown): string | null {
  if (isFileLost(error)) return FILE_LOST_MESSAGE;
  if (error instanceof Error && error.name === 'UnsupportedInputFormatError') return FORMAT_REFUSED_MESSAGE;
  return null;
}
