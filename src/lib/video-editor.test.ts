import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipIntake, frameSize, toRenderShots, type ClipIntakeOptions } from './video-editor';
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
  it('the page turns off the shell\u2019s own copying, which deletes the earlier clips on every pick', () => {
    expect(EDITOR).toMatch(/mountTool\(\{[^}]*?keepReadable: false/);
    expect(EDITOR).toMatch(/copy: keepReadable,/);
  });
});
