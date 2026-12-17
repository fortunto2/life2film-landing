/**
 * Our Christmas tracks: public-domain melodies arranged and recorded by us (CC0), listed in
 * christmas-tracks.json by scripts/christmas-music/carols.py; sources in
 * public/audio/christmas/SOURCES.md. The holiday video maker and add-christmas-music read them here.
 */
import list from './christmas-tracks.json';
import type { Lang } from '../i18n';

export interface ChristmasTrack {
  id: string;
  title: Record<string, string>;
  file: string;
  mood: string;
  bpm: number;
  seconds: number;
  work: string;
}

export const TRACKS: ChristmasTrack[] = list;

/** A track's name in `lang`, the English one where no translation was written. */
export const trackName = (t: ChristmasTrack, lang: Lang): string => t.title[lang] ?? t.title.en;

/** Download one of our tracks as a File, so it goes through the same decoders as a song the person picked. */
export async function fetchTrack(id: string): Promise<File> {
  const t = TRACKS.find((x) => x.id === id);
  if (!t) throw new Error(`No track «${id}».`);
  const r = await fetch(t.file);
  if (!r.ok) throw new Error(`The music did not load (${r.status}). Check the connection and try again.`);
  return new File([await r.blob()], `${t.id}.m4a`, { type: 'audio/mp4' });
}
