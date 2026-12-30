/**
 * The client scripts of the audio tools, run as they are written in the `.astro` files against a small
 * fake page: which file is read, saved or shown when a pick, a click or a conversion goes wrong.
 */
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as strings from '../strings';
import * as toolDom from '../tool-dom';

const source = (name: string) => readFileSync(`src/components/tools/${name}.astro`, 'utf8');
const js = (code: string) => ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

/** The table of words a component's frontmatter holds under `name`. */
function table(component: string, name = 'WORDS'): Record<string, Record<string, string>> {
  const body = source(component).match(new RegExp(`^const ${name}[^=]*= (\\{[\\s\\S]*?^\\});`, 'm'))![1];
  return new Function(`return ${body}`)();
}

class FakeElement {
  hidden = true;
  disabled = false;
  textContent = '';
  value = '';
  src = '';
  title = '';
  type = '';
  checked = false;
  files: File[] = [];
  children: FakeElement[] = [];
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classes = new Set<string>();
  classList = {
    add: (c: string) => this.classes.add(c),
    remove: (c: string) => this.classes.delete(c),
    toggle: (c: string, on: boolean) => { if (on) this.classes.add(c); else this.classes.delete(c); },
  };
  clientWidth = 600;
  private handlers: Record<string, Array<(e: unknown) => unknown>> = {};
  addEventListener(type: string, fn: (e: unknown) => unknown) { (this.handlers[type] ??= []).push(fn); }
  setAttribute() {}
  append(...nodes: FakeElement[]) { this.children.push(...nodes); }
  replaceChildren(...nodes: FakeElement[]) { this.children = nodes; }
  getContext() { return new Proxy({}, { get: () => () => {}, set: () => true }); }
  fire(type: string, event: Record<string, unknown> = {}) {
    for (const fn of this.handlers[type] ?? []) fn({ target: this, preventDefault() {}, ...event });
  }
}

/** Run `component`'s script; `modules` stands in for what it imports (by the last part of the path). */
function mount(component: string, modules: Record<string, object>, before: (el: (id: string) => FakeElement) => void = () => {}) {
  const nodes: Record<string, FakeElement> = {};
  const el = (id: string) => (nodes[id] ??= new FakeElement());
  const words = component === 'BpmDetector' ? table(component, 'RESULT') : table(component);
  el('words').dataset.words = JSON.stringify(words.en);
  el('bpmI18n').dataset.strings = JSON.stringify(words.en);
  el('i18n').dataset.strings = JSON.stringify({ working: 'Working {n}%', reading: 'Reading', decoding: 'Decoding', loadingAnalyser: 'Loading' });
  before(el);
  vi.stubGlobal('document', { getElementById: el, createElement: () => new FakeElement() });
  vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener() {} });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('removeEventListener', () => {});
  const saved: Array<{ blob: Blob; name: string }> = [];
  const track = { track: vi.fn(), toolFailed: vi.fn(), fileChosen: vi.fn() };
  const encode = {
    saveBlob: (blob: Blob, name: string) => { saved.push({ blob, name }); },
    preciseClock: (s: number) => `${Math.round(s)}s`,
    formatBytes: (n: number) => `${n} B`,
  };
  const all: Record<string, object> = { strings, 'tool-dom': toolDom, track, encode, announce: { announceStatus() {} }, ...modules };
  const script = source(component).match(/<script>([\s\S]*)<\/script>/)![1];
  new Function('require', 'exports', js(script))((path: string) => all[path.split('/').pop()!] ?? {}, {});
  return { el, saved, track, status: () => el('statusText').textContent || el('status').textContent };
}

/** A promise settled by hand. */
function later<T>() {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
/** Let the script run on until it waits for the test: turns of the timer queue, not a time a busy machine can miss. */
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };

afterEach(() => vi.unstubAllGlobals());

describe('voice recorder', () => {
  function page(modules: { cutAudio: () => Promise<{ blob: Blob }>; loadCutter?: () => Promise<unknown> }, type = 'audio/mp4;codecs=mp4a.40.2') {
    const microphones: Array<{ stop: ReturnType<typeof vi.fn> }> = [];
    const getUserMedia = vi.fn(async () => {
      const stop = vi.fn();
      microphones.push({ stop });
      return { getTracks: () => [{ stop }] };
    });
    class FakeRecorder {
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {}
      stop() { this.ondataavailable?.({ data: new Blob(['what was said'], { type }) }); this.onstop?.(); }
    }
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    vi.stubGlobal('AudioContext', class {
      createAnalyser() { return { getFloatTimeDomainData() {} }; }
      createMediaStreamSource() { return { connect() {} }; }
      close() {}
    });
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const tool = mount('VoiceRecorder', { 'audio-cut': { loadCutter: async () => ({}), ...modules } }, (el) => { el('format').value = 'mp3'; });
    return { ...tool, getUserMedia, microphones };
  }

  it('a conversion that fails still saves the recording, with the extension of what the browser recorded', async () => {
    for (const [type, ext] of [['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/webm;codecs=opus', 'webm'], ['audio/ogg;codecs=opus', 'ogg']]) {
      const tool = page({ cutAudio: async () => { throw new Error('This browser cannot decode that audio.'); } }, type);
      tool.el('run').fire('click');
      await settle();
      tool.el('stop').fire('click');
      await settle();
      expect(tool.saved.map((s) => s.name)).toEqual([expect.stringMatching(new RegExp(`^voice-[\\d-]+\\.${ext}$`))]);
      expect(await tool.saved[0].blob.text()).toBe('what was said');
      expect(tool.el('play').hidden).toBe(false);
      expect(tool.status()).toContain(`Saved as ${ext.toUpperCase()}, not converted`);
      expect(tool.track.toolFailed).toHaveBeenCalledTimes(1);
    }
  });

  it('an encoder that did not load is known before recording, and is not fetched again after Stop', async () => {
    const cutAudio = vi.fn();
    const loading = later<unknown>();
    const tool = page({ cutAudio, loadCutter: () => loading.promise });
    tool.el('run').fire('click');
    await settle();
    expect(tool.el('stop').hidden).toBe(true);
    loading.reject(new TypeError('Failed to fetch dynamically imported module'));
    await settle();
    expect(tool.el('stop').hidden).toBe(false);
    tool.el('stop').fire('click');
    await settle();
    expect(cutAudio).not.toHaveBeenCalled();
    expect(tool.saved).toHaveLength(1);
  });

  it('two clicks on Start open one microphone, and Stop closes it', async () => {
    const tool = page({ cutAudio: async () => ({ blob: new Blob(['mp3']) }) });
    const run = tool.el('run');
    run.fire('click');
    if (!run.disabled) run.fire('click'); // a browser sends no click to a disabled button
    await settle();
    expect(tool.getUserMedia).toHaveBeenCalledTimes(1);
    tool.el('stop').fire('click');
    await settle();
    expect(tool.microphones.map((m) => m.stop.mock.calls.length)).toEqual([1]);
    expect(tool.saved.map((s) => s.name)).toEqual([expect.stringMatching(/\.mp3$/)]);
    expect(run.disabled).toBe(false);
  });

  it('says it in every language', () => {
    for (const [lang, w] of Object.entries(table('VoiceRecorder'))) expect(w.raw, lang).toMatch(/(?=.*\{ext\})(?=.*\{t\})(?=.*\{size\})/);
  });
});

/**
 * `keepReadable` as the shell has it: a copy per file in the pick's own folder, and every other folder
 * the call does not name is deleted. `readable` says whether a file is a copy whose folder is still there.
 */
function shell() {
  let n = 0;
  const folders = new Map<string, Set<File>>();
  return {
    readable: (f: File | null) => [...folders.values()].some((copies) => copies.has(f!)),
    modules: {
      shell: {
        newPick: () => `pick-${++n}`,
        keepReadable: async (files: File[], pick: string, keep: string[] = []) => {
          for (const name of folders.keys()) if (![pick, ...keep].includes(name)) folders.delete(name);
          const copies = new Set<File>();
          folders.set(pick, copies);
          await Promise.resolve();
          return files.map((f) => { const copy = new File([f], f.name, { type: f.type }); copies.add(copy); return copy; });
        },
      },
    },
  };
}
const song = (name: string) => new File([name], name, { type: 'audio/mpeg' });
const names = (files: Array<File | null>) => files.map((f) => f?.name);
type Page = ReturnType<typeof mount>;
function pick(page: Page, id: string, ...files: File[]) {
  page.el(id).files = files;
  page.el(id).fire('change');
}

describe('tools that hold picked files until Run read copies the phone cannot withdraw', () => {
  it('audio joiner: files from two picks', async () => {
    const opfs = shell();
    const joinAudio = vi.fn(async (_files: File[]) => ({ blob: new Blob(['x']), duration: 1 }));
    const page = mount('AudioJoiner', { ...opfs.modules, 'audio-join': { joinAudio } }, (el) => { el('format').value = 'mp3'; });
    pick(page, 'file', song('a.mp3'), song('b.mp3'));
    pick(page, 'more', song('c.mp3'));
    page.el('run').fire('click');
    await settle();
    const [joined] = joinAudio.mock.calls[0];
    expect(names(joined)).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
    expect(joined.map(opfs.readable)).toEqual([true, true, true]);
  });

  it('audio joiner: joins the list as it was when Run was pressed, not as it was edited while copying', async () => {
    const opfs = shell();
    const joinAudio = vi.fn(async (_files: File[]) => ({ blob: new Blob(['x']), duration: 1 }));
    const page = mount('AudioJoiner', { ...opfs.modules, 'audio-join': { joinAudio } }, (el) => { el('format').value = 'mp3'; });
    pick(page, 'file', song('a.mp3'), song('b.mp3'), song('c.mp3'));
    page.el('run').fire('click');
    const [, , , remove] = page.el('clips').children[0].children;
    remove.fire('click'); // before the copies are ready
    await settle();
    expect(names(joinAudio.mock.calls[0][0])).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
    expect(joinAudio.mock.calls[0][0].map(opfs.readable)).toEqual([true, true, true]);
  });

  it('BPM and key pages count that a result was shown, not what was heard in the file', () => {
    for (const f of readdirSync('src/components/tools').filter((n) => n !== 'TapTempo.astro')) {
      const calls = readFileSync(`src/components/tools/${f}`, 'utf8').match(/track\('[\s\S]*?\);/g) ?? [];
      expect(calls.filter((c) => /\b(bpm|beats|key|sure):/.test(c)), f).toEqual([]);
    }
  });

  it('audio joiner: a file taken off the list during a run stays readable until the run ends', async () => {
    const opfs = shell();
    const run = later<{ blob: Blob; duration: number }>();
    const joinAudio = vi.fn((_files: File[]) => run.promise);
    const page = mount('AudioJoiner', { ...opfs.modules, 'audio-join': { joinAudio } }, (el) => { el('format').value = 'mp3'; });
    pick(page, 'file', song('a.mp3'));
    pick(page, 'more', song('b.mp3'));
    page.el('run').fire('click');
    await settle();
    const [, , , remove] = page.el('clips').children[0].children;
    remove.fire('click');
    pick(page, 'more', song('c.mp3'));
    await settle();
    expect(joinAudio.mock.calls[0][0].map(opfs.readable)).toEqual([true, true]);
    run.resolve({ blob: new Blob(['x']), duration: 1 });
    await settle();
    expect(page.saved.map((s) => s.name)).toEqual(['joined-2.mp3']);
  });

  it('audio to video: the sound and the picture, picked apart', async () => {
    const opfs = shell();
    const audioToVideo = vi.fn(async (_song: File, _o: { image: File | null }) => ({ blob: new Blob(['x']), duration: 1 }));
    const page = mount('AudioToVideo', { ...opfs.modules, 'audio-to-video': { audioToVideo } });
    pick(page, 'file', song('demo.mp3'));
    pick(page, 'image', new File(['p'], 'cover.png', { type: 'image/png' }));
    page.el('run').fire('click');
    await settle();
    const [sound, { image }] = audioToVideo.mock.calls[0];
    expect(names([sound, image])).toEqual(['demo.mp3', 'cover.png']);
    expect([sound, image].map(opfs.readable)).toEqual([true, true]);
    expect(page.saved.map((s) => s.name)).toEqual(['demo.mp4']);
  });
});

/** What BPM Detector and Key Finder use of the browser: contexts that count, and an instant render. */
function listening() {
  const contexts: Array<{ close: ReturnType<typeof vi.fn> }> = [];
  vi.stubGlobal('AudioContext', class { close = vi.fn(); constructor() { contexts.push(this); } });
  vi.stubGlobal('OfflineAudioContext', class {
    createBufferSource() { return { connect() {}, start() {} }; }
    startRendering() { return Promise.resolve({ getChannelData: () => new Float32Array(8) }); }
  });
  return contexts;
}

describe('sound is read through decodeAnyAudio', () => {
  it('no tool component calls decodeAudioData itself: Safari refuses .mov and some .mp4 there', () => {
    const offenders = readdirSync('src/components/tools').filter((f) => /\.decodeAudioData\(/.test(readFileSync(`src/components/tools/${f}`, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('key finder: a file that cannot be decoded leaves no context open (Safari allows about four)', async () => {
    const contexts = listening();
    const page = mount('KeyFinder', { 'audio-io': { decodeAnyAudio: async () => { throw new Error('This browser cannot decode the sound of that file.'); } } });
    pick(page, 'file', new File(['m'], 'IMG_0001.mov', { type: 'video/quicktime' }));
    await settle();
    expect(page.status()).toContain('cannot decode the sound');
    expect(contexts.map((c) => c.close.mock.calls.length)).toEqual([1]);
  });
});

it('audio joiner takes the files picked before its script ran', async () => {
  const page = mount('AudioJoiner', shell().modules, (el) => { el('file').files = [song('a.mp3'), song('b.mp3')]; });
  await settle();
  expect(page.el('clips').children).toHaveLength(2);
  expect(page.track.fileChosen).toHaveBeenCalledTimes(1);
});

describe('a second song picked while the first is still being read', () => {
  /** Each song's decode is settled by the test, in the order it wants. */
  function page(component: 'BpmDetector' | 'KeyFinder') {
    listening();
    vi.stubGlobal('navigator', {});
    const reads = new Map<string, ReturnType<typeof later<object>>>();
    const guess = { tonic: 0, mode: 'major' };
    const tool = mount(component, {
      'audio-io': { decodeAnyAudio: (f: File) => { const read = later<object>(); reads.set(f.name, read); return read.promise; } },
      engine: { loadEngine: async () => ({ detect_beats: () => JSON.stringify({ beats: [0, 1], bpm: 60, pulse_strength: 1 }) }) },
      'timeline-export': { clock: (s: number) => `${s}s` },
      key: { chromagram: () => [], detectKey: () => ({ best: guess, runnerUp: guess, margin: 1 }), camelot: () => '8B', NOTE_NAMES: ['C'] },
    });
    const buffer = (duration: number) => ({ duration, sampleRate: 8, getChannelData: () => new Float32Array(8) });
    return { ...tool, reads, buffer };
  }

  for (const component of ['BpmDetector', 'KeyFinder'] as const) {
    it(`${component}: the answer is the second song’s, under its name, whichever is read first`, async () => {
      for (const order of [['a.mp3', 'b.mp3'], ['b.mp3', 'a.mp3']]) {
        const tool = page(component);
        pick(tool, 'file', song('a.mp3'));
        pick(tool, 'file', song('b.mp3'));
        for (const name of order) {
          tool.reads.get(name)!.resolve(tool.buffer(name === 'a.mp3' ? 100 : 200));
          await settle();
          if (name === 'a.mp3' && order[0] === name) expect(tool.el('result').hidden).toBe(true);
        }
        expect(tool.el('result').hidden).toBe(false);
        expect(tool.el('song').textContent).toBe('b.mp3');
        expect(tool.track.track.mock.calls.map(([event]) => event)).toEqual(['result_shown']);
        if (component === 'BpmDetector') expect(tool.el('duration').textContent).toBe('200s');
      }
    });

    it(`${component}: the first song failing late does not replace the second one’s answer`, async () => {
      const tool = page(component);
      pick(tool, 'file', song('a.mp3'));
      pick(tool, 'file', song('b.mp3'));
      tool.reads.get('b.mp3')!.resolve(tool.buffer(200));
      await settle();
      tool.reads.get('a.mp3')!.reject(new Error('cannot decode'));
      await settle();
      expect(tool.track.toolFailed).not.toHaveBeenCalled();
      expect(tool.el('status').hidden).toBe(true);
      expect(tool.el('song').textContent).toBe('b.mp3');
    });
  }
});
