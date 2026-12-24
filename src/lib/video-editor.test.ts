import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { clipIntake, clipLength, exportFilm, failedFile, frameSize, toRenderShots, type ClipIntakeOptions } from './video-editor';
import { toolFailedProps } from './track';
import { frameSchedule } from './render-shots';
import { addClips, split, totalLength, trim } from './timeline';

describe('video editor export', () => {
  it('the rendered frames cover the timeline: same length, each shot from its own clip and trim', () => {
    let s = addClips([], [4, 2], 0);
    s = trim(s, 0, 'start', 1, 4);
    s = split(s, 1.5);
    const r = toRenderShots(s);
    expect(r.map((x) => [x.source_id, x.trim_start, x.trim_end, x.output_start])).toEqual([[1, 1, 2.5, 0], [1, 2.5, 4, 1.5], [2, 0, 2, 3]]);
    const f = frameSchedule(r, 30);
    expect(f.length / 30).toBeCloseTo(totalLength(s), 1);
    expect(f[45]).toEqual({ source: 0, t: 2.5 });
    expect(f[90]).toEqual({ source: 1, t: 0 });
  });
  it('shape: majority of clips, ties portrait, or the one picked', () => {
    const p = { width: 1080, height: 1920 }, l = { width: 1920, height: 1080 };
    expect(frameSize('auto', [p, l])).toEqual([720, 1280]);
    expect(frameSize('auto', [l, l, p])).toEqual([1280, 720]);
    expect(frameSize('16:9', [p])).toEqual([1280, 720]);
  });
});

vi.mock('./canvas-out', async (original) => ({
  ...(await original<typeof import('./canvas-out')>()),
  openVideo: async (f: File) => {
    if (f.name.startsWith('Private')) throw new Error(`${f.name}: this browser cannot decode it.`);
    return { width: 1920, height: 1080 };
  },
}));

const file = (name: string) => new File(['x'], name, { type: 'video/mp4' });
const EDITOR = readFileSync(new URL('../components/tools/VideoEditor.astro', import.meta.url), 'utf8');

/** An intake over the pinned shell's rule: a pick deletes this page's copies except its own and `keep`. */
function intake(over: Partial<ClipIntakeOptions<string>> = {}) {
  const copies = new Set<string>(), landed: string[] = [], said: { refused: string[]; leftOut: number }[] = [];
  let n = 0;
  const it = clipIntake<string>({
    copy: async (files, pick, keep) => {
      for (const c of copies) if (c !== pick && !keep.includes(c)) copies.delete(c);
      copies.add(pick);
      return files;
    },
    newPick: () => `pick-${++n}`,
    room: () => 10 - landed.length,
    open: async (f) => f.name,
    land: ({ clips, refused, leftOut }) => { landed.push(...clips); said.push({ refused: refused.map((r) => r.file.name), leftOut }); },
    ...over,
  });
  return { ...it, copies, landed, said };
}

describe('clips on their way into the timeline', () => {
  it('a later pick keeps the copies of the clips already in the film', async () => {
    const t = intake();
    await t.add([file('a.mp4')]);
    await t.add([file('b.mp4')]);
    await t.add([file('c.mp4')]);
    expect([...t.copies]).toEqual(['pick-1', 'pick-2', 'pick-3']);
  });
  it('the copies of a pick that gave no clip are let go, and what was refused or left out is said', async () => {
    const t = intake({ open: async (f) => { if (f.name === 'bad.avi') throw new Error('refused'); return f.name; } });
    await t.add([file('bad.avi')]);
    await t.add(Array.from({ length: 12 }, (_, i) => file(`${i}.mp4`)));
    expect([...t.copies]).toEqual(['pick-2']);
    expect(t.said).toEqual([{ refused: ['bad.avi'], leftOut: 0 }, { refused: [], leftOut: 2 }]);
  });
  it('picks land in the order they were made, and share one count of free places', async () => {
    const slow = Promise.withResolvers<void>();
    const t = intake({ open: async (f) => { if (f.name === 'large.mp4') await slow.promise; return f.name; } });
    const first = t.add([file('large.mp4')]);
    const second = t.add(Array.from({ length: 10 }, (_, i) => file(`${i}.mp4`)));
    setTimeout(slow.resolve, 5);
    await Promise.all([first, second]);
    expect(t.landed).toEqual(['large.mp4', '0.mp4', '1.mp4', '2.mp4', '3.mp4', '4.mp4', '5.mp4', '6.mp4', '7.mp4', '8.mp4']);
    expect(t.said[1].leftOut).toBe(1);
  });
  it('Export waits for clips still opening, also for a pick made during the wait', async () => {
    const slow = Promise.withResolvers<void>();
    const t = intake({ open: async (f) => { await slow.promise; return f.name; } });
    void t.add([file('a.mp4')]);
    let ready: boolean | null = null;
    const wait = t.settled().then((r) => { ready = r; });
    void t.add([file('b.mp4')]);
    await new Promise((r) => setTimeout(r, 5));
    expect(ready).toBeNull();
    slow.resolve();
    await wait;
    expect(ready).toBe(true);
    expect(t.landed).toEqual(['a.mp4', 'b.mp4']);
  });
  it('a clip refused while Export waits stops that export; the next press goes on without it', async () => {
    const t = intake({ open: async (f) => { if (f.name === 'bad.avi') throw new Error('refused'); return f.name; } });
    void t.add([file('a.mp4'), file('bad.avi')]);
    expect(await t.settled()).toBe(false);
    expect(await t.settled()).toBe(true);
    expect(EDITOR).toMatch(/run: async \(\{ status \}\) => \{\s*(\/\/[^\n]*\s*)*if \(!\(await intake\.settled\(\)\)\) return;/);
  });
  it('the page turns off the shell\u2019s own copying, which deletes the earlier clips on every pick', () => {
    expect(EDITOR).toMatch(/mountTool\(\{[^}]*?keepReadable: false/);
    expect(EDITOR).toMatch(/copy: keepReadable,/);
  });
});

describe('an export that fails on one clip', () => {
  it('names the clip to the person and to nobody else', async () => {
    const files = [file('holiday.mp4'), file('Private-Appointment.mov')];
    const error = await exportFilm(files, addClips([], [2, 2], 0), { shape: 'auto', keepClipSound: true }).catch((e: unknown) => e);
    expect(error).toMatchObject({ message: 'Private-Appointment.mov: this browser cannot decode it.', fileNames: ['Private-Appointment.mov'] });
    expect(failedFile(error, files)).toBe(files[1]);
    expect(JSON.stringify(toolFailedProps('run', error, failedFile(error, files)))).not.toMatch(/Private|holiday/);
    expect(EDITOR).toContain("toolFailed('run', error, failedFile(error, clips.map((c) => c.file)) ??");
  });
  it('an error that names no clip leaves the choice to the page', () => {
    expect(failedFile(new Error('encoder'), [file('a.mp4')])).toBeUndefined();
    expect(failedFile(null, [file('a.mp4')])).toBeUndefined();
  });
});

describe('the length of a clip', () => {
  const never = async (): Promise<number> => { throw new Error('measured for nothing'); };
  it('a browser recording says Infinity: the packets are measured instead', async () => {
    expect(await clipLength(12.5, never)).toBe(12.5);
    expect(await clipLength(Infinity, async () => 7.2)).toBe(7.2);
    expect(EDITOR).toContain('clipLength(video.duration, async () => (await probe(file)).duration)');
  });
  it('no finite length, or too little of it, is refused with the reason', async () => {
    await expect(clipLength(Infinity, async () => Infinity)).rejects.toThrow('no duration');
    await expect(clipLength(NaN, async () => NaN)).rejects.toThrow('no duration');
    await expect(clipLength(0.1, never)).rejects.toThrow('clip too short');
  });
});
