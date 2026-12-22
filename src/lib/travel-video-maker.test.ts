import { describe, expect, it } from 'vitest';
import { dayCaptions, exifDate, inOrder, movieDate, shotDate, spread, tripTitle, type Shot } from './travel-video-maker';

const shot = (name: string, at: Date | null): Shot => ({ file: new File([], name), at });
const june = (d: number, h = 12) => new Date(2026, 5, d, h);
const names = (s: Shot[]) => s.map((x) => x.file.name);

const box = (type: string, body: Uint8Array) => {
  const b = new Uint8Array(8 + body.length);
  new DataView(b.buffer).setUint32(0, b.length);
  b.set(new TextEncoder().encode(type), 4);
  b.set(body, 8);
  return b;
};
const mvhd = (d: Date) => {
  const body = new Uint8Array(24);
  new DataView(body.buffer).setUint32(4, d.getTime() / 1000 + 2_082_844_800);
  return box('mvhd', body);
};

describe('the date a file was shot', () => {
  it('EXIF: the earliest of the dates, since an edited photo carries a later one too', () => {
    expect(exifDate('Exif\0\0 2026:07:01 09:00:00\0 .. 2026:06:03 14:22:10\0')).toEqual(new Date(2026, 5, 3, 14, 22, 10));
    expect(exifDate('0000:00:00 00:00:00\0')).toBeNull();
    expect(exifDate('no date')).toBeNull();
  });
  it('MP4: from the header, wherever the moov box sits', async () => {
    const at = new Date(Date.UTC(2026, 5, 3, 10));
    const file = new File([box('ftyp', new Uint8Array(8)), box('mdat', new Uint8Array(5000)), box('moov', mvhd(at))], 'a.mp4', { type: 'video/mp4' });
    expect(await shotDate(file)).toEqual(at);
  });
  it('MOV from an iPhone: its local day, not the UTC one', () => {
    const text = new TextEncoder().encode('2026-06-03T00:30:00+0300');
    const moov = box('moov', new Uint8Array([...mvhd(new Date(Date.UTC(2026, 5, 2, 21, 30))), ...text]));
    expect(movieDate(moov.buffer)).toEqual(new Date(2026, 5, 3, 0, 30));
  });
  it('a zero header date (an exported clip) and a broken file have none', async () => {
    expect(movieDate(box('moov', box('mvhd', new Uint8Array(24))).buffer)).toBeNull();
    expect(await shotDate(new File(['junk junk junk'], 'x.mp4', { type: 'video/mp4' }))).toBeNull();
  });
});

describe('the order and the days', () => {
  it('oldest first, undated last in the order they came', () => {
    expect(names(inOrder([shot('u1', null), shot('c', june(3)), shot('a', june(1)), shot('u2', null), shot('b', june(1, 20))]))).toEqual(['a', 'b', 'c', 'u1', 'u2']);
  });
  it('a long trip is thinned evenly, first and last kept, nothing twice', () => {
    const picked = spread(Array.from({ length: 100 }, (_, i) => i), 30);
    expect([picked.length, picked[0], picked[29], new Set(picked).size]).toEqual([30, 0, 99, 30]);
    expect(Math.max(...picked.slice(1).map((n, i) => n - picked[i]))).toBeLessThanOrEqual(4);
    expect(spread([1, 2, 3], 30)).toEqual([1, 2, 3]);
  });
  it('a caption at each new day, counted from the first; an empty day is skipped in the count', () => {
    expect(dayCaptions([shot('a', june(1)), shot('b', june(1, 23)), shot('c', june(2, 0)), shot('d', june(4)), shot('u', null)], (n) => `Day ${n}`)).toEqual(['Day 1', '', 'Day 2', 'Day 4', '']);
  });
  it('one day, or no dates: no captions', () => {
    expect(dayCaptions([shot('a', june(1)), shot('b', june(1, 20))], String)).toEqual(['', '']);
    expect(dayCaptions([shot('a', null)], String)).toEqual(['']);
  });
  it('the title names the month of the first shot', () => {
    expect(tripTitle([shot('b', new Date(2026, 6, 2)), shot('a', june(28))], 'en', 'Our trip')).toBe('Our trip, June 2026');
    expect(tripTitle([shot('a', june(3))], 'ru', 'Наша поездка')).toBe('Наша поездка, июнь 2026');
    expect(tripTitle([shot('a', null)], 'en', 'Our trip')).toBe('Our trip');
  });
});
