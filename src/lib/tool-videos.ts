/**
 * Short demo films of the tools (made by SuperDuperAI Studio, `studio tool-demo video <slug>`; the
 * Studio project is `video/` in this repo). The page shows the 16:9 cut below the tool and the
 * offers, and the film's first frame becomes the page's og card. English voice, so English pages only.
 *
 * Files: `public/video/tools/<slug>-16x9.mp4`, `-poster.jpg` (1280x720), `-og.jpg` (1200x630).
 * Served as plain static files (no Function on /video/*): Cloudflare answers Range with 206.
 */
import shorts from './tool-shorts.json';

export interface ToolVideo {
  /** What the film shows, one sentence: the VideoObject description. */
  description: string;
  /** Length, seconds. */
  seconds: number;
  /** When the file was published on this site, YYYY-MM-DD. */
  uploaded: string;
  /** Languages with their own voiced film (`<slug>-916-<lang>.mp4`); every other language plays English. */
  langs?: string[];
}

export const TOOL_VIDEOS: Record<string, ToolVideo> = {
  'bpm-detector': {
    description: 'A song dropped into the BPM finder: 128 BPM and every beat found in the browser, then the beat grid exported for Final Cut Pro, Premiere Pro or DaVinci Resolve.',
    seconds: 22.3,
    uploaded: '2026-12-05',
  },
  'scene-detector': {
    description: 'A video dropped into the scene detector: all nine shots found in the browser, each as a thumbnail, then the cuts exported as markers for an editor.',
    seconds: 20.7,
    uploaded: '2026-12-05',
  },
  'auto-montage': {
    description: 'Five clips and a song dropped into the auto montage: a fifteen-second edit cut on the beat, made in the browser.',
    seconds: 18.8,
    uploaded: '2026-12-05',
  },
};

/**
 * The vertical how-to films (9:16, English voice), shown in the right column beside the tool.
 * Written by `video/factory/factory.py site` from the drafts that passed `studio proof` and a look
 * at their frames: `public/video/tools/<slug>-916.mp4` and `<slug>-916-poster.jpg` (540x960).
 * `video/factory/demo_films.py site` writes the newer ones, a folder per tool.
 */
export interface ToolShort {
  lang_at?: Record<string, string>;
  lang_seconds?: Record<string, number>;
  /** Length, seconds. */
  seconds: number;
  /** When the file was published on this site, YYYY-MM-DD. */
  uploaded: string;
  /** Languages with their own voiced film (`<slug>-916-<lang>.mp4`); every other language plays English. */
  langs?: string[];
  /** The film's files sit in the tool's own folder (`<slug>/<lang>.mp4`, `.jpg`): every film since 26 Dec 2026. The older ones keep the flat address Google knows. */
  folder?: boolean;
}

export const TOOL_SHORTS: Record<string, ToolShort> = shorts;

export const shortFiles = (slug: string, lang = 'en') => {
  const voiced = lang !== 'en' && TOOL_SHORTS[slug]?.langs?.includes(lang);
  if (TOOL_SHORTS[slug]?.folder) {
    const base = `/video/tools/${slug}/${voiced ? lang : 'en'}`;
    return { mp4: `${base}.mp4`, poster: `${base}.jpg` };
  }
  const own = voiced ? `-${lang}` : '';
  return { mp4: `/video/tools/${slug}-916${own}.mp4`, poster: `/video/tools/${slug}-916${own}-poster.jpg` };
};

export const videoFiles = (slug: string) => ({
  mp4: `/video/tools/${slug}-16x9.mp4`,
  poster: `/video/tools/${slug}-poster.jpg`,
  og: `/video/tools/${slug}-og.jpg`,
});

/** ISO 8601 duration for schema.org: 22.3 → PT23S (rounded up; Google reads whole seconds). */
export const isoDuration = (seconds: number) => `PT${Math.ceil(seconds)}S`;
