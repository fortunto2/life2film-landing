/**
 * Places for the travel map: the city list (Natural Earth, 7,342 towns named in six languages, built by
 * scripts/build-map.py), a search over it as the person types, and where a photo or a phone clip was
 * taken, read from the file itself. Nothing is asked of a server: both lists are static files of ours.
 */
import type { Lang } from '../../i18n';
import { isPhoto } from '../holiday-video-maker';
import { moovOf } from '../dated-film';

/** The order of the names in public/maps/cities.json (LANGS in the script). */
const NAME_ORDER: Lang[] = ['en', 'es', 'pt', 'tr', 'id', 'ru'];

export interface City { lat: number; lon: number; cc: string; names: string[] }
export interface Point { lat: number; lon: number }

export async function loadCities(): Promise<City[]> {
  const r = await fetch('/maps/cities.json');
  if (!r.ok) throw new Error(`The list of cities did not load (${r.status}). Check the connection and try again.`);
  return parseCities(await r.json());
}

export const parseCities = (rows: (string | number)[][]): City[] =>
  rows.map(([lat, lon, cc, ...names]) => ({ lat: Number(lat), lon: Number(lon), cc: String(cc), names: names.map(String) }));

/** The city's name in `lang`; the English one where the list has no other. */
export const cityName = (c: City, lang: Lang): string => c.names[Math.max(0, NAME_ORDER.indexOf(lang))] ?? c.names[0];

export function countryName(c: City, lang: Lang): string {
  if (!c.cc) return '';
  try { return new Intl.DisplayNames([lang], { type: 'region' }).of(c.cc) ?? ''; } catch { return ''; }
}

/** «São Paulo» and «sao paulo», «İzmir» and «izmir», «Орёл» and «орел» are the same thing to a person typing. */
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/[’'`.]/g, '').replace(/[\s-]+/g, ' ').trim();

/**
 * Up to `max` cities whose name, in any of the languages, starts with `query`; then those with a later
 * word that does («york» finds New York). The list is ordered by population, so the answers are too:
 * «Paris» is the one in France. A country after a comma narrows it: «Paris, US».
 */
export function findCities(cities: City[], query: string, lang: Lang, max = 6): City[] {
  const [name, country = ''] = query.split(',').map(fold);
  if (!name) return [];
  const starts: City[] = [], later: City[] = [];
  for (const c of cities) {
    const names = c.names.map(fold);
    const hit = names.some((n) => n.startsWith(name)) ? starts : names.some((n) => n.includes(` ${name}`)) ? later : null;
    if (!hit) continue;
    if (country && fold(c.cc) !== country && !fold(countryName(c, lang)).startsWith(country) && !fold(countryName(c, 'en')).startsWith(country)) continue;
    hit.push(c);
    if (starts.length >= max) break;
  }
  const exact = starts.filter((c) => c.names.some((n) => fold(n) === name));
  return [...exact, ...starts.filter((c) => !exact.includes(c)), ...later].slice(0, max);
}

/** What a person typed or pasted: one place, «city, country», or a whole list of cities with commas. */
export function readPlaces(cities: City[], text: string, lang: Lang): { found: City[]; missing: string[] } {
  const parts = text.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 2) {
    const one = findCities(cities, parts.join(','), lang, 1);
    if (one.length) return { found: one, missing: [] };
  }
  const found: City[] = [], missing: string[] = [];
  for (const p of parts) {
    const c = findCities(cities, p, lang, 1)[0];
    if (c) found.push(c); else missing.push(p);
  }
  return { found, missing };
}

const RAD = Math.PI / 180;
/** Great-circle distance, km. */
export function distance(a: Point, b: Point): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The name a place goes by: the biggest city within 25 km, else the nearest within 100, else none. */
export function nearestCity(cities: City[], at: Point): City | null {
  let best: City | null = null, km = 100;
  for (const c of cities) {
    if (Math.abs(c.lat - at.lat) > 1) continue; // a degree of latitude is 111 km
    const d = distance(c, at);
    if (d <= 25) return c;
    if (d < km) { best = c; km = d; }
  }
  return best;
}

// --- where a file was shot ---

const plausible = (lat: number, lon: number): Point | null =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0) ? { lat, lon } : null;

/** The GPS block of the EXIF in these bytes. The TIFF header is looked for, so a HEIC's reads like a JPEG's. */
export function exifPlace(buffer: ArrayBuffer): Point | null {
  const bytes = new Uint8Array(buffer), v = new DataView(buffer);
  for (let i = 0; i + 14 < bytes.length; i++) {
    // «Exif\0\0» and then the TIFF header
    if (bytes[i] !== 0x45 || bytes[i + 1] !== 0x78 || bytes[i + 2] !== 0x69 || bytes[i + 3] !== 0x66 || bytes[i + 4] || bytes[i + 5]) continue;
    const at = i + 6, le = v.getUint16(at) === 0x4949;
    if (!le && v.getUint16(at) !== 0x4d4d) continue;
    try {
      const found = gpsOf(v, at, le);
      if (found) return found;
    } catch { /* cut short or damaged: keep looking */ }
  }
  return null;
}

function gpsOf(v: DataView, tiff: number, le: boolean): Point | null {
  const entries = (offset: number) => {
    const n = v.getUint16(tiff + offset, le);
    return Array.from({ length: n }, (_, k) => tiff + offset + 2 + k * 12).map((e) => ({ tag: v.getUint16(e, le), value: e + 8 }));
  };
  const pointer = entries(v.getUint32(tiff + 4, le)).find((e) => e.tag === 0x8825);
  if (!pointer) return null;
  const gps = new Map(entries(v.getUint32(pointer.value, le)).map((e) => [e.tag, e.value]));
  const degrees = (tag: number, ref: number, negative: string): number => {
    const value = gps.get(tag), sign = gps.get(ref);
    if (value === undefined || sign === undefined) return NaN;
    const at = tiff + v.getUint32(value, le);
    const [d, m, s] = [0, 1, 2].map((k) => v.getUint32(at + k * 8, le) / (v.getUint32(at + k * 8 + 4, le) || 1));
    return (d + m / 60 + s / 3600) * (String.fromCharCode(v.getUint8(sign)) === negative ? -1 : 1);
  };
  return plausible(degrees(2, 1, 'S'), degrees(4, 3, 'W'));
}

/** A phone clip's ISO 6709 place, «+36.8969+030.7133+039/», kept in its `moov`. */
export function moviePlace(moov: ArrayBuffer): Point | null {
  const m = new TextDecoder('latin1').decode(moov).match(/([+-]\d{1,2}\.\d{2,})([+-]\d{1,3}\.\d{2,})(?:[+-]\d|\/)/);
  return m ? plausible(Number(m[1]), Number(m[2])) : null;
}

/** Where the file says it was shot; null when it does not (a screenshot, a messenger copy, a picker that removed it). */
export async function shotPlace(file: File): Promise<Point | null> {
  try {
    if (!isPhoto(file)) {
      const moov = await moovOf(file);
      return moov && moviePlace(moov);
    }
    const whole = /\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type);
    return exifPlace(await file.slice(0, whole ? file.size : 256 * 1024).arrayBuffer());
  } catch {
    return null;
  }
}
