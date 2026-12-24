import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lang } from '../i18n';
import * as bitrate from '../lib/bitrate';
import * as encodeLib from '../lib/encode';
import * as strings from '../lib/strings';
import * as toolDom from '../lib/tool-dom';
import { STATUS } from '../lib/tools-i18n';

/**
 * The four cutting tools' own client scripts, run against a fake page: the script inside the .astro
 * file is compiled and handed fakes for the shell, the encoder and the DOM. What is tested is the
 * code that ships, not a copy of its logic.
 */
const TOOLS = ['VideoTrimmer', 'VideoCompressor', 'VideoConverter', 'VideoToMp3'] as const;
type Tool = (typeof TOOLS)[number];
const RUN: Record<Tool, string> = { VideoTrimmer: 'save', VideoCompressor: 'run', VideoConverter: 'run', VideoToMp3: 'run' };

/** What the page's selects and boxes hold before anyone touches them. */
const DEFAULTS: Record<Tool, Record<string, string>> = {
  VideoTrimmer: { mode: 'copy', preset: String(10 * 1024 ** 2), customSize: '10', container: 'mp4' },
  VideoCompressor: { preset: String(10 * 1024 ** 2), customSize: '10', sizeResolution: '0', resolution: '1280', quality: 'medium' },
  VideoConverter: { container: 'mp4', resolution: '0' },
  VideoToMp3: { container: 'mp3', bitrate: '192000' },
};

const source = (tool: Tool) => readFileSync(`src/components/tools/${tool}.astro`, 'utf8');

const PROBE = {
  duration: 60, width: 1920, height: 1080, size: 50 * 1024 ** 2, videoCodec: 'avc', audioCodec: 'aac',
  hasAudio: true, channels: 2, sampleRate: 48000,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done, 0)); };

class Node {
  hidden = false; value = ''; checked = false; disabled = false; textContent = ''; innerHTML = ''; className = '';
  files: File[] = []; style: Record<string, string> = {}; dataset: Record<string, string> = {};
  src = ''; currentTime = 0; paused = true;
  classes = new Set<string>();
  classList = {
    add: (c: string) => { this.classes.add(c); },
    remove: (c: string) => { this.classes.delete(c); },
    toggle: (c: string, on = !this.classes.has(c)) => { if (on) this.classes.add(c); else this.classes.delete(c); },
  };
  handlers: Record<string, ((event: unknown) => unknown)[]> = {};
  addEventListener(type: string, fn: (event: unknown) => unknown) { (this.handlers[type] ??= []).push(fn); }
  fire(type: string, event: object = {}) {
    for (const fn of this.handlers[type] ?? []) void fn({ preventDefault() {}, target: this, ...event });
  }
}

/** Compile the component's script and start it on a fake page. */
function start(tool: Tool, { lang = 'en' as Lang, probe = async (_file: File): Promise<object> => PROBE } = {}) {
  const nodes: Record<string, Node> = {};
  const el = (id: string) => (nodes[id] ??= new Node());
  for (const [id, value] of Object.entries(DEFAULTS[tool])) el(id).value = value;
  el('i18n').dataset.strings = JSON.stringify(STATUS[lang]);
  vi.stubGlobal('document', { getElementById: el });

  // OPFS as the shell uses it: a pick's copy is readable until a later pick drops its folder.
  let picks = 0;
  const live = new Set<string>();
  const folderOf = new Map<File, string>();
  const shell = {
    newPick: () => `page-${++picks}`,
    keepReadable: async (files: File[], pick: string, keep: string[] = []) => {
      for (const name of [...live]) if (name !== pick && !keep.includes(name)) live.delete(name);
      live.add(pick);
      return files.map((file) => {
        const copy = new File([file], file.name, { type: file.type });
        folderOf.set(copy, pick);
        return copy;
      });
    },
  };
  /** Whether the file can still be read: a copy whose folder is there, never the original. */
  const readable = (file: File) => live.has(folderOf.get(file) ?? '');

  const encode = vi.fn(async (_file: File, _options: Record<string, unknown>) => new Blob(['out']));
  const toolFailed = vi.fn();
  const saveBlob = vi.fn();
  const modules: Record<string, unknown> = {
    'superduper-tools/shell': shell,
    '../../lib/track': { fileChosen: vi.fn(), toolFailed, track: vi.fn() },
    '../../lib/strings': strings,
    '../../lib/tool-dom': toolDom,
    '../../lib/bitrate': bitrate,
    '../../lib/encode': {
      ...encodeLib, probe, encode, saveBlob,
      encodeDetailed: async (file: File, options: Record<string, unknown>) => ({ blob: await encode(file, options), copiedVideo: true }),
      encodableCodec: async () => 'avc',
    },
  };
  const script = source(tool).match(/<script>([\s\S]*)<\/script>/)![1];
  const js = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', js)((name: string) => {
    if (!(name in modules)) throw new Error(`no fake for ${name}`);
    return modules[name];
  }, {});

  return {
    el, encode, toolFailed, saveBlob, readable,
    pick: (file: File) => el('drop').fire('drop', { dataTransfer: { files: [file] } }),
    run: () => el(RUN[tool]).fire('click'),
  };
}

const video = (name: string) => new File(['film'], name, { type: 'video/mp4' });

afterEach(() => vi.unstubAllGlobals());

describe.each(TOOLS)('%s: the picked file', (tool) => {
  it('is encoded from a copy, not from the original Android may withdraw', async () => {
    const page = start(tool);
    page.pick(video('a.mp4'));
    await settle();
    page.run();
    await settle();
    expect(page.toolFailed).not.toHaveBeenCalled();
    expect(page.encode).toHaveBeenCalled();
    expect(page.readable(page.encode.mock.calls[0][0])).toBe(true);
  });
  it('keeps its copy while it encodes, whatever is dropped meanwhile', async () => {
    const page = start(tool);
    page.pick(video('a.mp4'));
    await settle();
    const encoding = deferred<Blob>();
    page.encode.mockReturnValueOnce(encoding.promise);
    page.run();
    page.pick(video('b.mp4'));
    await settle();
    expect(page.encode.mock.calls[0][0].name).toBe('a.mp4');
    expect(page.readable(page.encode.mock.calls[0][0])).toBe(true);
    encoding.resolve(new Blob(['out']));
    await settle();
  });
});
