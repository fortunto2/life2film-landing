/**
 * The video editor's export: the timeline (src/lib/timeline.ts) rendered frame-exact through the
 * same shot renderer as the auto montage, 720p, cover-fit, with an optional song and the clips' own
 * sound. The page's preview is plain <video> elements; only this is exact.
 */
import { coverFrame } from './frame-size';
import { openVideo, type OpenedVideo } from './canvas-out';
import { renderShots, type Shot } from './render-shots';
import { MIN_SHOT, offsets, type TimelineShot } from './timeline';

export type EditorShape = 'auto' | '9:16' | '16:9';

/** Timeline shots as renderer shots (source_id from 1, speed 1). */
export function toRenderShots(shots: TimelineShot[]): Shot[] {
  const at = offsets(shots);
  return shots.map((s, i) => ({ trim_start: s.start, trim_end: s.end, output_start: at[i], speed: 1, segment_id: s.id, source_id: s.clip + 1 }));
}

/**
 * 720p frame size: the majority of the clips used, ties portrait (the app's rule), or the picked
 * shape; smaller when even the sharpest clip would be enlarged (`coverFrame`).
 */
export function frameSize(shape: EditorShape, sizes: { width: number; height: number }[]): [number, number] {
  const portrait = shape === '9:16' || (shape === 'auto' && sizes.filter((c) => c.height > c.width).length * 2 >= sizes.length);
  return portrait ? coverFrame(720, 1280, sizes) : coverFrame(1280, 720, sizes);
}

/**
 * A clip's length in seconds. A video recorded in a browser carries none and its <video> says
 * Infinity, which sent the ruler's loop round forever and killed the tab; `measure` (the packets, by
 * `probe`) is asked then. Throws the reason when the file cannot be a clip.
 */
export async function clipLength(shown: number, measure: () => Promise<number>): Promise<number> {
  const seconds = Number.isFinite(shown) ? shown : await measure();
  if (!Number.isFinite(seconds)) throw new Error('no duration');
  if (seconds < MIN_SHOT) throw new Error('clip too short');
  return seconds;
}

export interface ClipIntakeOptions<C> {
  /** Copies `files` under `pick` and spares the copies named in `keep`: the shell's `keepReadable`. */
  copy: (files: File[], pick: string, keep: string[]) => Promise<File[]>;
  /** A fresh name for a pick's copies: the shell's `newPick`. */
  newPick: () => string;
  /** How many more clips fit, asked when the pick's turn comes. */
  room: () => number;
  /** Rejects with the reason the file cannot be a clip. */
  open: (file: File) => Promise<C>;
  land: (pick: { clips: C[]; refused: { file: File; error: unknown }[]; leftOut: number }) => void;
}

/**
 * Picked files on their way into the timeline. The shell keeps readable copies of the last pick only
 * and deletes the earlier ones, which is right for a tool that replaces its file. The editor adds: a
 * second pick deleted the first clips' copies and Export failed with a lost file. So the editor turns
 * the shell's copying off and copies here, naming every pick whose clips are still in the film.
 *
 * One pick at a time: a small second pick used to land before a large first one, and both counted the
 * same free places. `settled` is what Export waits for: every pick has landed, those added meanwhile
 * included. False when a file was refused during the wait, so a film is never saved without a clip
 * the person has not yet been told about.
 */
export function clipIntake<C>(o: ClipIntakeOptions<C>): { add: (files: File[]) => Promise<void>; settled: () => Promise<boolean> } {
  const inUse = new Set<string>();
  let last: Promise<unknown> = Promise.resolve();
  let refusals = 0;
  const take = async (files: File[]) => {
    const wanted = files.slice(0, Math.max(0, o.room()));
    const clips: C[] = [], refused: { file: File; error: unknown }[] = [];
    if (wanted.length) {
      const pick = o.newPick();
      const keep = [...inUse];
      inUse.add(pick);
      for (const file of await o.copy(wanted, pick, keep)) {
        try { clips.push(await o.open(file)); } catch (error) { refused.push({ file, error }); }
      }
      if (!clips.length) inUse.delete(pick);
    }
    refusals += refused.length;
    o.land({ clips, refused, leftOut: files.length - wanted.length });
  };
  return {
    add: (files) => {
      const turn = last.then(() => take(files));
      last = turn.catch(() => undefined);
      return turn;
    },
    settled: async () => {
      const before = refusals;
      for (let seen: unknown = null; seen !== last;) { seen = last; await last; }
      return refusals === before;
    },
  };
}

export interface EditorExport { blob: Blob; duration: number; shots: number; clipsUsed: number }

/**
 * `openVideo` puts the file's name in its message, for the person. Names must not reach analytics, so
 * the error carries it apart as well (`fileNames`), for the report to take out.
 */
async function openNamed(file: File): Promise<OpenedVideo> {
  try {
    return await openVideo(file, true);
  } catch (error) {
    throw error instanceof Error ? Object.assign(error, { fileNames: [file.name] }) : error;
  }
}

/** The clip an export failed on, when the error names one: the file its report is about. */
export function failedFile(error: unknown, files: File[]): File | undefined {
  const names = (error as { fileNames?: string[] } | null | undefined)?.fileNames;
  return files.find((f) => names?.includes(f.name));
}

export async function exportFilm(
  clips: File[], shots: TimelineShot[], o: { shape: EditorShape; song?: File | null; keepClipSound: boolean; onProgress?: (f: number) => void },
): Promise<EditorExport> {
  if (!shots.length) throw new Error('The timeline is empty.');
  const used = [...new Set(shots.map((s) => s.clip))];
  const opened: (OpenedVideo | null)[] = clips.map(() => null);
  for (const i of used) opened[i] = await openNamed(clips[i]);
  const [W, H] = frameSize(o.shape, used.map((i) => opened[i]!));
  const r = await renderShots(opened as OpenedVideo[], toRenderShots(shots), { W, H, song: o.song, keepClipSound: o.keepClipSound, onProgress: o.onProgress });
  return { ...r, shots: shots.length, clipsUsed: used.length };
}
