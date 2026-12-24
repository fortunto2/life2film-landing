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
function start(tool: Tool, { lang = 'en' as Lang, probe = async (_file: File): Promise<object> => PROBE, decodes = true } = {}) {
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
      encodableCodec: async (container: string) => (container === 'webm' ? 'vp9' : 'avc'),
      loadMediabunny: async () => ({
        Input: class { getPrimaryVideoTrack = async () => ({ canDecode: async () => decodes }); }, BlobSource: class {}, ALL_FORMATS: [],
      }),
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

describe('VideoConverter: what happens to the picture', () => {
  /** Open a file with `videoCodec`, choose the output, press Convert. */
  async function convert(videoCodec: string, container: string, { decodes = true, resolution = '0', fail = false } = {}) {
    const page = start('VideoConverter', { probe: async () => ({ ...PROBE, videoCodec }), decodes });
    page.el('container').value = container;
    page.el('resolution').value = resolution;
    if (fail) page.encode.mockRejectedValueOnce(new Error('Decoding error.'));
    page.pick(video('IMG_1.MOV'));
    await settle();
    const before = page.el('support').textContent;
    page.run();
    await settle();
    expect(page.toolFailed).not.toHaveBeenCalled();
    expect(page.saveBlob).toHaveBeenCalledTimes(1);
    return { forced: page.encode.mock.calls.map(([, options]) => options.forceTranscode === true), before, after: page.el('support').textContent };
  }
  it('an iPhone HEVC film becomes H.264 in an MP4, and the note says so', async () => {
    expect(await convert('hevc', 'mp4')).toMatchObject({ forced: [true], before: 'Your browser will encode this as AVC.' });
  });
  it('without an HEVC decoder it is copied, and the note says it stays HEVC', async () => {
    const { forced, before } = await convert('hevc', 'mp4', { decodes: false });
    expect(forced).toEqual([false]);
    expect(before).toMatch(/stays HEVC/);
  });
  it('a decoder that dies on the film still leaves a copy, and the note changes', async () => {
    const { forced, after } = await convert('hevc', 'mp4', { fail: true });
    expect(forced).toEqual([true, false]);
    expect(after).toMatch(/stays HEVC/);
  });
  it('what the container takes as it is stays a copy: HEVC in MOV, H.264 in MP4', async () => {
    expect(await convert('hevc', 'mov')).toMatchObject({ forced: [false], before: expect.stringMatching(/copied as it is \(HEVC\)/) });
    expect(await convert('avc', 'mp4')).toMatchObject({ forced: [false], before: expect.stringMatching(/copied as it is \(AVC\)/) });
  });
  it('a new size or a foreign codec is an encode', async () => {
    expect((await convert('avc', 'mp4', { resolution: '1280' })).before).toBe('Your browser will encode this as AVC.');
    expect((await convert('hevc', 'webm')).before).toBe('Your browser will encode this as VP9.');
  });
});
