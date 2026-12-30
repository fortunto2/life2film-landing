import { describe, expect, it } from 'vitest';
import { clipOf, clipWithSound, cutsOf, frameSchedule, pickSong, toSegments } from './auto-montage';

describe('toSegments', () => {
  it('2-second windows scored by the mean of their frames, best frame kept, dark ones marked garbage', () => {
    const frames = [0.25, 0.75, 1.25, 1.75, 2.25, 2.75].map((t, i) => ({ t, score: [0.9, 0.7, 0.5, 0.9, 0.1, 0.2][i] }));
    const s = toSegments(frames, 3, 1, 10);
    expect(s.map((x) => [x.segment_id, x.source_id, x.source_file, x.start, x.end])).toEqual([[10, 2, 'clip-2', 0, 2], [11, 2, 'clip-2', 2, 3]]);
    expect(s[0].score).toBeCloseTo(0.75);
    expect(s[0].best_frame_ts).toBe(0.25);
    expect(s[1].is_garbage).toBe(true);
  });
});

describe('frameSchedule', () => {
  it('one output frame per 1/30 s of each shot, from its own clip, in order', () => {
    const f = frameSchedule([
      { trim_start: 5, trim_end: 5.5, output_start: 0, speed: 1, segment_id: 0, source_id: 3 },
      { trim_start: 1, trim_end: 2, output_start: 0.5, speed: 1, segment_id: 1, source_id: 1 },
    ], 30);
    expect(f).toHaveLength(45);
    expect(f[0]).toEqual({ source: 2, t: 5 });
    expect(f[15]).toEqual({ source: 0, t: 1 });
    expect(f[44].t).toBeCloseTo(1 + 29 / 30);
  });
});

describe('clipOf', () => {
  it('reads the clip from source_file: one clip comes back from the planner as source_id 0', () => {
    expect(clipOf({ source_id: 0, source_file: 'clip-1' }, 1)).toBe(1);
    expect(clipOf({ source_id: 0 }, 1)).toBe(1);
    expect(clipOf({ source_id: 2, source_file: 'clip-3' }, 3)).toBe(3);
    expect(clipOf({ source_id: 2 }, 3)).toBe(2);
  });
  it('refuses a clip that was not added instead of rendering from nothing', () => {
    expect(() => clipOf({ source_id: 0 }, 2)).toThrow(/not one of the 2/);
    expect(() => clipOf({ source_id: 1, source_file: 'clip-4' }, 3)).toThrow(/clip-4/);
  });
});

describe('cutsOf', () => {
  it('names the clip each shot was cut from: the planner counts clips from 1', () => {
    const shot = (source_id: number, output_start: number) => ({ trim_start: 1, trim_end: 2, output_start, speed: 1, segment_id: 0, source_id });
    const cuts = cutsOf([shot(1, 0), shot(3, 1), shot(2, 2)], [{ name: 'a.mov' }, { name: 'b.mov' }, { name: 'c.mov' }]);
    expect(cuts.map((c) => c.file)).toEqual(['a.mov', 'c.mov', 'b.mov']);
    expect(cuts[1]).toEqual({ file: 'c.mov', source: 3, srcIn: 1, srcOut: 2, recIn: 1, speed: 1 });
  });
});

describe('clipWithSound', () => {
  const clip = (name: string, size: number) => new File([new Uint8Array(size)], name);
  const opened = (...tracks: unknown[]) => tracks.map((t) => ({ input: { getPrimaryAudioTrack: async () => t } })) as never;
  it('takes the largest clip that has a sound track, not a larger silent one', async () => {
    const clips = [clip('small.mp4', 1), clip('medium.mp4', 5), clip('drone.mp4', 9)];
    expect((await clipWithSound(clips, opened({}, {}, null)))?.name).toBe('medium.mp4');
    expect(await clipWithSound(clips, opened(null, null, null))).toBeNull();
  });
});

describe('pickSong', () => {
  const f = (name: string, type: string, size = 1) => new File([new Uint8Array(size)], name, { type });
  it('the picked song wins; audio among the clips is not a clip', () => {
    const s = f('s.mp3', 'audio/mpeg');
    const r = pickSong([f('a.mp4', 'video/mp4'), f('x.m4a', 'audio/x-m4a')], s);
    expect([r.clips.map((c) => c.name), r.song?.name, r.source]).toEqual([['a.mp4'], 's.mp3', 'picked']);
  });
  it('an audio file dropped with the clips is the song', () => {
    const r = pickSong([f('song.mp3', ''), f('a.mov', 'video/quicktime')], null);
    expect([r.clips.map((c) => c.name), r.song?.name, r.source]).toEqual([['a.mov'], 'song.mp3', 'dropped']);
  });
  it('no song: the largest clip lends its sound', () => {
    const r = pickSong([f('a.mp4', 'video/mp4', 3), f('b.mp4', 'video/mp4', 9)], null);
    expect([r.song?.name, r.source]).toEqual(['b.mp4', 'own']);
  });
  it('nothing to cut: no song either', () => {
    expect(pickSong([], null).song).toBeNull();
  });
});
