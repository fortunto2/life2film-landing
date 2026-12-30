/**
 * The client scripts of the logo, text, split screen, collage, slideshow and holiday film tools and of the
 * recorders, run as they are written in the `.astro` files against a small fake page and a fake OPFS.
 */
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as datedFilm from '../dated-film';
import * as holidayVideoMaker from '../holiday-video-maker';
import * as splitScreen from '../split-screen';
import * as soundEnd from '../sound/sound-end';
import * as strings from '../strings';
import * as toolDom from '../tool-dom';
import { STATUS } from '../tools-i18n';

const source = (component: string) => readFileSync(`src/components/tools/${component}.astro`, 'utf8');

/** The component's words, by language. */
function wordsOf(component: string): Record<string, Record<string, string>> {
  const body = source(component).match(/^const WORDS[^=]*= (\{[\s\S]*?^\})/m)![1];
  return new Function(`return ${body}`)();
}

class FakeElement {
  hidden = false; disabled = false; checked = false;
  textContent = ''; className = ''; value = ''; src = ''; accept = ''; width = 0; height = 0;
  srcObject: unknown = null;
  files: File[] = [];
  children: FakeElement[] = [];
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classList = { add() {}, remove() {}, toggle() {} };
  private handlers: Record<string, Array<(e: unknown) => unknown>> = {};
  addEventListener(type: string, fn: (e: unknown) => unknown) { (this.handlers[type] ??= []).push(fn); }
  setAttribute() {}
  append(...nodes: FakeElement[]) { this.children.push(...nodes); }
  replaceChildren(...nodes: FakeElement[]) { this.children = nodes; }
  getContext() { return { fillRect() {}, clearRect() {}, drawImage() {} }; }
  play() { return Promise.resolve(); }
  fire(type: string, event: Record<string, unknown> = {}) {
    for (const fn of this.handlers[type] ?? []) fn({ target: this, preventDefault() {}, ...event });
  }
}

/** Compile `component`'s script and start it; `modules` stands in for its imports, by the last part of the path. */
function mount(component: string, modules: Record<string, object>, before: (el: (id: string) => FakeElement) => void = () => {}) {
  const nodes: Record<string, FakeElement> = {};
  const el = (id: string) => (nodes[id] ??= new FakeElement());
  el('i18n').dataset.strings = JSON.stringify(STATUS.en);
  el('words').dataset.words = JSON.stringify(wordsOf(component).en);
  before(el);
  vi.stubGlobal('document', { getElementById: el, createElement: () => new FakeElement() });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:', revokeObjectURL() {} });
  vi.stubGlobal('HTMLImageElement', class {});

  // OPFS as superduper-tools' shell uses it: a pick deletes this page's other folders, except those it is told to keep.
  let picks = 0;
  const folders = new Set<string>();
  const folderOf = new Map<File, string>();
  let copying: Promise<void> = Promise.resolve();
  const shell = {
    newPick: () => `page-${++picks}`,
    keepReadable: async (files: File[], pick: string, keep: string[] = []) => {
      for (const name of [...folders]) if (name !== pick && !keep.includes(name)) folders.delete(name);
      folders.add(pick);
      await new Promise((r) => setTimeout(r, 0));
      await copying;
      return files.map((file) => {
        const copy = new File([file], file.name, { type: file.type });
        folderOf.set(copy, pick);
        return copy;
      });
    },
  };
  const saved: string[] = [];
  const track = { track: vi.fn(), toolFailed: vi.fn(), fileChosen: vi.fn() };
  const encode = {
    saveBlob: (_: Blob, name: string) => { saved.push(name); },
    preciseClock: (s: number) => `${s}s`,
    formatBytes: (n: number) => `${n} B`,
  };
  const all: Record<string, object> = {
    strings, 'tool-dom': toolDom, track, shell, 'failure-text': { explainFailure: () => null }, ...modules, encode: { ...encode, ...modules.encode },
  };
  const script = source(component).match(/<script>([\s\S]*)<\/script>/)![1];
  const js = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', js)((path: string) => {
    const name = path.split('/').pop()!;
    if (!(name in all)) throw new Error(`no fake for ${path}`);
    return all[name];
  }, {});
  return {
    el, saved, ...track,
    status: () => (el('status').hidden ? '' : el('statusText').textContent),
    drop: (...files: File[]) => el('drop').fire('drop', { dataTransfer: { files } }),
    /** Picks made from now on are not copied before `until`. */
    copyAfter: (until: Promise<void>) => { copying = until; },
    /** Whether the page can still read the file minutes later: a copy whose folder is there, never the original. */
    readable: (file: File) => folders.has(folderOf.get(file) ?? ''),
  };
}

const video = (name: string) => new File(['film'], name, { type: 'video/mp4' });
const image = (name: string) => new File(['picture'], name, { type: 'image/png' });
const sound = (name: string) => new File(['song'], name, { type: 'audio/mpeg' });
/** A promise settled by hand. */
function later<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((a) => { resolve = a; });
  return { promise, resolve };
}
/** Let the script run on until it waits for the test. */
const settle = async () => { for (let i = 0; i < 15; i++) await new Promise((r) => setTimeout(r, 0)); };
const names = (files: File[]) => files.map((f) => f.name);

afterEach(() => vi.unstubAllGlobals());

const film = { blob: new Blob(['out']), duration: 1, shots: 1, used: 1, bpm: 120, cue: 0 };

/** What the year page's looks bring into the script; the other pages never call them. */
const recapLooks = { 'recap-looks': {}, words: {}, live: {} };
/** The player refuses every clip: the film is made all the same. */
const noStills = { 'clip-still': { clipStill: async () => ({ canvas: null, seconds: 7 }), clipTile: () => new FakeElement(), holdStills() {} } };

/** Each tool with the files its renderer is given, whatever the order of its arguments. */
type Before = (el: (id: string) => FakeElement) => void;
const TOOLS = {
  AddLogo: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('AddLogo', { watermark: { addWatermark: (v: File, l: File) => render([v, l]).then(() => film.blob) } }, before),
  AddTextToVideo: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('AddTextToVideo', { encode: { probe: async () => ({ duration: 1 }) }, subtitles: { burnSubtitles: (v: File) => render([v]).then(() => film) } }, (el) => { el('caption').value = 'Hello'; before?.(el); }),
  SplitScreen: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('SplitScreen', { 'split-screen': { splitScreen: (a: File, b: File) => render([a, b]).then(() => ({ ...film, soundEnds: [] })) }, 'sound-end': soundEnd }, before),
  VideoCollage: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('VideoCollage', { 'split-screen': { collage: (files: File[]) => render(files).then(() => ({ ...film, soundEnds: [] })) }, 'sound-end': soundEnd }, before),
  PhotosToVideo: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('PhotosToVideo', { 'split-screen': splitScreen, slideshow: { makeSlideshow: (files: File[], o: { music?: File }) => render(o.music ? [...files, o.music] : files).then(() => film) } }, (el) => { el('shape').value = '9:16'; before?.(el); }),
  HolidayVideoMaker: (render: (files: File[]) => Promise<unknown>, before?: Before) =>
    mount('HolidayVideoMaker', {
      'holiday-video-maker': { ...holidayVideoMaker, drawLine() {}, makeHolidayVideo: (files: File[], song: File) => render([...files, song]).then(() => film) },
      'dated-film': datedFilm,
      photo: { openPhoto: async () => ({ width: 3, height: 4 }), showable: async (f: File) => f },
      ...recapLooks, ...noStills,
      'site-tracks': { TRACKS: [], fetchTrack: async () => sound('ours.mp3') },
    }, (el) => { el('hv').dataset.lang = 'en'; el('hv').dataset.kind = 'christmas'; el('shape').value = '9:16'; before?.(el); }),
};

/** What each tool is given, in two picks, and what is picked while it works. */
const PICKS: Record<keyof typeof TOOLS, { first: File[]; second: File[]; during: File[] }> = {
  AddLogo: { first: [video('a.mp4')], second: [image('logo.png')], during: [video('b.mp4'), image('other.png')] },
  AddTextToVideo: { first: [video('wrong.mp4')], second: [video('a.mp4')], during: [video('b.mp4')] },
  SplitScreen: { first: [video('a.mp4')], second: [video('b.mp4')], during: [video('c.mp4'), video('d.mp4')] },
  VideoCollage: { first: [video('a.mp4'), video('b.mp4')], second: [video('c.mp4')], during: [video('d.mp4'), video('e.mp4'), video('f.mp4'), video('g.mp4')] },
  PhotosToVideo: { first: [image('a.png')], second: [image('b.png'), image('c.png'), sound('song.mp3')], during: [sound('other.mp3')] },
  HolidayVideoMaker: { first: [image('a.png')], second: [image('b.png'), image('c.png'), sound('song.mp3')], during: [sound('other.mp3')] },
};
const GIVEN: Record<keyof typeof TOOLS, string[]> = {
  AddLogo: ['a.mp4', 'logo.png'],
  AddTextToVideo: ['a.mp4'],
  SplitScreen: ['a.mp4', 'b.mp4'],
  VideoCollage: ['a.mp4', 'b.mp4', 'c.mp4'],
  PhotosToVideo: ['a.png', 'b.png', 'c.png', 'song.mp3'],
  HolidayVideoMaker: ['a.png', 'b.png', 'c.png', 'song.mp3'],
};

describe.each(Object.keys(TOOLS) as Array<keyof typeof TOOLS>)('%s and a file the phone withdraws after the pick', (name) => {
  it('renders copies of the picked files, though Run was pressed before the last one was copied', async () => {
    const render = vi.fn(async (_files: File[]) => {});
    const tool = TOOLS[name](render);
    tool.drop(...PICKS[name].first);
    await settle();
    tool.drop(...PICKS[name].second);
    tool.el('run').fire('click');
    await settle();
    expect(tool.toolFailed).not.toHaveBeenCalled();
    const [files] = render.mock.calls[0];
    expect(names(files)).toEqual(GIVEN[name]);
    expect(files.map(tool.readable)).toEqual(files.map(() => true));
    expect(tool.saved).toHaveLength(1);
  });

  it('a pick made during the render takes nothing away from it, and the next render reads copies too', async () => {
    const work = later<void>();
    const render = vi.fn(async (_files: File[]) => {}).mockImplementationOnce(() => work.promise);
    const tool = TOOLS[name](render);
    tool.drop(...PICKS[name].first);
    tool.drop(...PICKS[name].second);
    tool.el('run').fire('click');
    await settle();
    const list = tool.el('clips').children.length ? tool.el('clips') : tool.el('items');
    for (const node of list.children[0]?.children ?? []) {
      // take the first item off the list: «×» is a child of the row, or of its row of buttons
      [node, ...node.children].find((b) => b.textContent === '×')?.fire('click');
    }
    tool.drop(...PICKS[name].during);
    await settle();
    const [files] = render.mock.calls[0];
    expect(files.map(tool.readable)).toEqual(files.map(() => true));
    work.resolve();
    await settle();
    tool.el('run').fire('click');
    await settle();
    const [next] = render.mock.calls[1];
    expect(names(next)).not.toEqual(names(files));
    expect(next.map(tool.readable)).toEqual(next.map(() => true));
  });
});

describe.each(Object.keys(TOOLS) as Array<keyof typeof TOOLS>)('%s on a slow page', (name) => {
  it('takes the files picked before its script loaded, and clears the input so they can be picked again', async () => {
    const render = vi.fn(async (_files: File[]) => {});
    const [main, other] = name === 'AddLogo' ? [[video('a.mp4')], [image('logo.png')]] : [[...PICKS[name].first, ...PICKS[name].second], []];
    const tool = TOOLS[name](render, (el) => {
      Object.assign(el('file'), { files: main, value: 'C:\\fakepath\\a.mp4' });
      el('logo').files = other;
    });
    await settle();
    tool.el('run').fire('click');
    await settle();
    expect(names(render.mock.calls[0][0])).toEqual(GIVEN[name]);
    expect(tool.el('file').value).toBe('');
  });
});

describe('Holiday Video Maker and a pick whose copy outlives the render', () => {
  it.each([
    ['the film it saved', async () => {}, 'Saved'],
    ['why it failed', async () => { throw new Error('no encoder'); }, 'no encoder'],
  ])('leaves %s on the screen', async (_, outcome, message) => {
    const [work, copy] = [later<void>(), later<void>()];
    const tool = TOOLS.HolidayVideoMaker(() => work.promise.then(outcome));
    tool.drop(image('a.png'), sound('song.mp3'));
    tool.el('run').fire('click');
    await settle();
    tool.copyAfter(copy.promise);
    tool.drop(image('b.png'));
    await settle();
    work.resolve();
    await settle();
    expect(tool.status()).toContain(message);
    copy.resolve();
    await settle();
    expect(tool.el('items').children).toHaveLength(2);
    expect(tool.status()).toContain(message);
  });

  it('a song still being copied does not take the list back from the track chosen after it', async () => {
    const copy = later<void>(), render = vi.fn(async (_files: File[]) => {});
    const tool = TOOLS.HolidayVideoMaker(render);
    tool.drop(image('a.png'));
    await settle();
    tool.copyAfter(copy.promise);
    tool.drop(sound('song.mp3'));
    tool.el('track').value = 'ours';
    tool.el('track').fire('change');
    copy.resolve();
    await settle();
    expect(tool.el('songText').textContent).toBe('song.mp3');
    tool.el('run').fire('click');
    await settle();
    expect(names(render.mock.calls[0][0])).toEqual(['a.png', 'ours.mp3']);
  });

  it('still takes its own «reading» line away when the copy is made', async () => {
    const tool = TOOLS.HolidayVideoMaker(async () => {});
    tool.drop(image('a.png'));
    expect(tool.status()).toBe(STATUS.en.reading);
    await settle();
    expect(tool.status()).toBe('');
  });
});

describe('a failure that names a file', () => {
  it('Photos to Video, whose slideshow names the photo or the song it could not open, hands the name on as fileNames', async () => {
    const tool = TOOLS.PhotosToVideo(async (files) => { throw new Error(`${files.at(-1)!.name}: this browser cannot decode it.`); });
    tool.drop(image('a.png'), sound('our wedding.mp3'));
    tool.el('run').fire('click');
    await settle();
    expect(tool.status()).toContain('our wedding.mp3');
    expect(tool.toolFailed.mock.calls[0][1]).toMatchObject({ fileNames: ['our wedding.mp3'] });
  });
});

describe('the recorders', () => {
  const track = (kind: string) => { const t = { kind, stopped: false, stop() { t.stopped = true; }, addEventListener() {} }; return t; };
  class FakeStream {
    readonly tracks: ReturnType<typeof track>[];
    constructor(tracks: ReturnType<typeof track>[] = []) { this.tracks = tracks; }
    getTracks() { return this.tracks; }
    getVideoTracks() { return this.tracks.filter((t) => t.kind === 'video'); }
    getAudioTracks() { return this.tracks.filter((t) => t.kind === 'audio'); }
  }
  /** A recorder page in a browser that shares the screen and the camera; `microphone` answers for the microphone alone. */
  function page(component: 'ScreenRecorder' | 'WebcamRecorder' | 'VoiceRecorder', microphone: () => Promise<FakeStream> = async () => new FakeStream([track('audio')]), modules: Record<string, object> = {}) {
    const screen = new FakeStream([track('video')]);
    const recorders: unknown[] = [];
    vi.stubGlobal('navigator', { mediaDevices: {
      getDisplayMedia: async () => screen.tracks[0].stopped ? new FakeStream([track('video')]) : screen,
      getUserMedia: (o: { video?: object }) => (o.video ? Promise.resolve(new FakeStream([track('video'), track('audio')])) : microphone()),
    } });
    vi.stubGlobal('MediaStream', FakeStream);
    vi.stubGlobal('MediaRecorder', class {
      static isTypeSupported() { return true; }
      state = 'inactive';
      ondataavailable!: (e: { data: Blob }) => void;
      onstop!: () => void;
      constructor() { recorders.push(this); }
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['film']) }); this.onstop(); }
    });
    vi.stubGlobal('window', { setInterval: () => 1 });
    const guards = new Set<(e: unknown) => void>();
    vi.stubGlobal('addEventListener', (type: string, fn: () => void) => { if (type === 'beforeunload') guards.add(fn); });
    vi.stubGlobal('removeEventListener', (type: string, fn: () => void) => { if (type === 'beforeunload') guards.delete(fn); });
    const tool = mount(component, modules, (el) => { el('again').hidden = true; });
    /** Whether the browser asks before it closes the tab now. */
    const asks = () => { const e = { preventDefault: vi.fn() }; guards.forEach((fn) => fn(e)); return e.preventDefault.mock.calls.length > 0; };
    return { ...tool, screen, recorders, asks };
  }

  it('the screen is not recorded without the microphone that was asked for: sharing stops and the page says why', async () => {
    const refused = new DOMException('Permission denied', 'NotAllowedError');
    const tool = page('ScreenRecorder', async () => { throw refused; });
    tool.el('mic').checked = true;
    tool.el('run').fire('click');
    await settle();
    expect(tool.recorders).toHaveLength(0);
    expect(tool.screen.tracks.map((t) => t.stopped)).toEqual([true]);
    expect(tool.status()).toBe(wordsOf('ScreenRecorder').en.noMic);
    expect(tool.toolFailed).toHaveBeenCalledWith('run', refused);
  });

  it.each(['ScreenRecorder', 'WebcamRecorder'] as const)('%s: closing the tab asks first while it records, and a finished recording can be saved again', async (component) => {
    const tool = page(component);
    if (component === 'WebcamRecorder') { tool.el('on').fire('click'); await settle(); }
    expect(tool.asks()).toBe(false);
    tool.el('run').fire('click');
    await settle();
    expect(tool.asks()).toBe(true);
    tool.el('stop').fire('click');
    expect(tool.asks()).toBe(false);
    expect(tool.saved).toHaveLength(1);
    expect(tool.el('again').hidden).toBe(false);
    tool.el('again').fire('click');
    expect(tool.saved).toEqual([tool.saved[0], tool.saved[0]]);
    tool.el('run').fire('click');
    await settle();
    expect(tool.el('again').hidden).toBe(true);
  });

  /** The voice recorder, whose file is made after Stop: each `convert` answers for one recording. */
  function voice(convert: () => Promise<{ blob: Blob }>) {
    vi.stubGlobal('AudioContext', class {
      createAnalyser() { return { fftSize: 0, getFloatTimeDomainData() {} }; }
      createMediaStreamSource() { return { connect() {} }; }
    });
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    return page('VoiceRecorder', undefined, { 'audio-cut': { cutAudio: convert, loadCutter: async () => {} } });
  }
  const mp3 = { blob: new Blob(['voice']) };

  for (const failure of ['constructor', 'start']) {
    it.each(['ScreenRecorder', 'WebcamRecorder', 'VoiceRecorder'] as const)(`%s releases capture and retries after ${failure} fails`, async (component) => {
      const tool = component === 'VoiceRecorder' ? voice(async () => mp3) : page(component);
      tool.el('mic').checked = true;
      const original = MediaRecorder;
      const error = new Error('encoder refused');
      let captured: FakeStream;
      vi.stubGlobal('MediaRecorder', class extends original {
        constructor(stream: MediaStream) {
          super(stream);
          captured = stream as unknown as FakeStream;
          if (failure === 'constructor') throw error;
        }
        start() { throw error; }
      });
      const attempt = async () => {
        if (component === 'WebcamRecorder') { tool.el('on').fire('click'); await settle(); }
        tool.el('run').fire('click');
        await settle();
      };
      await attempt();
      expect(captured!.tracks.every((t) => t.stopped)).toBe(true);
      expect(tool.toolFailed).toHaveBeenCalledWith('run', error);
      expect(tool.status()).toContain(error.message);
      expect(tool.asks()).toBe(false);
      const retry = tool.el(component === 'WebcamRecorder' ? 'on' : 'run');
      expect(retry.hidden || retry.disabled).toBe(false);
      vi.stubGlobal('MediaRecorder', original);
      await attempt();
      expect(tool.asks()).toBe(true);
    });
  }

  it('VoiceRecorder: closing the tab asks first until the file is made, and a finished recording can be saved again', async () => {
    const work = later<typeof mp3>();
    const tool = voice(() => work.promise);
    expect(tool.asks()).toBe(false);
    tool.el('run').fire('click');
    await settle();
    expect(tool.asks()).toBe(true);
    tool.el('stop').fire('click');
    await settle();
    expect(tool.asks()).toBe(true);
    expect(tool.el('again').hidden).toBe(true);
    work.resolve(mp3);
    await settle();
    expect(tool.asks()).toBe(false);
    expect(tool.saved).toHaveLength(1);
    expect(tool.el('again').hidden).toBe(false);
    tool.el('again').fire('click');
    expect(tool.saved).toEqual([tool.saved[0], tool.saved[0]]);
    tool.el('run').fire('click');
    await settle();
    expect(tool.el('again').hidden).toBe(true);
  });

  it('VoiceRecorder: still asks for the second recording when the first one, converted meanwhile, is saved', async () => {
    const work = later<typeof mp3>();
    const tool = voice(vi.fn(async () => mp3).mockImplementationOnce(() => work.promise));
    tool.el('run').fire('click');
    await settle();
    tool.el('stop').fire('click');
    tool.el('run').fire('click');
    await settle();
    work.resolve(mp3);
    await settle();
    expect(tool.saved).toHaveLength(1);
    expect(tool.asks()).toBe(true);
    tool.el('stop').fire('click');
    await settle();
    expect(tool.asks()).toBe(false);
  });

  it('VoiceRecorder: a recording that could not be converted is saved as it was made, can be saved again, and no longer holds the tab', async () => {
    const tool = voice(async () => { throw new Error('no encoder'); });
    tool.el('run').fire('click');
    await settle();
    tool.el('stop').fire('click');
    await settle();
    expect(tool.toolFailed).toHaveBeenCalledWith('run', new Error('no encoder'));
    expect(tool.saved).toEqual([expect.stringMatching(/\.webm$/)]);
    expect(tool.asks()).toBe(false);
    expect(tool.el('again').hidden).toBe(false);
  });

  it('has its new words in all seven languages', () => {
    for (const w of Object.values(wordsOf('ScreenRecorder'))) expect([w.noMic, w.again]).not.toContain(undefined);
    for (const w of Object.values(wordsOf('WebcamRecorder'))) expect(w.again).toBeTruthy();
    expect(Object.keys(wordsOf('ScreenRecorder'))).toHaveLength(7);
  });
});

describe('One second a day: the other files of a day', () => {
  it('keep their copies when more is picked, and are readable when the box is unticked', async () => {
    let drawn: File[] = [];
    const tool = mount('HolidayVideoMaker', {
      'holiday-video-maker': { ...holidayVideoMaker, drawLine() {}, makeHolidayVideo: async (files: File[]) => { drawn = files; return film; } },
      'dated-film': { ...datedFilm, shotDate: async (f: File) => new Date(2026, 0, f.name === 'c.png' ? 2 : 1, 9) },
      photo: { openPhoto: async () => ({ width: 3, height: 4 }), showable: async (f: File) => f },
      ...recapLooks, ...noStills,
      'site-tracks': { TRACKS: [], fetchTrack: async () => sound('ours.mp3') },
    }, (el) => {
      const words = JSON.parse(el('words').dataset.words);
      el('words').dataset.words = JSON.stringify({ ...words, opening: '', closing: '', more: '{n} more', undated: '' });
      el('hv').dataset.lang = 'en'; el('hv').dataset.kind = 'daily'; el('shape').value = '9:16'; el('daily').checked = true;
    });
    tool.drop(image('a.png'));
    await settle();
    tool.drop(image('b.png'));
    await settle();
    expect(tool.el('count').textContent).toContain('1 more');
    tool.drop(image('c.png'));
    await settle();
    tool.el('daily').checked = false;
    tool.el('daily').fire('change');
    tool.el('run').fire('click');
    await settle();
    expect(names(drawn).sort()).toEqual(['a.png', 'b.png', 'c.png']);
    expect(drawn.map(tool.readable)).toEqual([true, true, true]);
  });
});
