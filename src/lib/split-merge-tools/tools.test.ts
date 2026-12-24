/**
 * The client scripts of the split, merge, GIF and frame tools, run as they are written in the `.astro`
 * files against a small fake page and a fake OPFS: which file is read, and what happens when a pick or
 * a changed setting arrives while the tool is at work.
 */
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as strings from '../strings';
import * as toolDom from '../tool-dom';
import { STATUS } from '../tools-i18n';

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
  /** A node inside this one's innerHTML: one per selector, the same one each time. */
  querySelector(selector: string) { return (this.parts[selector] ??= new FakeElement()); }
  /** The same node inside each child: what a grid of cards answers. */
  querySelectorAll(selector: string) { return this.children.map((child) => child.querySelector(selector)); }
  pause() {}
  load() {}
  play() { return Promise.resolve(); }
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
    strings, 'tool-dom': toolDom, track, shell: { ...shell, mountTool }, 'failure-text': { explainFailure: () => null }, ...modules, encode: { ...encode, ...modules.encode },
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
