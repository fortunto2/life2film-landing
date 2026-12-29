import { describe, expect, it } from 'vitest';
import type { Shot } from '../dated-film';
import { planWall, sheet } from './wall';
import { digits, planTurn } from './turn';
import { dayAt, project, projection } from './flight';
import { printSize } from './stills';
import { makePreview } from './preview';

const shots = (n: number, month?: number): Shot[] => Array.from({ length: n }, (_, i) => ({
  file: new File([], i + '.jpg'), at: month === -1 ? null : new Date(2029, month ?? i % 12, 1 + Math.floor(i / 12)),
}));
const music = (bpm: number) => ({ seconds: 30, beats: Array.from({ length: 70 }, (_, i) => i * 60 / bpm) });

describe.each([84, 104, 118, 127])('%i BPM', bpm => {
  const song = music(bpm);
  it.each([1, 3, 12, 36, 100])('cuts and lands on beats for %i pictures', n => {
    const input = shots(n);
    const wall = planWall(input, song), turn = planTurn(input, song, 2029);
    for (const { end } of [turn, wall]) {
      expect(end).toBeGreaterThanOrEqual(14);
      expect(end).toBeLessThanOrEqual(18);
    }
    expect(wall.film.length).toBe(Math.min(n, 36));
    expect(wall.landings).toHaveLength(wall.film.length);
    expect(wall.landings[0]).toBe(0);
    expect(wall.landings.at(-1)).toBeLessThan(wall.title);
    expect(wall.title / wall.end).toBeCloseTo(0.74, 1);
    // the finished sheet is never still for more than a beat or two
    expect(wall.lifts.length).toBeGreaterThanOrEqual(3);
    for (const t of wall.lifts) expect(song.beats).toContain(t);
    expect(wall.end - wall.title).toBeGreaterThanOrEqual(3);
    if (n >= 36) {
      const counts = song.beats.map(t => wall.landings.filter(x => x === t).length);
      expect(counts.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 1]);
      expect(counts).toContain(2);
      if (bpm < 120) expect(counts).toContain(4); // a fast track has beats enough for pairs
    }
    for (const t of [...wall.landings, wall.title, wall.end, turn.introEnd, turn.roll, turn.greeting]) {
      expect(song.beats).toContain(t);
    }
    // a slow track has fewer half beats to pass on
    expect(turn.film.length).toBeGreaterThanOrEqual(Math.min(n, bpm < 100 ? 29 : 31));
    expect(turn.film[0]).toBe(input.at(-1));
    expect(turn.passes.map(p => turn.film[p.index])).toEqual(n === 1 ? input : turn.film.slice(1));
    expect(turn.last).toBeCloseTo(turn.roll - 60 / bpm);
    let previous = 0;
    for (const p of turn.passes) {
      expect(p.pass).toBeGreaterThan(previous);
      expect(p.pass * bpm / 30).toBeCloseTo(Math.round(p.pass * bpm / 30));
      previous = p.pass;
    }
    expect(previous).toBe(turn.last);
    expect(turn.greeting - turn.roll).toBeCloseTo(60 / bpm);
    expect(turn.end - turn.greeting).toBeGreaterThanOrEqual(2 - 1e-7);
  });
});

it('shares dated slots and puts undated files last', () => {
  const input = [...shots(100), ...shots(3, -1)];
  const film = planWall(input, music(104)).film;
  for (let m = 0; m < 12; m++) expect(film.filter(s => s.at?.getMonth() === m)).toHaveLength(3);
  const loose = shots(3, -1), short = [...shots(3), ...loose];
  expect(planWall(short, music(104)).film.slice(-3)).toEqual(loose);
  expect(planTurn(short, music(104), 2029).film.slice(-2)).toEqual(loose.slice(0, 2));
});

it('flies over the last picture of the page, whatever its year', () => {
  const input = shots(12);
  input[11].at = new Date(2030, 0, 1);
  input[10].at = new Date(2029, 0, 1);
  input[9].at = null;
  const plan = planTurn(input, music(118), 2029);
  expect(plan.film[0]).toBe(input[11]);
  expect(plan.film.slice(1)).not.toContain(input[11]);
  const loose = shots(100, -1);
  expect(planTurn(loose, music(118), 2029).film[0]).toBe(loose.at(-1));
});

it('rolls only the changed digits', () => {
  expect(digits(2029).filter(p => p.rolls).map(p => p.from + p.to)).toEqual(['23', '90']);
  expect(digits(2026).filter(p => p.rolls).map(p => p.to)).toEqual(['7']);
});

it('keeps the tilted sheet inside every frame even after the push', () => {
  for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080]]) for (let n = 1; n <= 36; n++) {
    const { cells, width, aspect } = sheet(n, w, h);
    expect(cells).toHaveLength(n);
    // the finished sheet reads as a page: left to right, then down
    for (let i = 1; i < n; i++) expect(cells[i].y > cells[i - 1].y || cells[i].x > cells[i - 1].x).toBe(true);
    for (const { x, y, tilt } of cells) {
      const a = Math.abs(Math.sin(tilt));
      expect((Math.abs(x) + (1 + a * aspect) / 2) * width * 1.018).toBeLessThan(w / 2);
      expect((Math.abs(y) + (aspect + a) / 2) * width * 1.018).toBeLessThan(h * 0.395);
    }
    if (w < h && n >= 12) {
      expect(aspect).toBe(1.25);
      expect((2 * Math.max(...cells.map(c => c.x)) + 1) * width).toBeGreaterThanOrEqual(w * 0.8);
      expect((2 * Math.max(...cells.map(c => c.y)) + aspect) * width).toBeGreaterThanOrEqual(h * 0.6);
    }
  }
});

it('bounds the decoded wall including extreme aspect ratios', () => {
  let bytes = 0;
  for (let i = 0; i < 36; i++) {
    const { width, height } = printSize(i, 1, 100);
    bytes += width * height * 4;
  }
  expect(bytes).toBeLessThan(60e6);
});

it.each(['day', 'wall', 'turn', 'months'] as const)('plans a looping %s preview with missing sources', look => {
  const preview = makePreview(shots(12), () => ({ source: null, width: 3, height: 4 }),
    { look, names: true, lang: 'en', year: { label: '2029', last: 2029 }, line: '', end: '', shape: '9:16' });
  const fills: unknown[][] = [];
  const ctx = {
    canvas: { width: 540, height: 960 },
    fillRect: (...rect: number[]) => fills.push(rect),
    createRadialGradient: () => ({ addColorStop() {} }),
    beginPath() {}, rect() {}, clip() {}, fillText() {}, save() {}, restore() {}, translate() {}, rotate() {},
  } as unknown as CanvasRenderingContext2D;
  preview.draw(ctx, 0);
  const first = fills.splice(0);
  expect(first[0]).toEqual([0, 0, 540, 960]);
  preview.draw(ctx, preview.seconds);
  expect(fills).toEqual(first);
});

it('fits the worst-case flight cache and retains the full backdrop', () => {
  let bytes = 0;
  for (let i = 0; i <= 30; i++) {
    const { width, height } = printSize(i, 1, 1, 'turn');
    bytes += width * height * 4;
  }
  expect(bytes).toBeLessThan(70e6);
  expect(printSize(0, 9, 16, 'turn')).toEqual({ width: 1080, height: 1920 });
  expect(printSize(1, 16, 9, 'turn').height).toBeLessThan(printSize(1, 9, 16, 'turn').height);
});

describe.each([84, 104, 118, 127])('flight at %i BPM', bpm => {
  it.each([1, 3, 12, 36, 100])('projects %i pictures in all frames at 10 fps', n => {
    const box = projection();
    for (const month of [undefined, 0, -1]) {
      const plan = planTurn(shots(n, month), music(bpm), 2029);
      expect(plan.dated).toBe(month !== -1);
      expect(plan.end).toBeGreaterThanOrEqual(14);
      expect(plan.end).toBeLessThanOrEqual(18);
      expect(music(bpm).beats).toContain(plan.roll);
      let previous = 0;
      for (let frame = 0; frame <= plan.end * 10; frame++) {
        const t = frame / 10;
        const day = dayAt(plan, t);
        if (day < previous || day > 365 || !Number.isInteger(day)) throw Error('counter at ' + t);
        previous = day;
        for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080]]) {
          const visible = new Set<File>();
          for (const p of plan.passes) {
            if (!project(box, p, plan.passes.length, t, w, h, p.index % 2 ? 3 : 16, 4)) continue;
            const file = plan.film[p.index].file;
            if (visible.has(file)) throw Error('duplicate at ' + t);
            visible.add(file);
            const a = Math.abs(Math.sin(p.tilt));
            const dx = Math.abs(box.x - w / 2) - (box.width + a * box.height) / 2;
            const dy = Math.abs(box.y - h / 2) - (box.height + a * box.width) / 2;
            // far prints pass behind the digits, near ones never cover them
            if (box.scale > 0.6 && dx < 0.25 * 1080 && dy < 0.1 * 1080) throw Error('centre at ' + t);
            if (box.width > 1.1 * Math.min(w, h) || dx >= w / 2 || dy >= h / 2) throw Error('bounds at ' + t);
          }
          if (t >= plan.last && visible.size) throw Error('late print at ' + t);
          if (n >= 36 && t >= 4 && t <= 10 && (visible.size < 8 || visible.size > 18)) {
            throw Error(visible.size + ' prints at ' + t);
          }
        }
      }
      expect(previous).toBe(365);
    }
  });
});

it('holds the maximum day across reordering and finishes a leap year on the roll', () => {
  const input = shots(3);
  input[0].at = new Date(2028, 1, 29);
  input[1].at = new Date(2028, 0, 1);
  input[2].at = new Date(2028, 11, 31);
  const plan = planTurn(input, music(104), 2028);
  expect(dayAt(plan, plan.passes[0].pass)).toBe(60);
  expect(dayAt(plan, plan.last)).toBe(60);
  expect(dayAt(plan, (plan.last + plan.roll) / 2)).toBe(213);
  expect(dayAt(plan, plan.roll)).toBe(366);
});

it('counts only the days of the film’s year, and flies over the last picture of the list', () => {
  const input = [new Date(2025, 11, 31), new Date(2026, 2, 1), new Date(2026, 5, 1), new Date(2026, 8, 1), null].map((at, i) => ({ file: new File([], i + '.jpg'), at }));
  const plan = planTurn(input, music(110), 2026);
  expect(plan.film[0]).toBe(input[4]);
  expect(plan.passes.map(p => p.day)).toEqual([1, 60, 152, 244]);
});

it('fits a short song without repeating a file or passing after the roll', () => {
  const input = shots(36);
  const plan = planTurn([...input, ...input], { ...music(84), seconds: 8 }, 2029);
  expect(plan.end).toBeLessThanOrEqual(8);
  expect(new Set(plan.film.map(s => s.file)).size).toBe(plan.film.length);
  expect(plan.passes.at(-1)!.pass).toBe(plan.last);
  expect(plan.last).toBeLessThan(plan.roll);
});

it('reads arriving picture sizes on a seek and hides the counter with names off', () => {
  const input = shots(3);
  const pictures = input.map(() => ({ source: null as CanvasImageSource | null, width: 3, height: 4 }));
  const images: number[][] = [], text: string[] = [];
  const ctx = {
    canvas: { width: 360, height: 640 },
    drawImage: (_: unknown, ...args: number[]) => images.push(args),
    fillText: (s: string) => text.push(s),
    beginPath() {}, rect() {}, clip() {}, fillRect() {}, save() {}, restore() {}, translate() {}, rotate() {},
  } as unknown as CanvasRenderingContext2D;
  const preview = makePreview(input, file => pictures[input.findIndex(s => s.file === file)],
    { look: 'turn', names: false, lang: 'en', year: { label: '2029', last: 2029 }, line: '', end: '', shape: '9:16' });
  preview.draw(ctx, 8);
  expect(images).toHaveLength(0);
  expect(text).not.toContain('/');
  Object.assign(pictures[0], { source: {}, width: 16, height: 9 });
  preview.draw(ctx, 2);
  expect(images[0][6]).toBeGreaterThan(images[0][7]);
  Object.assign(pictures[0], { width: 9, height: 16 });
  preview.draw(ctx, 2);
  expect(images[1][6]).toBeLessThan(images[1][7]);
});
