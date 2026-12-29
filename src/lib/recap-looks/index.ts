import type { Lang } from '../../i18n';
import type { Shot } from '../dated-film';
import { canvasMp4, FPS, openVideo } from '../canvas-out';
import { canvasesAt, type Picture } from '../decode/frames-at';
import { dropRender } from '../decode/drop-render';
import { progressOverRuns, withSoftwareRetry } from '../failure-text';
import {
  frameFor, isPhoto, laySong, photoCanvas, sizeOf, songBeats,
  type HolidayOptions, type HolidayResult, type Shape,
} from '../holiday-video-maker';
import { namingFiles } from '../split-screen';
import { day, type Context } from './day';
import { wall } from './wall';
import { turn } from './turn';
import { prints } from './stills';

export const looks = { day, wall, turn };

export type Look = 'day' | 'wall' | 'turn';
export interface LookOptions {
  look: Look;
  line: string;
  end: string;
  names: boolean;
  lang: Lang;
  year: { label: string; last: number };
  shape: Shape;
  songIsOurs: boolean;
  /** The tempo of a track of ours (see HolidayOptions). */
  bpm?: number;
  onStage?: HolidayOptions['onStage'];
}
export interface LookResult extends HolidayResult { film: Shot[] }

export interface Scene {
  shots: Shot[];
  end: number;
  draw: (ctx: Context, t: number, pictures: ({ source: CanvasImageSource | null; width: number; height: number } | null)[]) => void;
}

async function* pictures(file: File, frames: number, w: number, h: number): AsyncGenerator<Picture, void> {
  if (isPhoto(file)) {
    const canvas = await photoCanvas(file, w, h);
    try {
      for (let i = 0; i < frames; i++) yield { canvas };
    } finally {
      canvas.width = canvas.height = 0;
    }
    return;
  }
  const clip = await namingFiles([file], openVideo(file, true));
  try {
    const from = Math.max(0, (clip.duration - frames / FPS) / 2);
    const times = Array.from({ length: frames }, (_, i) =>
      Math.max(0, Math.min(clip.duration - 0.001, from + (i / FPS) % Math.max(0.1, clip.duration))));
    yield* canvasesAt(clip, times);
  } finally {
    clip.input.dispose();
  }
}

export async function makeRecapLook(shots: Shot[], song: File, o: LookOptions): Promise<LookResult> {
  if (!shots.length) throw new Error('Add at least one photo or clip.');
  o.onStage?.('music', 0);
  const music = await songBeats(song, o.songIsOurs, o.bpm);
  const scenes = looks[o.look](shots, music, o);
  const film = [...new Set(scenes.flatMap(s => s.shots))];
  const cache = o.look === 'day' ? undefined : await prints(film, o.look);
  try {
    return await render(scenes, film, cache, song, music, o);
  } finally { cache?.release(); }
}

async function render(scenes: Scene[], film: Shot[], cache: Awaited<ReturnType<typeof prints>> | undefined,
  song: File, music: Awaited<ReturnType<typeof songBeats>>, o: LookOptions): Promise<LookResult> {
  const sizes: { width: number; height: number }[] = [];
  // Probing photos in parallel would open the entire film at full resolution.
  if (cache) sizes.push(...cache.pictures.map(p => p.original));
  else if (o.shape === 'auto') for (const { file } of film) sizes.push(await sizeOf(file));
  const [w, h] = frameFor(o.shape, sizes);
  const frames = Math.min(Math.round(scenes[scenes.length - 1].end * FPS), Math.floor(music.seconds * FPS));
  if (!frames) throw new Error('The song is too short.');
  const duration = frames / FPS;
  const progress = progressOverRuns(f => o.onStage?.('render', f));

  return withSoftwareRetry(async acceleration => {
    const out = await canvasMp4(w, h, true, acceleration);
    const { ctx, vsource, asource } = out;
    let streams: ReturnType<typeof pictures>[] = [];
    try {
      let frame = 0;
      for (const scene of scenes) {
        const end = Math.min(frames, Math.round(scene.end * FPS));
        if (frame >= end) continue;
        streams = cache ? [] : scene.shots.map(({ file }) => pictures(file, end - frame, w, h));
        for (; frame < end; frame++) {
          const sources = cache?.pictures ?? await Promise.all(streams.map(async (stream, i) => {
            const { value } = await namingFiles([scene.shots[i].file], stream.next());
            if (!value) return null;
            const source = value.canvas;
            return { source, width: source.width, height: source.height };
          }));
          const t = frame / FPS;
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, w, h);
          scene.draw(ctx, t, sources);
          await vsource.add(t, 1 / FPS);
          if (frame % 15 === 0) progress(acceleration, frame / frames);
        }
        await Promise.all(streams.map(stream => stream.return()));
      }
      vsource.close();
      if (asource) {
        o.onStage?.('sound', 0);
        await namingFiles([song], laySong(asource, song, duration, music.cue));
      }
      const blob = await out.finish();
      return { blob, duration, shots: film.length, used: film.length, bpm: music.bpm, cue: music.cue, film };
    } catch (error) {
      await dropRender(out, streams);
      throw error;
    }
  });
}
