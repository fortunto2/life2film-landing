import { describe, expect, it } from 'vitest';
import { busiestMonth, dateCaptions, dayCaptions, exifDate, inOrder, keepOrder, monthCaptions, movieDate, onePerDay, recapYear, shotDate, spread, spreadMonths, tripTitle, type Shot } from './dated-film';
import { shotsThatFit } from './holiday-video-maker';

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

describe('a photo dump is one month', () => {
  const july = (d: number) => new Date(2026, 6, d);
  it('keeps the month most files come from and the undated ones, in the order given; the rest waits', () => {
    const { at, kept, rest } = busiestMonth([shot('a', june(3)), shot('x', july(1)), shot('b', june(9)), shot('screen', null)]);
    expect([at!.getFullYear(), at!.getMonth()]).toEqual([2026, 5]);
    expect(names(kept)).toEqual(['a', 'b', 'screen']);
    expect(names(rest)).toEqual(['x']);
  });
  it('takes the later month on a tie, and tells the same month of two years apart', () => {
    expect(names(busiestMonth([shot('a', june(3)), shot('b', july(1))]).kept)).toEqual(['b']);
    expect(names(busiestMonth([shot('old', new Date(2025, 5, 1)), shot('a', june(3)), shot('b', june(4))]).kept)).toEqual(['a', 'b']);
  });
  it('without a single date everything stays and there is no month to name', () => {
    expect(busiestMonth([shot('a', null)])).toMatchObject({ at: null, rest: [] });
  });
});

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

describe('a year by months', () => {
  const inMonth = (m: number, n: number) => Array.from({ length: n }, (_, i) => shot(`${m}-${i}`, new Date(2026, m, 1 + (i % 28), i % 24)));
  const perMonth = (s: Shot[]) => s.reduce<Record<string, number>>((a, x) => { const k = x.at ? String(x.at.getMonth()) : 'none'; a[k] = (a[k] ?? 0) + 1; return a; }, {});
  it('the months share the film: a July of 200 does not push out a March of one', () => {
    const picked = spreadMonths(inOrder([...inMonth(0, 40), ...inMonth(2, 1), ...inMonth(6, 200), shot('u', null)]), 30);
    expect(perMonth(picked)).toEqual({ 0: 14, 2: 1, 6: 14, none: 1 });
    expect(new Set(picked).size).toBe(30);
    expect(inOrder(picked)).toEqual(picked);
  });
  it('more months than shots: one from each, the first and the last kept; few files: all of them', () => {
    expect(perMonth(spreadMonths([...inMonth(0, 5), ...inMonth(1, 5), ...inMonth(2, 5)], 2))).toEqual({ 0: 1, 2: 1 });
    expect(spreadMonths(inMonth(0, 3), 30)).toHaveLength(3);
    // a shot moved into another month with the arrows stays where it was put
    const [a, b, ...later] = inMonth(1, 6);
    expect(names(spreadMonths([a, ...inMonth(0, 1), b, ...later], 3))[1]).toBe(names(inMonth(0, 1))[0]);
  });
  it('a month is named on its first shot, in the page language, capitalised', () => {
    const s = [...inMonth(0, 2), ...inMonth(4, 2), shot('u', null)];
    expect(monthCaptions(s, 'en')).toEqual(['January', '', 'May', '', '']);
    expect(monthCaptions(s, 'ru')).toEqual(['Январь', '', 'Май', '', '']);
    expect(monthCaptions(inMonth(0, 2), 'en')).toEqual(['', '']);
    // two Januaries are two months
    expect(monthCaptions([shot('a', new Date(2025, 0, 3)), shot('b', new Date(2026, 0, 3))], 'en')).toEqual(['January', 'January']);
  });
  it('the year is the one most shots come from; without dates, the one that is ending', () => {
    expect(recapYear([shot('old', new Date(2019, 1, 1)), ...inMonth(3, 2)], new Date(2027, 0, 5))).toEqual({ label: '2026', last: 2026 });
    expect(recapYear([], new Date(2027, 0, 5)).label).toBe('2026');
    expect(recapYear([], new Date(2026, 11, 22)).label).toBe('2026');
  });
  it('names both years of a film from July to June, one stray December keeps the one year', () => {
    const at = (y: number, m: number) => shot(`${y}-${m}`, new Date(y, m, 5));
    const split = [6, 7, 8, 9, 10, 11].map((m) => at(2025, m)).concat([0, 1, 2, 3, 4, 5].map((m) => at(2026, m)));
    expect(recapYear(split, new Date(2026, 11, 27))).toEqual({ label: '2025–2026', last: 2026 });
    expect(recapYear([...split.slice(0, 6).flatMap((x) => [x, x, x, x]), ...split.slice(6)], new Date(2026, 11, 27)).label).toBe('2025–2026');
    expect(recapYear([at(2025, 0), ...Array(120).fill(at(2026, 0))], new Date(2026, 11, 27)).label).toBe('2026');
    const three = [2024, 2025].flatMap((y) => [0, 1, 2, 3, 4, 5].map((m) => at(y, m)));
    expect(recapYear([...three, at(2025, 5), at(2026, 0), at(2026, 1)], new Date(2026, 11, 27)).label).toBe('2025');
    // four months of one shot, then a December of eight: neither year may be left out
    expect(recapYear([...[8, 9, 10, 11].map((m) => at(2025, m)), ...Array(8).fill(at(2026, 11))], new Date(2026, 11, 27))).toEqual({ label: '2025–2026', last: 2026 });
    expect(recapYear([at(2025, 11), ...split.slice(6)], new Date(2026, 11, 27)).label).toBe('2026');
  });
  it('days count from the start of the trip, also when the film skips the first one', () => {
    const trip = [2, 1, 3, 4].map((d) => shot(`j${d}`, june(d)));
    expect(dayCaptions(spread(trip, 3), (n) => `Day ${n}`, trip)).toEqual(['Day 2', 'Day 3', 'Day 4']);
  });
  it('a song with room for one shot or ten: a real shot, and the last month is there', () => {
    const year = Array.from({ length: 13 }, (_, m) => shot(`m${m}`, new Date(2025, 11 + m, 5)));
    expect(names(spreadMonths(year, 1))).toEqual(['m0']);
    expect(names(spread(year, 1))).toEqual(['m0']);
    const ten = names(spreadMonths(year, shotsThatFit(15)));
    expect([ten.length, ten[0], ten[9]]).toEqual([10, 'm0', 'm12']);
  });
  it('opens on the very first shot, whatever the length', () => {
    const all = [shot('first', new Date(2026, 0, 1)), ...inMonth(0, 4), ...inMonth(1, 5)];
    expect(names(spreadMonths(all, 2))[0]).toBe('first');
  });
  it('keeps the first and the last month when there are more months than places', () => {
    const at = (y: number, m: number) => shot(`${y}-${m}`, new Date(y, m, 5));
    const long = Array.from({ length: 14 }, (_, i) => at(2025 + Math.floor((i + 5) / 12), (i + 5) % 12));
    const kept = names(spreadMonths([...long, shot('undated', null)], 12));
    expect(kept).toHaveLength(12);
    expect([kept[0], kept[11]]).toEqual(['2025-5', '2026-6']);
    expect(names(spreadMonths([shot('cover', null), ...long], 12))[0]).toBe('cover');
  });
});

describe('one second a day', () => {
  const clip = (n: string, d: Date | null) => shot(`${n}.mp4`, d), photo = (n: string, d: Date | null) => shot(`${n}.jpg`, d);
  it('keeps one shot of a day, a clip before a photo, and every undated file', () => {
    const all = [photo('a', june(3, 9)), clip('b', june(3, 12)), clip('c', june(3, 18)), photo('d', june(4)), photo('e', june(4, 20)), clip('f', null), clip('g', null)];
    const { kept, rest } = onePerDay(all);
    expect(names(kept)).toEqual(['b.mp4', 'd.jpg', 'f.mp4', 'g.mp4']);
    expect(names(rest)).toEqual(['a.jpg', 'c.mp4', 'e.jpg']);
  });
  it('dates each day once, in the page language, even when there is only one', () => {
    expect(dateCaptions([clip('a', june(3)), clip('b', june(3, 20)), clip('c', june(5)), clip('d', null)], 'en')).toEqual(['Jun 3', '', 'Jun 5', '']);
    expect(dateCaptions([clip('a', june(3))], 'pt')[0]).toMatch(/^3 de jun/);
  });
});

describe('keepOrder', () => {
  it('an untouched list becomes the sorted one', () => {
    expect(keepOrder(['b', 'd'], ['a', 'b', 'c', 'd', 'e'])).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(keepOrder([], ['a', 'b'])).toEqual(['a', 'b']);
  });
  it('a list ordered by hand keeps that order, and a new shot goes after the one it follows in time', () => {
    expect(keepOrder(['d', 'a', 'b'], ['a', 'b', 'c', 'd'])).toEqual(['d', 'a', 'b', 'c']);
    expect(keepOrder(['d', 'b'], ['a', 'b', 'd'])).toEqual(['a', 'd', 'b']);
  });
  it('drops what is no longer wanted', () => {
    expect(keepOrder(['c', 'x', 'a'], ['a', 'c'])).toEqual(['c', 'a']);
  });
});
