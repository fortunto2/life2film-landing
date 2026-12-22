/**
 * What makes a travel film more than a slideshow: the shots go in the order they were taken, and each
 * new day says so. The date is read from the file itself (a photo's EXIF, a phone clip's MP4/MOV header),
 * in the browser. The film is cut by `makeHolidayVideo` (holiday-video-maker.ts), as on the holiday page.
 */
import { isPhoto } from './holiday-video-maker';
import type { Lang } from '../i18n';

/** A file and the wall-clock time it was shot; null when the file does not say (a screenshot, a messenger copy). */
export interface Shot { file: File; at: Date | null }

const plausible = (d: Date): Date | null => (Number.isFinite(d.getTime()) && d.getFullYear() >= 1995 && d.getTime() < Date.now() + 2 * 86_400_000 ? d : null);

const latin = (b: ArrayBuffer) => new TextDecoder('latin1').decode(b);

/** The earliest «2026:06:03 14:22:10» in the bytes: EXIF also carries the edit time, which is later. */
export function exifDate(text: string): Date | null {
  const found = [...text.matchAll(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)\0/g)]
    .map((m) => plausible(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])))
    .filter((d) => d !== null);
  return found.length ? new Date(Math.min(...found.map(Number))) : null;
}

/** An iPhone's own «2026-06-03T14:22:10+0300» keeps the local day; `mvhd` is UTC seconds since 1904. */
export function movieDate(moov: ArrayBuffer): Date | null {
  const m = latin(moov).match(/(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:Z|[+-]\d\d:?\d\d)/);
  if (m) return plausible(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  const v = new DataView(moov);
  if (v.byteLength < 32 || latin(moov.slice(12, 16)) !== 'mvhd') return null;
  const seconds = v.getUint8(16) === 1 ? Number(v.getBigUint64(20)) : v.getUint32(20);
  return plausible(new Date((seconds - 2_082_844_800) * 1000));
}

/** The `moov` box of an MP4/MOV, found by walking the top-level boxes: a long clip is never read whole. */
async function moovOf(file: Blob): Promise<ArrayBuffer | null> {
  for (let at = 0; at + 8 <= file.size;) {
    const head = await file.slice(at, at + 16).arrayBuffer();
    const v = new DataView(head);
    let size = v.getUint32(0);
    if (size === 1 && head.byteLength === 16) size = Number(v.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) return null;
    if (latin(head.slice(4, 8)) === 'moov') return size > 32 * 1024 * 1024 ? null : file.slice(at, at + size).arrayBuffer();
    at += size;
  }
  return null;
}

export async function shotDate(file: File): Promise<Date | null> {
  try {
    if (!isPhoto(file)) {
      const moov = await moovOf(file);
      return moov && movieDate(moov);
    }
    // a JPEG's EXIF is at the front; a HEIC may keep it anywhere
    const whole = /\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type);
    return exifDate(latin(await file.slice(0, whole ? file.size : 256 * 1024).arrayBuffer()));
  } catch {
    return null; // no date is a normal answer: the shot keeps its place at the end
  }
}

/** Oldest first; shots without a date keep their order after the dated ones. */
export function inOrder(shots: Shot[]): Shot[] {
  return [...shots.filter((s) => s.at).sort((a, b) => +a.at! - +b.at!), ...shots.filter((s) => !s.at)];
}

/** At most `max` shots, evenly across the trip with its first and last kept: a hundred photos are not cut to day one. */
export function spread<T>(shots: T[], max: number): T[] {
  if (shots.length <= max) return shots;
  return Array.from({ length: max }, (_, i) => shots[Math.round((i * (shots.length - 1)) / (max - 1))]);
}

const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/**
 * The caption of each shot: «Day 3» where the day changes, '' elsewhere. Days count from the first
 * one shot, so a day without a photo leaves its number out. One day in all: no captions.
 */
export function dayCaptions(shots: Shot[], word: (n: number) => string): string[] {
  const days = shots.map((s) => (s.at ? dayNumber(s.at) : null));
  const known = days.filter((d) => d !== null);
  if (new Set(known).size < 2) return shots.map(() => '');
  const first = Math.min(...known);
  let last: number | null = null;
  return days.map((d) => {
    if (d === null || d === last) return '';
    last = d;
    return word(d - first + 1);
  });
}

/** «Our trip, June 2026» from the shots' dates; without dates, the words alone. */
export function tripTitle(shots: Shot[], lang: Lang, trip: string): string {
  const first = inOrder(shots)[0]?.at;
  if (!first) return trip;
  const month = first.toLocaleDateString(lang, { month: 'long' });
  return `${trip}, ${month} ${first.getFullYear()}`;
}
