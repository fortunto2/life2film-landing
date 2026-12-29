import { cover } from '../blur-fill';
import { monthCaptions, spreadMonths, type Shot } from '../dated-film';
import { PER_SHOT, MAX_SHOTS, drawLine, lineAlpha, planShots } from '../holiday-video-maker';
import { zoomAt } from '../slideshow';
import { looks, type LookOptions } from './index';
import type { LookId } from './words';

/** A small decoded picture; `source` is null until it is ready, and is filled in place. */
export interface PreviewPicture {
  source: CanvasImageSource | null;
  width: number;
  height: number;
}

export interface Preview {
  seconds: number;
  /** When the person's own line stands on the picture: a still preview shows this moment, typing goes back to it. */
  lineAt: number;
  /** The moment that shows what this look is: its card starts, or stands still, there. */
  poster: number;
  /** The files it draws, in film order. */
  files: File[];
  draw(ctx: CanvasRenderingContext2D, t: number): void;
}

export type PreviewOptions = Omit<LookOptions, 'onStage' | 'songIsOurs' | 'bpm' | 'look'> & {
  look: LookId;
  /** How many shots the month by month film takes: its short length is fewer. */
  most?: number;
};

/** The scenes of the export, or of the month by month film, over small pictures at 110 BPM, looping. */
export function makePreview(shots: Shot[], picture: (file: File) => PreviewPicture, o: PreviewOptions): Preview {
  const music = { beats: Array.from({ length: 140 }, (_, i) => (i * 60) / 110), seconds: 75 };
  if (!shots.length) return { seconds: 1, lineAt: 0, poster: 0, files: [], draw() {} };
  const film = o.look === 'months' ? months(shots, picture, music, o) : scenes({ ...o, look: o.look }, shots, picture, music);
  return {
    ...film,
    draw(ctx, t) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      film.draw(ctx, t % film.seconds);
    },
  };
}

function scenes(o: Omit<LookOptions, 'songIsOurs'>, shots: Shot[], picture: (file: File) => PreviewPicture, music: { beats: number[]; seconds: number }): Preview {
  const all = looks[o.look](shots, music, { ...o, songIsOurs: true });
  const frames = all.map((scene) => ({ scene, pictures: scene.shots.map((s) => picture(s.file)) }));
  const seconds = all[all.length - 1].end;
  return {
    seconds, lineAt: o.look === 'wall' ? seconds * 0.85 : 0.8,
    poster: { day: 0.8, wall: seconds * 0.68, turn: seconds * 0.4 }[o.look],
    files: [...new Set(all.flatMap((s) => s.shots.map((x) => x.file)))],
    draw(ctx, t) {
      const now = frames.find((f) => t < f.scene.end);
      now?.scene.draw(ctx, t, now.pictures);
    },
  };
}

/** The film of `makeHolidayVideo`, with the same plan, zoom and lines. */
function months(shots: Shot[], picture: (file: File) => PreviewPicture, music: { beats: number[]; seconds: number }, o: PreviewOptions): Preview {
  const film = spreadMonths(shots, o.most ?? MAX_SHOTS), plan = planShots(film.length, music.beats, music.seconds, PER_SHOT);
  const captions = o.names ? monthCaptions(film, o.lang) : [];
  const seconds = plan[plan.length - 1].end;
  return {
    seconds, lineAt: 1.2, poster: seconds * 0.55, files: film.map((s) => s.file),
    draw(ctx, t) {
      const { width: w, height: h } = ctx.canvas;
      const shot = plan.find((s) => t < s.end)!, into = t - shot.start, length = shot.end - shot.start;
      const p = picture(film[shot.item].file);
      if (p.source) {
        const r = cover(p.width, p.height, w, h), z = zoomAt(into / length);
        ctx.drawImage(p.source, (w - r.w * z) / 2, (h - r.h * z) / 2, r.w * z, r.h * z);
      }
      if (shot.item === 0) drawLine(ctx, o.line, w, h, 'title', lineAlpha(t, 0.3, shot.end, 0.6, 0.3));
      if (shot.item === plan.length - 1 && plan.length > 1) drawLine(ctx, o.end, w, h, 'end', lineAlpha(t, shot.start + 0.3, seconds));
      drawLine(ctx, captions[shot.item] ?? '', w, h, 'caption', lineAlpha(into, 0.05, length, 0.3, 0.3));
    },
  };
}
