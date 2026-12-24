/**
 * The client scripts of the audio tools, run as they are written in the `.astro` files against a small
 * fake page: which file is read, saved or shown when a pick, a click or a conversion goes wrong.
 */
import { readFileSync } from 'node:fs';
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
  const saved: Array<{ blob: Blob; name: string }> = [];
  const track = { track: vi.fn(), toolFailed: vi.fn(), fileChosen: vi.fn() };
  const encode = {
    saveBlob: (blob: Blob, name: string) => { saved.push({ blob, name }); },
    preciseClock: (s: number) => `${Math.round(s)}s`,
    formatBytes: (n: number) => `${n} B`,
  };
  const all: Record<string, object> = { strings, 'tool-dom': toolDom, track, encode, ...modules };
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
const settle = () => new Promise((r) => setTimeout(r, 5));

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
