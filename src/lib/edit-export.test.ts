import { describe, expect, it } from 'vitest';
import { clipNumber, recLength, toEditEDL, toEditFCPXML, toEditOTIO, type Cut } from './edit-export';

const cuts: Cut[] = [
  { file: 'clip1.mp4', srcIn: 2, srcOut: 3.4, recIn: 0 },
  { file: 'clip3.mp4', srcIn: 0.5, srcOut: 1.44, recIn: 1.4 },
  { file: 'clip1.mp4', srcIn: 4, srcOut: 6, recIn: 2.34, speed: 2 },
];
const opts = { title: 'montage', rate: 25, duration: 3.34, song: 'song.m4a' };

describe('edit export', () => {
  it('a sped-up shot is shorter on the timeline than its source part', () => {
    expect(recLength(cuts[2])).toBeCloseTo(1);
    expect(recLength(cuts[0])).toBeCloseTo(1.4);
  });

  it('EDL: one event per shot with source and record timecodes, the clip name, the song', () => {
    const edl = toEditEDL(cuts, opts);
    expect(edl).toContain('001  AX       V     C        00:00:02:00 00:00:03:10 00:00:00:00 00:00:01:10');
    expect(edl).toContain('002  AX       V     C        00:00:00:13 00:00:01:11 00:00:01:10 00:00:02:09');
    expect(edl).toContain('* FROM CLIP NAME: clip3.mp4');
    expect(edl).toContain('M2   AX       050.0');
    expect(edl).toContain('004  AX       A     C        00:00:00:00 00:00:03:09');
    expect(edl).toContain('* FROM CLIP NAME: song.m4a');
  });

  it('OTIO: clips in record order with their source ranges, a gap where nothing plays, a song track', () => {
    const o = JSON.parse(toEditOTIO([cuts[0], { ...cuts[1], recIn: 2 }], opts));
    const [video, audio] = o.tracks.children;
    expect(video.children.map((c: { OTIO_SCHEMA: string }) => c.OTIO_SCHEMA)).toEqual(['Clip.2', 'Gap.1', 'Clip.2']);
    expect(video.children[0].source_range.start_time.value).toBe(50);
    expect(video.children[0].source_range.duration.value).toBe(35);
    expect(video.children[1].source_range.duration.value).toBe(15);
    expect(video.children[2].media_references.DEFAULT_MEDIA.target_url).toBe('clip3.mp4');
    expect(audio.kind).toBe('Audio');
    expect(audio.children[0].name).toBe('song.m4a');
  });

  it('the sound of the second clip of one name is that clip, in FCPXML and OTIO', () => {
    const two = [{ ...cuts[0], file: 'IMG_1.MOV', source: 1 }, { ...cuts[1], file: 'IMG_1.MOV', source: 2 }];
    const x = toEditFCPXML(two, { ...opts, song: 'IMG_1.MOV', songSource: 2 });
    expect(x.match(/<asset id="s1"[\s\S]*?src="([^"]+)"/)![1]).toBe('./clip-2/IMG_1.MOV');
    const [video, audio] = JSON.parse(toEditOTIO(two, { ...opts, song: 'IMG_1.MOV', songSource: 2 })).tracks.children;
    const urls = [...video.children, ...audio.children].flatMap((c) => c.media_references?.DEFAULT_MEDIA.target_url ?? []);
    expect(urls).toEqual(['IMG_1.MOV', 'clip-2/IMG_1.MOV', 'clip-2/IMG_1.MOV']);
  });

  it('the sound of a clip that has no picture in the film keeps its own path, and is no video asset', () => {
    const one = [{ ...cuts[0], file: 'IMG_1.MOV', source: 1 }], o = { ...opts, song: 'IMG_1.MOV', songSource: 2 };
    const x = toEditFCPXML(one, o);
    expect(x.match(/<asset id="s1"[\s\S]*?src="([^"]+)"/)![1]).toBe('./clip-2/IMG_1.MOV');
    expect(x.match(/<asset id="a/g)).toHaveLength(1);
    expect(JSON.parse(toEditOTIO(one, o)).tracks.children[1].children[0].media_references.DEFAULT_MEDIA.target_url).toBe('clip-2/IMG_1.MOV');
  });

  it('a clip carried over from the BPM finder and picked again is one source; another of its name is not', () => {
    const file = (body: string, lastModified: number) => new File([body], 'concert.mp4', { type: 'video/mp4', lastModified });
    const picked = [file('other', 5), file('music', 7)];
    expect(clipNumber(picked, picked[1])).toBe(2);
    expect(clipNumber(picked, file('music', 7))).toBe(2); // the browser's storage hands back a copy
    expect(clipNumber(picked, file('music', 8))).toBe(0);
    expect(clipNumber(picked, file('longer', 7))).toBe(0);
    expect(clipNumber(picked, null)).toBe(0);
  });

  it('a song that shares its name with a clip is not that clip', () => {
    const x = toEditFCPXML([{ ...cuts[0], file: 'a.mp4', source: 1 }], { ...opts, song: 'a.mp4', songSource: 0 });
    expect(x.match(/<asset id="s1"[\s\S]*?src="([^"]+)"/)![1]).toBe('./clip-2/a.mp4');
  });

  it('the note about two files of one name stays XML with hyphens in the name', () => {
    const two = [{ ...cuts[0], file: 'a---b.mp4', source: 1 }, { ...cuts[1], file: 'a---b.mp4', source: 2 }];
    expect(toEditFCPXML(two, opts).match(/<!--([\s\S]*?)-->/)![1]).toMatch(/clip-2\/a-%2D-b\.mp4 $/);
  });

  it('FCPXML: a name with & # ? is still XML and one path', () => {
    const x = toEditFCPXML([{ ...cuts[0], file: 'Tom & Ann #1?.mp4' }], { ...opts, song: 'R&B.m4a' });
    expect(x).toContain('src="./Tom%20%26%20Ann%20%231%3F.mp4"');
    expect(x).toContain('src="./R%26B.m4a"');
    expect(x.replace(/&(amp|lt|gt|quot);/g, '')).not.toContain('&');
  });

  it('FCPXML: two clips of one name are two assets', () => {
    const x = toEditFCPXML([{ ...cuts[0], file: 'IMG_1.MOV', source: 1 }, { ...cuts[1], file: 'IMG_1.MOV', source: 2 }], opts);
    expect(x.match(/<asset id="a\d"/g)).toHaveLength(2);
    expect(x).toContain('<asset-clip ref="a2"');
    expect(x).toContain('src="./IMG_1.MOV"');
    expect(x).toContain('src="./clip-2/IMG_1.MOV"');
    expect(x).toMatch(/<!-- .*clip-2\/IMG_1\.MOV -->/);
  });

  it('FCPXML: one asset per file, shots at their offsets, the song connected below', () => {
    const x = toEditFCPXML(cuts, opts);
    expect(x.match(/<asset id="a\d"/g)).toHaveLength(2);
    expect(x).toContain('<asset-clip ref="a2" offset="35/25s" start="13/25s" duration="24/25s" name="clip3.mp4">');
    expect(x).toContain('<asset-clip ref="s1" lane="-1"');
    expect(x.indexOf('ref="a1" offset="0/25s"')).toBeLessThan(x.indexOf('ref="a2"'));
  });
});
