import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRESH_DECODERS, REAL_WORK, survivingPictures, type Rescue } from './frames-at';

const stop = (message = 'Decoder failure') => Object.assign(new Error(message), { name: 'EncodingError' });

/** A source of the pictures `from..count`, throwing `error` once it reaches picture `at`. */
async function* reading(from: number, count: number, at = Infinity, error: Error = stop()) {
  for (let i = from; i < count; i++) {
    if (i >= at) throw error;
    yield i;
  }
}

async function run(decode: (from: number, attempt: number) => AsyncIterable<number>, player: (from: number) => AsyncIterable<number>) {
  const got: number[] = [], rescues: [Rescue, number][] = [], asked: number[] = [];
  let attempt = 0;
  for await (const p of survivingPictures(10, (from) => { asked.push(from); return decode(from, attempt++); }, player, (how, at) => rescues.push([how, at]))) got.push(p);
  return { got, rescues, asked };
}
const all = Array.from({ length: 10 }, (_, i) => i);
const unused = () => { throw new Error('the player was not needed'); };

describe('survivingPictures', () => {
  it('leaves a healthy decoder alone', async () => {
    const r = await run((from) => reading(from, 10), unused);
    expect(r).toEqual({ got: all, rescues: [], asked: [0] });
  });

  it('takes a fresh decoder from the picture the first one stopped at, none lost and none twice', async () => {
    const r = await run((from, n) => reading(from, 10, n === 0 ? 4 : Infinity), unused);
    expect(r).toEqual({ got: all, rescues: [['fresh', 4]], asked: [0, 4] });
  });

  it('hands a file that stops at the same picture twice to the player', async () => {
    const r = await run((from) => reading(from, 10, 4), (from) => reading(from, 10));
    expect(r).toEqual({ got: all, rescues: [['player', 4]], asked: [0, 4] });
  });

  it('tells of the rescue at its first picture, so a renderer that stops counting still reports it', async () => {
    const rescues: Rescue[] = [];
    const it = survivingPictures(10, (from) => reading(from, 10, 4), (from) => reading(from, 10), (how) => rescues.push(how));
    for (let k = 0; k < 10; k++) await it.next();
    expect(rescues).toEqual(['player']);
  });

  it('does not chain fresh decoders forever', async () => {
    const r = await run((from) => reading(from, 10, from + 1), (from) => reading(from, 10));
    expect(r.asked).toHaveLength(FRESH_DECODERS + 1);
    expect(r.got).toEqual(all);
    expect(r.rescues).toEqual([['fresh', 1], ['player', FRESH_DECODERS + 1]]);
  });

  it("gives the person the decoder's error when the player fails as well", async () => {
    await expect(run((from) => reading(from, 10, 4), (from) => reading(from, 10, 6, new Error('The player could not open that file.')))).rejects.toThrow('Decoder failure');
  });

  it('passes every other error through at once', async () => {
    const lost = Object.assign(new Error('The requested file could not be read'), { name: 'NotReadableError' });
    await expect(run((from) => reading(from, 10, 4, lost), unused)).rejects.toBe(lost);
  });

  it('goes on past any number of stops when each decoder did real work, as a long film on a phone needs', async () => {
    const count = REAL_WORK * 5, got: number[] = [];
    for await (const p of survivingPictures(count, (from) => reading(from, count, from + REAL_WORK))) got.push(p);
    expect(got).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  describe('a page in the background', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('waits for the page to come back instead of giving up, then goes on from the same picture', async () => {
      const page = Object.assign(new EventTarget(), { hidden: true });
      vi.stubGlobal('document', page);
      let asked = 0;
      const film = run((from) => { asked++; return reading(from, 10, page.hidden ? 4 : Infinity); }, unused);
      await new Promise((r) => setTimeout(r, 20));
      expect(asked).toBe(2); // tried once in the background, where a computer often succeeds; no loop while hidden
      page.hidden = false;
      page.dispatchEvent(new Event('visibilitychange'));
      const r = await film;
      expect(r.got).toEqual(all);
      expect(r.asked).toEqual([0, 4, 4]);
    });

    it('still hands a broken file to the player once the page is back', async () => {
      const page = Object.assign(new EventTarget(), { hidden: true });
      vi.stubGlobal('document', page);
      const film = run((from) => reading(from, 10, 4), (from) => reading(from, 10));
      await new Promise((r) => setTimeout(r, 20));
      page.hidden = false;
      page.dispatchEvent(new Event('visibilitychange'));
      expect((await film).got).toEqual(all);
    });
  });

  it('knows a frame with no picture in it as a decoder that stopped', async () => {
    const empty = Object.assign(new Error('Buffer has no frame'), { name: 'InvalidStateError' });
    const r = await run((from, n) => reading(from, 10, n === 0 ? 2 : Infinity, empty), unused);
    expect(r.got).toEqual(all);
  });
});
