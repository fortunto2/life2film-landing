import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent: [string, Record<string, string>, ...unknown[]][] = [];
vi.mock('../track', () => ({ track: (...event: [string, Record<string, string>]) => { sent.push(event); } }));
vi.mock('../encode', () => ({
  loadMediabunny: async () => ({
    ALL_FORMATS: [], BlobSource: class {},
    Input: class {
      getPrimaryVideoTrack = async () => ({ codec: 'hevc', getCodecParameterString: async () => 'hvc1.2.4.L123' });
      computeDuration = async () => 7.4;
      dispose() { disposed++; }
    },
  }),
}));

/** What the player says to each address it is given, in order: a picture, or a MediaError code. */
let answers: ('ok' | 'silent' | 'nopicture' | number)[] = [];
let live = 0, most = 0, made = 0, disposed = 0;
const given = new Set<string>(), revoked = new Set<string>();

class FakeVideo {
  videoWidth = 0; videoHeight = 0; duration = NaN; networkState = 0; readyState = 0;
  error: { code: number } | null = null;
  handlers: Record<string, (() => void)[]> = {};
  addEventListener(name: string, f: () => void) { (this.handlers[name] ??= []).push(f); }
  fire(name: string) { for (const f of this.handlers[name] ?? []) f(); this.handlers[name] = []; }
  set src(url: string) {
    given.add(url.split('#')[0]);
    live++; most = Math.max(most, live);
    const answer = answers.shift() ?? 'ok';
    setTimeout(() => {
      if (answer === 'silent') return;
      if (typeof answer === 'number') { this.error = { code: answer }; this.networkState = 3; this.fire('error'); return; }
      this.duration = 10; this.readyState = 4;
      if (answer === 'ok') { this.videoWidth = 1080; this.videoHeight = 1920; }
      this.fire('loadeddata');
    }, 5);
  }
  set currentTime(_: number) { setTimeout(() => this.fire('seeked'), 1); }
  removeAttribute() { live--; }
  load() {}
}

class FakeNode {
  width = 0; height = 0; textContent = ''; className = ''; src = ''; isConnected = true; children: FakeNode[] = [];
  getContext() { return { drawImage() {} }; }
  toDataURL() { return 'data:picture'; }
  replaceChildren(...nodes: FakeNode[]) { this.children = nodes; }
}

const clip = (name = 'Anna at home.mov', type = 'video/quicktime') => new File(['x'], name, { type });
const still = async (file: File, place: 'list' | 'preview' = 'list') => {
  const { clipStill } = await import('./clip-still');
  return clipStill(file, place, (s) => s / 2, (w, h) => 240 / Math.min(w, h));
};

beforeEach(() => {
  vi.resetModules();
  sent.length = 0; answers = []; live = most = made = disposed = 0; given.clear(); revoked.clear();
  vi.stubGlobal('document', { createElement: (n: string) => (n === 'video' ? new FakeVideo() : new FakeNode()) });
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++made}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((u) => { revoked.add(u); });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('a still of a picked clip', () => {
  it('comes from the first address, scaled down, and says nothing to the counter', async () => {
    expect(await still(clip())).toMatchObject({ width: 240, height: 427 });
    expect(sent).toEqual([]);
    expect(live).toBe(0);
    expect(revoked).toEqual(given);
  });

  it('is asked for once more on a new address after a refusal, and reports the first code', async () => {
    answers = [4, 'ok'];
    expect(await still(clip())).toMatchObject({ width: 240 });
    expect(given.size).toBe(2);
    expect(revoked).toEqual(given);
    expect(sent).toHaveLength(1);
    expect(sent[0][1]).toMatchObject({ code: '4', again: 'ok' });
  });

  it('gives the length when the player refuses twice, and what is sent holds no file name', async () => {
    answers = [4, 3];
    expect(await still(clip(), 'preview')).toEqual({ canvas: null, seconds: 7.4, later: false });
    expect(sent).toEqual([['js_error', {
      placement: 'clip-preview', code: '4', again: '3', network: '3', ready: '0', open: '1',
      ext: 'mov', mime: 'video/quicktime', codec: 'hvc1.2.4.L123', size: '<10', copy: 'orig',
    }, undefined, { kind: 'resource', message: 'clip-preview got no picture: code 4, then 3' }]]);
    expect(disposed).toBe(1);
    expect(JSON.stringify(sent)).not.toMatch(/Anna|home/);
  });

  it('does not ask a silent player twice', async () => {
    vi.useFakeTimers();
    answers = ['silent'];
    const got = still(clip());
    await vi.advanceTimersByTimeAsync(9000);
    expect(await got).toMatchObject({ canvas: null });
    expect(given.size).toBe(1);
    expect(sent[0][1]).toMatchObject({ code: 'timeout', again: 'none' });
  });

  it('has nothing to report about a song', async () => {
    answers = ['nopicture', 'nopicture'];
    expect(await still(clip('song.mp3', 'audio/mpeg'))).toMatchObject({ canvas: null });
    expect(sent).toEqual([]);
  });

  it('opens two clips of a list at a time, whatever each of them answers, and reports five at most', async () => {
    answers = Array.from({ length: 24 }, (_, i) => (i % 4 < 2 ? 4 : 'ok'));
    await Promise.all(Array.from({ length: 20 }, () => still(clip())));
    expect(most).toBe(2);
    expect(live).toBe(0);
    expect(sent).toHaveLength(5);
  });

  it('keeps to two when clips join a line that is moving', async () => {
    const first = Array.from({ length: 4 }, () => still(clip()));
    await first[0];
    await Promise.all([...first, ...Array.from({ length: 6 }, () => still(clip()))]);
    expect(most).toBe(2);
  });
});

describe('the line of clips', () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it('opens nothing while a film is made, and goes on after it', async () => {
    const { holdStills } = await import('./clip-still');
    holdStills(true);
    const all = Promise.all(Array.from({ length: 5 }, () => still(clip())));
    await wait(30);
    expect(given.size).toBe(0);
    holdStills(false);
    await all;
    expect([given.size, most]).toEqual([5, 2]);
  });

  it('does not open a clip nobody waits for any more', async () => {
    const { clipStill } = await import('./clip-still');
    expect(await clipStill(clip(), 'first', (s) => s, () => 1, () => false)).toMatchObject({ canvas: null, later: true });
    expect(given.size).toBe(0);
    expect(sent).toEqual([]);
  });

  it('reports nothing from a tab in the background', async () => {
    Object.assign(document, { hidden: true });
    answers = [4, 4];
    await still(clip());
    expect(sent).toEqual([]);
  });
});

describe('a tile', () => {
  const tileOf = async (file: File) => (await import('./clip-still')).clipTile(file) as unknown as FakeNode;
  const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));

  it('is one element per file, opened once, with the picture inside it', async () => {
    const file = clip(), tile = await tileOf(file);
    await wait();
    expect(await tileOf(file)).toBe(tile);
    expect(tile.children.map((c) => c.src)).toEqual(['data:picture']);
    expect(given.size).toBe(1);
  });

  it('shows the length after two refusals, and is not asked again', async () => {
    answers = [4, 4];
    const file = clip(), tile = await tileOf(file);
    await wait();
    expect(tile.textContent).toBe('0:07');
    expect(await tileOf(file)).toBe(tile);
  });

  it('taken off the page before its turn opens nothing, and is opened when it comes back', async () => {
    const file = clip(), tile = await tileOf(file);
    tile.isConnected = false;
    await wait();
    expect(given.size).toBe(0);
    tile.isConnected = true;
    expect(await tileOf(file)).toBe(tile);
    await wait();
    expect(tile.children.map((c) => c.src)).toEqual(['data:picture']);
  });
});

it('a tile without a picture shows the length, or the kind of the file', async () => {
  const { tileText, sizeRange } = await import('./clip-still');
  expect(tileText('a.mov', 7.4)).toBe('0:07');
  expect(tileText('a.mov', 0.2)).toBe('0:01');
  expect(tileText('a.mov', 125)).toBe('2:05');
  expect(tileText('a.mov', NaN)).toBe('MOV');
  expect(tileText('clip', Infinity)).toBe('▶');
  expect([1, 10, 60, 300, 3000].map((mb) => sizeRange(mb * 1_048_576))).toEqual(['<10', '10-50', '50-200', '200-1000', '>1000']);
});
