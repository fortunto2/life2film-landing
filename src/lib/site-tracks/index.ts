/**
 * Our own recordings (CC0), listed in tracks.json by scripts/site-music/render.py: Christmas carols and
 * travel tunes. Sources in public/audio/<set>/SOURCES.md. The tools take a set through `tracksOf`.
 */
import list from './tracks.json';
import type { Lang } from '../../i18n';

export type TrackSet = 'christmas' | 'travel';

export interface SiteTrack {
  id: string;
  set: string;
  title: Record<string, string>;
  file: string;
  mood: string;
  bpm: number;
  seconds: number;
  work: string;
}

export const TRACKS: SiteTrack[] = list;

export const tracksOf = (set: TrackSet): SiteTrack[] => TRACKS.filter((t) => t.set === set);

/** A track's name in `lang`, the English one where no translation was written. */
export const trackName = (t: SiteTrack, lang: Lang): string => t.title[lang] ?? t.title.en;

/** Download one of our tracks as a File, so it goes through the same decoders as a song the person picked. */
export async function fetchTrack(id: string): Promise<File> {
  const t = TRACKS.find((x) => x.id === id);
  if (!t) throw new Error(`No track «${id}».`);
  const r = await fetch(t.file);
  if (!r.ok) throw new Error(`The music did not load (${r.status}). Check the connection and try again.`);
  return new File([await r.blob()], `${t.id}.m4a`, { type: 'audio/mp4' });
}
