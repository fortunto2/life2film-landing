import { describe, expect, it } from 'vitest';
import { isHeic, pool } from './index';

const file = (name: string) => new File([], name);
const tick = () => new Promise((r) => setTimeout(r));

describe('HEIC', () => {
  it('is known by its type or, when the browser gives none, by its name', () => {
    expect([{ type: 'image/heic', name: 'a' }, { type: 'image/heif-sequence', name: 'a' }, { type: '', name: 'IMG_1.HEIC' }].every(isHeic)).toBe(true);
    expect([{ type: 'image/jpeg', name: 'a.jpg' }, { type: 'video/mp4', name: 'heic.mp4' }].some(isHeic)).toBe(false);
  });
});

describe('the converters', () => {
  /** Each started job waits for its `finish`. */
  function setup(size: number) {
    const started: string[] = [];
    const finish = new Map<string, (ok: boolean) => void>();
    let made = 0;
    const p = pool(size, () => { made++; return (f) => new Promise((ok, no) => { started.push(f.name); finish.set(f.name, (good) => (good ? ok(new Blob([f.name])) : no(new Error(f.name)))); }); });
    return { p, started, finish, made: () => made };
  }
  it('run no more than `size` at once, in the order asked, and are reused', async () => {
    const { p, started, finish, made } = setup(2);
    const all = ['a', 'b', 'c', 'd'].map((n) => p.add(file(n)));
    expect(started).toEqual(['a', 'b']);
    finish.get('b')!(true); await tick();
    expect(started).toEqual(['a', 'b', 'c']);
    finish.get('a')!(true); await tick(); finish.get('c')!(true); finish.get('d')!(true);
    expect(await Promise.all(all.map(async (b) => (await b).text()))).toEqual(['a', 'b', 'c', 'd']);
    expect(made()).toBe(2);
  });
  it('take the photo a render waits for ahead of the thumbnails', async () => {
    const { p, started, finish } = setup(1);
    const files = ['a', 'b', 'c'].map(file);
    files.forEach((f) => void p.add(f));
    p.first(files[2]);
    finish.get('a')!(true); await tick();
    expect(started).toEqual(['a', 'c']);
  });
  it('one broken photo does not stop the rest', async () => {
    const { p, started, finish } = setup(1);
    const bad = p.add(file('bad')); const good = p.add(file('good'));
    finish.get('bad')!(false);
    await expect(bad).rejects.toThrow('bad'); await tick();
    expect(started).toEqual(['bad', 'good']);
    finish.get('good')!(true);
    expect((await good).size).toBe(4);
  });
});
