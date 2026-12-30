/**
 * The client scripts of the split, merge, GIF and frame tools, run as they are written in the `.astro`
 * files against a small fake page and a fake OPFS: which file is read, and what happens when a pick or
 * a changed setting arrives while the tool is at work.
 */
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as strings from '../strings';
import * as soundEndLib from '../sound/sound-end';
import * as toolDom from '../tool-dom';
import * as clips from '../clips';
import * as modeSwitch from '../mode-switch';
import { isFileLost } from '../encode';
import { SPLITTER } from '../splitter-i18n';
import * as timeline from '../timeline-export';
import { STATUS } from '../tools-i18n';
import type { Lang } from '../../i18n';

const source = (component: string) => readFileSync(`src/components/tools/${component}.astro`, 'utf8');

/** An object literal the component's frontmatter holds under `name`. */
function table(component: string, name: string): Record<string, Record<string, string>> {
  const body = source(component).match(new RegExp(`^const ${name}[^=]*= (\\{[\\s\\S]*?^\\})`, 'm'))![1];
  return new Function(`return ${body}`)();
}

class FakeElement {
  hidden = false; disabled = false; checked = false;
  textContent = ''; innerHTML = ''; className = ''; value = ''; src = ''; alt = ''; title = ''; type = '';
  files: File[] = [];
  children: FakeElement[] = [];
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classes = new Set<string>();
  classList = {
    add: (c: string) => { this.classes.add(c); },
    remove: (c: string) => { this.classes.delete(c); },
    toggle: (c: string, on = !this.classes.has(c)) => { if (on) this.classes.add(c); else this.classes.delete(c); },
  };
  private parts: Record<string, FakeElement> = {};
  private handlers: Record<string, Array<(e: unknown) => unknown>> = {};
  addEventListener(type: string, fn: (e: unknown) => unknown) { (this.handlers[type] ??= []).push(fn); }
  setAttribute() {}
  removeAttribute() {}
  getAttribute() { return this.src; }
  append(...nodes: FakeElement[]) { this.children.push(...nodes); }
  replaceChildren(...nodes: FakeElement[]) { this.children = nodes; }
  /** A node inside this one's innerHTML: one per selector, the same one each time; a box is ticked when the markup says so. */
  querySelector(selector: string) {
    return (this.parts[selector] ??= Object.assign(new FakeElement(), { checked: / checked\b/.test(this.innerHTML) }));
  }
  /** The same node inside each child: what a grid of cards answers. */
  querySelectorAll(selector: string) { return this.children.map((child) => child.querySelector(selector)); }
  pause() {}
  load() {}
  play() { return Promise.resolve(); }
  /** All the text put on the page through this node, tags stripped, labels kept. */
  text(): string {
    const labels = [...this.innerHTML.matchAll(/(?:alt|aria-label)="([^"]*)"/g)].map((m) => m[1]);
    return [this.textContent, this.innerHTML.replace(/<[^>]+>/g, ' '), ...labels, ...this.children.map((c) => c.text())].join('\n');
  }
  fire(type: string, event: Record<string, unknown> = {}) {
    for (const fn of this.handlers[type] ?? []) fn({ target: this, preventDefault() {}, ...event });
  }
}

/** Compile `component`'s script and start it; `modules` stands in for its imports, by the last part of the path. */
function mount(component: string, words: Record<string, string>, modules: Record<string, object>, before: (el: (id: string) => FakeElement) => void = () => {}) {
  const nodes: Record<string, FakeElement> = {};
  const el = (id: string) => (nodes[id] ??= new FakeElement());
  el('i18n').dataset.strings = JSON.stringify(STATUS.en);
  el('words').dataset.words = el('words').dataset.strings = JSON.stringify(words);
  before(el);
  vi.stubGlobal('document', { getElementById: el, createElement: () => new FakeElement(), body: new FakeElement() });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:', revokeObjectURL() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));

  // OPFS as superduper-tools' shell uses it: a pick deletes this page's other folders, except those it is told to keep.
  let picks = 0;
  const folders = new Set<string>();
  const folderOf = new Map<File, string>();
  const shell = {
    newPick: () => `page-${++picks}`,
    messageOf: (e: unknown) => String(e),
    fileFromEvent: (e: { detail: unknown }) => e.detail,
    keepReadable: vi.fn(async (files: File[], pick: string, keep: string[] = []) => {
      for (const name of [...folders]) if (name !== pick && !keep.includes(name)) folders.delete(name);
      folders.add(pick);
      return files.map((file) => {
        const copy = new File([file], file.name, { type: file.type });
        folderOf.set(copy, pick);
        return copy;
      });
    }),
  };
  /** `mountTool` as far as a run goes: the latest pick is handed on, the button waits for the run. */
  const mountTool = (o: { onFiles: Function; run: Function; onError: Function }) => {
    let files: File[] = [];
    let busy = false;
    el('drop').addEventListener('drop', (e) => {
      files = [...(e as { dataTransfer: { files: File[] } }).dataTransfer.files];
      o.onFiles(files, 'drop', toolDom.showStatus);
    });
    el('run').addEventListener('click', async () => {
      if (busy) return;
      busy = el('run').disabled = true;
      try { await o.run({ files, file: files[0], status: toolDom.showStatus }); } catch (error) { toolDom.showStatus(o.onError(error, files), 1, true); }
      busy = el('run').disabled = false;
    });
  };
  const saved: Array<{ blob: Blob; name: string }> = [];
  const track = { track: vi.fn(), toolFailed: vi.fn(), fileChosen: vi.fn() };
  const encode = {
    saveBlob: (blob: Blob, name: string) => { saved.push({ blob, name }); },
    preciseClock: (s: number) => `${s}s`,
    formatBytes: (n: number) => `${n} B`,
  };
  const all: Record<string, object> = {
    strings, 'tool-dom': toolDom, 'sound-end': soundEndLib, track, shell: { ...shell, mountTool }, 'failure-text': { explainFailure: () => null }, ...modules, encode: { ...encode, ...modules.encode },
  };
  const script = source(component).match(/<script>([\s\S]*)<\/script>/)![1];
  const js = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', js)((path: string) => {
    const name = path.split('/').pop()!;
    if (!(name in all)) throw new Error(`no fake for ${path}`);
    return all[name];
  }, {});
  return {
    el, saved, shell, ...track,
    status: () => (el('status').hidden ? '' : el('statusText').textContent),
    drop: (...files: File[]) => el('drop').fire('drop', { dataTransfer: { files } }),
    /** Whether the page can still read the file minutes later: a copy whose folder is there, never the original. */
    readable: (file: File) => folders.has(folderOf.get(file) ?? ''),
  };
}

const video = (name: string) => new File(['film'], name, { type: 'video/mp4' });
/** A promise settled by hand. */
function later<T>() {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
/** Let the script run on until it waits for the test. */
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };

afterEach(() => vi.unstubAllGlobals());

describe('merge videos', () => {
  const merged = { blob: new Blob(['out']), width: 2, height: 2, duration: 1 };
  function page(before?: (el: (id: string) => FakeElement) => void) {
    const mergeVideos = vi.fn(async (_files: File[]) => merged);
    return { mergeVideos, ...mount('MergeVideos', table('MergeVideos', 'WORDS').en, { merge: { mergeVideos } }, before) };
  }
  const names = (files: File[]) => files.map((f) => f.name);

  it('merges copies of the picked files, those of an earlier pick included', async () => {
    const tool = page();
    tool.drop(video('a.mp4'));
    await settle();
    tool.drop(video('b.mp4'), video('c.mp4'));
    tool.el('run').fire('click'); // before the second pick is copied
    await settle();
    const [files] = tool.mergeVideos.mock.calls[0];
    expect(names(files)).toEqual(['a.mp4', 'b.mp4', 'c.mp4']);
    expect(files.map(tool.readable)).toEqual([true, true, true]);
  });

  it('a clip taken off the list while it is merged stays readable, whatever is added meanwhile', async () => {
    const tool = page();
    const work = later<typeof merged>();
    tool.mergeVideos.mockReturnValueOnce(work.promise);
    tool.drop(video('a.mp4'));
    tool.drop(video('b.mp4'));
    tool.el('run').fire('click');
    await settle();
    tool.el('clips').children[0].children.at(-1)!.fire('click'); // removes a.mp4
    tool.drop(video('c.mp4'));
    await settle();
    const [files] = tool.mergeVideos.mock.calls[0];
    expect(names(files)).toEqual(['a.mp4', 'b.mp4']);
    expect(files.map(tool.readable)).toEqual([true, true]);
    work.resolve(merged);
    await settle();
    expect(tool.saved).toHaveLength(1);
  });
});

describe('merge videos: the picker', () => {
  it('takes the files picked before its script loaded, and clears the input for the next pick', async () => {
    const mergeVideos = vi.fn(async (_files: File[]) => ({ blob: new Blob(['out']), width: 2, height: 2, duration: 1, soundEnds: [] }));
    const tool = mount('MergeVideos', table('MergeVideos', 'WORDS').en, { merge: { mergeVideos } }, (el) => {
      el('file').files = [video('a.mp4'), video('b.mp4')];
      el('file').value = 'C:\\fakepath\\a.mp4';
    });
    await settle();
    expect(tool.el('file').value).toBe('');
    tool.el('more').files = [video('c.mp4')];
    tool.el('more').fire('change');
    tool.el('run').fire('click');
    await settle();
    expect(mergeVideos.mock.calls[0][0].map((f) => f.name)).toEqual(['a.mp4', 'b.mp4', 'c.mp4']);
  });
});

describe('scene detector', () => {
  function page() {
    const openVideo = vi.fn(async (_file: File) => ({
      duration: 1, width: 64, height: 36, release() {}, thumbnailAt: async () => 'data:',
      frameAt: async () => ({ width: 1, height: 1, rgb24: new Uint8Array(3) }),
    }));
    const encode = vi.fn(async (_file: File, _options: object) => new Blob(['shot']));
    const engine = async () => ({ score_frame: () => '{"score":1,"vector":[1]}' });
    const tool = mount('SceneDetector', {}, {
      frames: { openVideo, samplePlan: () => [0, 0.5], centerPixel: () => ({ r: 0, g: 0, b: 0 }) },
      engine: { loadEngine: engine, loadFullEngine: engine },
      shots: { detectShots: () => [[0, 0.5], [0.5, 1]] },
      'content-delta': { contentWidth: () => 1, toHsv: (x: unknown) => x, hsvDelta: () => null },
      'timeline-export': { clock: String, timecode: String },
      encode: { encode },
    }, (el) => { el('sceneI18n').dataset.strings = '{}'; });
    /** Press Download on the first shot. */
    const saveShot = () => tool.el('shotGrid').fire('click', { target: { closest: () => ({ dataset: { get: '0' } }) } });
    return { ...tool, openVideo, encode, saveShot };
  }

  it('reads a copy of the picked file and saves its shots from it, also while the next pick is being copied', async () => {
    const tool = page();
    tool.drop(video('a.mp4'));
    await settle();
    expect(tool.toolFailed).not.toHaveBeenCalled();
    expect(tool.readable(tool.openVideo.mock.calls[0][0])).toBe(true);
    const copying = later<File[]>();
    const copy = tool.shell.keepReadable.getMockImplementation()!;
    tool.shell.keepReadable.mockImplementationOnce(async (...args) => { await copy(...args); return copying.promise; });
    tool.drop(video('b.mp4'));
    tool.saveShot();
    await settle();
    expect(tool.encode.mock.calls[0][0].name).toBe('a.mp4');
    expect(tool.readable(tool.encode.mock.calls[0][0])).toBe(true);
  });

  it('two picks in a row: only the latest is read', async () => {
    const tool = page();
    tool.drop(video('a.mp4'));
    tool.drop(video('b.mp4'));
    await settle();
    expect(tool.openVideo.mock.calls.map(([f]) => f.name)).toEqual(['b.mp4']);
  });
});

describe('video to GIF', () => {
  /** A 1080x1920 clip whose seeks, as in a browser, never end once it is released. */
  const portrait = () => {
    let open = true;
    const widths: number[] = [];
    return {
      widths, duration: 4, width: 1080, height: 1920, release: vi.fn(() => { open = false; }),
      frameAt: async (_at: number, width: number) => {
        await settle();
        if (!open) return new Promise<never>(() => {});
        widths.push(width);
        return { width, height: Math.round((width * 1920) / 1080), rgb24: new Uint8Array(3) };
      },
    };
  };
  function page() {
    const opened: Array<ReturnType<typeof portrait>> = [];
    const written: number[][] = [];
    const tool = mount('VideoToGif', table('VideoToGif', 'WORDS').en, {
      gifenc: {
        GIFEncoder: () => ({ writeFrame: (_: unknown, w: number, h: number) => { written.push([w, h]); }, finish() {}, bytes: () => new Uint8Array(1) }),
        quantize: () => [], applyPalette: () => [],
      },
      frames: { openVideo: async () => { opened.push(portrait()); return opened.at(-1); } },
    }, (el) => { el('width').value = '480'; el('fps').value = '10'; });
    return { ...tool, opened, written };
  }

  it('the width asked for is the width of the frames, also for a portrait clip', async () => {
    const tool = page();
    tool.drop(video('a.mp4'));
    await settle();
    tool.el('len').value = '0.5';
    tool.el('run').fire('click');
    await vi.waitFor(() => expect(tool.saved).toHaveLength(1));
    expect(tool.written).toEqual(Array(5).fill([480, 853]));
  });

  it('a file picked while a GIF is made does not stop it, and is open for the next run', async () => {
    const tool = page();
    tool.drop(video('a.mp4'));
    await settle();
    tool.el('len').value = '0.5';
    tool.el('run').fire('click');
    await settle();
    tool.drop(video('b.mp4'));
    await vi.waitFor(() => expect(tool.saved.map((s) => s.name)).toEqual(['a.gif']));
    await settle();
    expect(tool.el('run').disabled).toBe(false);
    expect(tool.opened.map((s) => s.release.mock.calls.length)).toEqual([1, 0]);
    tool.el('len').value = '0.1';
    tool.el('run').fire('click');
    await vi.waitFor(() => expect(tool.saved.map((s) => s.name)).toEqual(['a.gif', 'b.gif']));
  });
});

describe('video to frames', () => {
  /** a.mp4 is 3 s long, b.mp4 5 s; `held` holds back the first opening of the file it names. */
  function page(held: Record<string, Promise<unknown>>) {
    const openVideo = async (f: File) => {
      const first = held[f.name];
      delete held[f.name];
      await first;
      return { duration: f.name === 'a.mp4' ? 3 : 5, width: 2, height: 2, release() {}, imageAt: async () => new Blob(['frame']) };
    };
    const tool = mount('VideoToFrames', { unreadable: '', taking: '', summary: '{n}', widened: '', save: '', shown: '' }, {
      frames: { openVideo }, zip: {},
      'video-to-frames': {
        frameTimes: (duration: number, interval: number) => ({ times: Array.from({ length: duration / interval }, (_, i) => i * interval), interval }),
        frameName: (base: string, i: number) => `${base}-${i}.jpg`, extensionFor: () => 'jpg', baseName: (name: string) => name.slice(0, -4),
      },
    }, (el) => { el('interval').value = '1'; el('format').value = 'image/jpeg'; });
    const pick = (file: File) => tool.el('drop').fire('tool:file', { detail: { file, via: 'drop' } });
    return { ...tool, pick };
  }

  it('a first video that opens after the second one does not put its facts on the page', async () => {
    const first = later<void>();
    const tool = page({ 'a.mp4': first.promise });
    tool.pick(video('a.mp4'));
    tool.pick(video('b.mp4'));
    await settle();
    first.resolve();
    await settle();
    expect(tool.el('facts').innerHTML).toContain('5s');
    tool.el('run').fire('click');
    await settle();
    expect(tool.el('summary').innerHTML).toBe('5');
  });

  it('nor its failure', async () => {
    const first = later<void>();
    const tool = page({ 'a.mp4': first.promise });
    tool.pick(video('a.mp4'));
    tool.pick(video('b.mp4'));
    await settle();
    first.reject(new Error('Unknown format.'));
    await settle();
    expect(tool.toolFailed).not.toHaveBeenCalled();
    expect(tool.status()).toBe('');
  });

  it('Run pressed while a new video opens takes the frames of that video’s whole length', async () => {
    const opening = later<void>();
    const tool = page({ 'b.mp4': opening.promise });
    tool.pick(video('a.mp4'));
    await settle();
    tool.pick(video('b.mp4'));
    tool.el('run').fire('click');
    await settle();
    expect(tool.el('summary').innerHTML).toBe('5');
    opening.resolve();
    await settle();
  });
});

describe('video splitter', () => {
  const WORDS = table('VideoSplitter', 'WORDS') as Record<Lang, Record<string, string>>;
  const DEFAULTS = { mode: 'scenes', parts: '2', every: '60', target: '30' };
  /** `hold` is asked before each step of the video: `open`, `frame` or `thumbnail`. */
  function page({ lang = 'en' as Lang, duration = 60, settings = {} as Partial<typeof DEFAULTS>, hold = async (_step: string): Promise<unknown> => undefined } = {}) {
    const openVideo = vi.fn(async (_file: File) => {
      await hold('open');
      return {
        duration, release() {},
        frameAt: async () => { await hold('frame'); return { width: 1, height: 1, rgb24: new Uint8Array(3) }; },
        thumbnailAt: async () => { await hold('thumbnail'); return 'data:'; },
      };
    });
    const encode = vi.fn(async (_file: File, options: { trim: { start: number; end: number }; onProgress: (p: number) => void }) => {
      options.onProgress(0.5);
      return new Blob(['part']);
    });
    const said: string[] = [];
    const tool = mount('VideoSplitter', WORDS[lang], {
      clips, 'mode-switch': modeSwitch, 'timeline-export': timeline, encode: { encode, isFileLost },
      'tool-dom': { ...toolDom, showStatus: (...args: Parameters<typeof toolDom.showStatus>) => { said.push(args[0]); toolDom.showStatus(...args); } },
      frames: { openVideo, samplePlan: () => [0, duration / 2], centerPixel: () => ({ r: 0, g: 0, b: 0 }), refineBoundary: async (_: unknown, at: number) => at },
      engine: { loadEngine: async () => ({ score_frame: () => '{"score":1,"vector":[1]}' }) },
      shots: { detectShots: () => [[0, 20], [20, 40], [40, duration]] },
    }, (el) => {
      for (const [id, value] of Object.entries({ ...DEFAULTS, ...settings })) el(id).value = value;
      el('controls').hidden = true;
      el('sp').dataset.strings = JSON.stringify(SPLITTER[lang]);
      el('i18n').dataset.strings = JSON.stringify(STATUS[lang]);
    });
    const change = (id: keyof typeof DEFAULTS, value: string) => { tool.el(id).value = value; tool.el(id).fire('change'); };
    return { ...tool, openVideo, encode, said, change, cards: () => tool.el('clipGrid').children };
  }

  it('has the same words, with the same slots, in every language', () => {
    const slots = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort();
    expect(Object.keys(WORDS).sort()).toEqual(Object.keys(STATUS).sort());
    for (const [lang, words] of Object.entries(WORDS)) {
      expect(Object.keys(words), lang).toEqual(Object.keys(WORDS.en));
      for (const [key, text] of Object.entries(words)) expect(key === 'oneShot' ? [] : slots(text), `${lang} ${key}`).toEqual(slots(WORDS.en[key]));
    }
  });

  it('cuts from the picked file when the browser has deleted our copy of it, and only then', async () => {
    const lost = () => new DOMException('gone', 'NotFoundError');
    const tool = page({ settings: { mode: 'parts' } });
    const picked = video('a.mp4'), copy = video('a.mp4');
    tool.shell.keepReadable.mockResolvedValueOnce([copy]);
    tool.drop(picked);
    await settle();
    tool.encode.mockRejectedValueOnce(lost());
    tool.el('downloadAll').fire('click');
    await settle();
    expect(tool.encode.mock.calls.map(([file]) => file === picked)).toEqual([false, true, true]);
    expect(tool.saved).toHaveLength(2);
    expect(tool.toolFailed).not.toHaveBeenCalled();
    // The picked file is lost as well: one honest failure, no second round.
    tool.encode.mockClear();
    tool.encode.mockRejectedValueOnce(lost());
    tool.el('downloadAll').fire('click');
    await settle();
    expect(tool.encode).toHaveBeenCalledTimes(1);
    expect(tool.toolFailed).toHaveBeenCalledTimes(1);
  });

  it('shows a Russian and an Arabic visitor nothing in English, from the pick to the saved clips', async () => {
    const latin = (text: string) => text.replace(/\b(?:Stories|Reels|TikTok|Shorts|MP4)\b/g, '').match(/[A-Za-z]{2,}/g) ?? [];
    for (const lang of ['ru', 'ar'] as const) for (const mode of ['scenes', 'parts']) {
      const tool = page({ lang, settings: { mode } });
      tool.drop(video('a.mp4'));
      await settle();
      expect(tool.cards().length, lang).toBeGreaterThan(0);
      tool.el('downloadAll').fire('click');
      await settle();
      expect(tool.saved, lang).toHaveLength(tool.cards().length);
      tool.encode.mockRejectedValueOnce(new Error('99'));
      tool.el('downloadAll').fire('click');
      await settle();
      const shown = [...tool.said, tool.el('summary').text(), tool.el('clipGrid').text()].join('\n');
      expect(tool.said.at(-1)).toContain('99');
      expect(latin(shown), lang).toEqual([]);
      expect(shown).not.toMatch(/[{}]|undefined/);
    }
    // The same for the options written into the markup.
    const markup = source('VideoSplitter').split(/^---$/m)[2].replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/g, '');
    const text = (markup.match(/>[^<>]+</g) ?? []).map((piece: string) => piece.replace(/\{[^}]*\}/g, ''));
    expect(text.flatMap(latin)).toEqual([]);
  });

  /** Waits at the first `step` until `go`; later ones pass. */
  function gate(step: string) {
    const door = later<void>();
    let shut = true;
    return {
      go: () => door.resolve(),
      hold: async (at: string) => { if (at === step && shut) { shut = false; await door.promise; } },
    };
  }

  it('a part length chosen while the thumbnails load is applied, not dropped', async () => {
    const { hold, go } = gate('thumbnail');
    const tool = page({ hold, settings: { mode: 'every', every: '30' } });
    tool.drop(video('a.mp4'));
    await settle();
    tool.change('every', '15');
    go();
    await settle();
    expect(tool.cards()).toHaveLength(4);
    expect(tool.el('summary').text()).toMatch(/4\s+parts/);
    expect(tool.track.mock.calls.filter(([name]) => name === 'result_shown')).toHaveLength(1);
  });

  it('so is a clip length, while the clips of the scene pass are drawn', async () => {
    const { hold, go } = gate('thumbnail');
    const tool = page({ hold });
    tool.drop(video('a.mp4'));
    await settle();
    tool.change('target', '15');
    go();
    await settle();
    expect(tool.cards()).toHaveLength(3); // the three shots of 20 s; at 30 s two of them share a clip
  });

  it('while the scenes are looked for the mode can be changed: the pass ends and the video is cut into parts', async () => {
    const { hold, go } = gate('frame');
    const tool = page({ hold });
    tool.el('controls').hidden = true;
    tool.drop(video('a.mp4'));
    await settle();
    expect(tool.el('controls').hidden).toBe(false);
    expect(tool.el('downloadAll').disabled).toBe(true);
    tool.change('mode', 'parts');
    tool.change('parts', '3');
    go();
    await settle();
    expect(tool.cards()).toHaveLength(3);
    expect(tool.el('downloadAll').disabled).toBe(false);
    expect(tool.status()).toBe('');
    expect(tool.track.mock.calls.filter(([name]) => name === 'result_shown').map(([, props]) => props.mode)).toEqual(['parts']);
    expect(tool.toolFailed).not.toHaveBeenCalled();
  });

  it('a mode chosen before a long video has opened is kept, not replaced by a part a minute', async () => {
    const { hold, go } = gate('open');
    const tool = page({ hold, duration: 1200 });
    tool.drop(video('a.mp4'));
    await settle();
    tool.change('mode', 'parts');
    go();
    await settle();
    expect(tool.el('mode').value).toBe('parts');
    expect(tool.cards()).toHaveLength(2);
  });

  it('scenes chosen while the parts are drawn start the analysis', async () => {
    for (const step of ['open', 'thumbnail']) {
      const { hold, go } = gate(step);
      const tool = page({ hold, settings: { mode: 'parts' } });
      tool.drop(video('a.mp4'));
      await settle();
      tool.change('mode', 'scenes');
      go();
      await settle();
      expect(tool.el('summary').text(), step).toMatch(/2\s+clips from\s+3\s+shots/);
    }
  });

  it('a change during an export waits for it: the parts are saved as they were cut', async () => {
    const tool = page({ settings: { mode: 'parts' } });
    tool.drop(video('a.mp4'));
    await settle();
    const work = later<Blob>();
    tool.encode.mockReturnValueOnce(work.promise);
    tool.el('downloadAll').fire('click');
    tool.change('parts', '3');
    await settle();
    expect(tool.cards()).toHaveLength(2);
    work.resolve(new Blob(['part']));
    await settle();
    expect(tool.encode.mock.calls.map(([, o]) => [o.trim.start, o.trim.end])).toEqual([[0, 30], [30, 60]]);
    expect(tool.cards()).toHaveLength(3);
    expect(tool.status()).toBe('Done — files saved: 2.');
  });

  it('an analysis that fails is reported once and not started again by itself', async () => {
    const { hold, go } = gate('frame');
    const tool = page({ hold: async (step) => { await hold(step); if (step === 'frame') throw new Error('seek failed'); } });
    tool.drop(video('a.mp4'));
    await settle();
    tool.change('target', '15');
    go();
    await settle();
    expect(tool.toolFailed).toHaveBeenCalledTimes(1);
    expect(tool.status()).toBe('Could not read that file — seek failed');
    expect(tool.el('controls').hidden).toBe(true);
  });
});
