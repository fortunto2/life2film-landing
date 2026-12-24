import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lang } from '../i18n';
import * as bitrate from '../lib/bitrate';
import * as encodeLib from '../lib/encode';
import * as strings from '../lib/strings';
import * as toolDom from '../lib/tool-dom';
import { TOOLS as ENGLISH } from '../lib/tools';
import { TRANSLATIONS } from '../lib/tools/index';
import { STATUS } from '../lib/tools-i18n';

/**
 * The four cutting tools' own client scripts, run against a fake page: the script inside the .astro
 * file is compiled and handed fakes for the shell, the encoder and the DOM. What is tested is the
 * code that ships, not a copy of its logic.
 */
const TOOLS = ['VideoTrimmer', 'VideoCompressor', 'VideoConverter', 'VideoToMp3'] as const;
type Tool = (typeof TOOLS)[number];
const LANGS = Object.keys(STATUS) as Lang[];
const RUN: Record<Tool, string> = { VideoTrimmer: 'save', VideoCompressor: 'run', VideoConverter: 'run', VideoToMp3: 'run' };

/** What the page's selects and boxes hold before anyone touches them. */
const DEFAULTS: Record<Tool, Record<string, string>> = {
  VideoTrimmer: { mode: 'copy', preset: String(10 * 1024 ** 2), customSize: '10', container: 'mp4' },
  VideoCompressor: { preset: String(10 * 1024 ** 2), customSize: '10', sizeResolution: '0', resolution: '1280', quality: 'medium' },
  VideoConverter: { container: 'mp4', resolution: '0' },
  VideoToMp3: { container: 'mp3', bitrate: '192000' },
};

const source = (tool: Tool) => readFileSync(`src/components/tools/${tool}.astro`, 'utf8');

/** The component's WORDS table: a plain object literal in its frontmatter. */
const wordsOf = (tool: Tool): Record<Lang, Record<string, string>> => {
  const literal = source(tool).match(/const WORDS = (\{[\s\S]*?\n\}) satisfies/)?.[1];
  if (!literal) throw new Error(`${tool} has no WORDS table`);
  return new Function(`return ${literal}`)();
};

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
  el('words').dataset.words = JSON.stringify(wordsOf(tool)[lang]);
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
    /** Everything the script has put on the page, tags stripped. */
    shown: () => Object.values(nodes).map((n) => `${n.textContent}\n${n.innerHTML.replace(/<[^>]+>/g, ' ')}`).join('\n'),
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

describe.each(TOOLS)('%s: a second pick', (tool) => {
  /** Pick a.mp4 (a minute long), then b.mp4 (two), and let b open first. */
  async function overtaken() {
    const first = deferred<object>();
    const page = start(tool, { probe: async (file) => (file.name === 'a.mp4' ? first.promise : { ...PROBE, duration: 120 }) });
    page.pick(video('a.mp4'));
    await settle();
    page.pick(video('b.mp4'));
    await settle();
    return { page, first };
  }
  it('wins over a first one that opens later', async () => {
    const { page, first } = await overtaken();
    first.resolve(PROBE);
    await settle();
    expect(page.el('facts').innerHTML).toContain('2:00.0');
    page.run();
    await settle();
    expect(page.encode.mock.calls[0][0].name).toBe('b.mp4');
  });
  it('is not told that the first one could not be read', async () => {
    const { page, first } = await overtaken();
    first.reject(new Error('Unknown format.'));
    await settle();
    expect(page.toolFailed).not.toHaveBeenCalled();
    expect(page.el('status').hidden).toBe(true);
  });
  it('made while the first is encoding does not take over its failure', async () => {
    const page = start(tool);
    const encoding = deferred<Blob>();
    page.encode.mockReturnValueOnce(encoding.promise);
    page.pick(video('a.mp4'));
    await settle();
    page.run();
    page.pick(video('b.mp4'));
    await settle();
    encoding.reject(new Error('Boom'));
    await settle();
    expect(page.toolFailed.mock.calls.map(([stage, , file]) => [stage, file.name])).toEqual([['run', 'a.mp4']]);
  });
});

describe('VideoTrimmer', () => {
  it('reports the length it cut, not that of a file picked meanwhile', async () => {
    const page = start('VideoTrimmer', { probe: async (file) => ({ ...PROBE, duration: file.name === 'a.mp4' ? 60 : 120 }) });
    page.el('mode').value = 'reencode';
    const encoding = deferred<Blob>();
    page.encode.mockReturnValueOnce(encoding.promise);
    page.pick(video('a.mp4'));
    await settle();
    page.run();
    page.pick(video('b.mp4'));
    await settle();
    encoding.resolve(new Blob(['out']));
    await settle();
    expect(page.saveBlob.mock.calls[0][1]).toBe('a-trimmed.mp4');
    expect(page.el('statusText').textContent).toBe('Saved — 3 B, 60.0s.');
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

/** Latin words a translated page may show: formats, codecs, units, services. */
const NAMES = /\b(?:MP3|MP4|MOV|WebM|WAV|OGG|QuickTime|HEVC|AVC|VP9|H\.264|ProRes|Chrome|Edge|Discord|Nitro|Basic|WhatsApp|avc|aac|hevc|KB|MB|GB|kbps|px|p)\b/g;
const latin = (text: string) => (text.replace(NAMES, ' ').match(/[A-Za-z]{2,}/g) ?? []);

describe.each(TOOLS)('%s: its words', (tool) => {
  it('has every word in every language', () => {
    const words = wordsOf(tool);
    expect(Object.keys(words).sort()).toEqual([...LANGS].sort());
    for (const lang of LANGS) {
      expect(Object.keys(words[lang]), lang).toEqual(Object.keys(words.en));
      for (const [key, text] of Object.entries(words[lang])) {
        const slots = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort();
        expect(text.trim(), `${lang} ${key}`).not.toBe('');
        expect(slots(text), `${lang} ${key}`).toEqual(slots(words.en[key]));
      }
    }
  });
  it('writes no control in English into the markup', () => {
    const markup = source(tool).split(/^---$/m)[2].replace(/<(style|script)>[\s\S]*?<\/\1>/g, '');
    const text = (markup.match(/>[^<>]+</g) ?? []).map((piece: string) => piece.replace(/\{[^}]*\}/g, ''));
    const labels = markup.match(/aria-label="[^"]*"/g) ?? [];
    expect([...text.flatMap(latin), ...labels]).toEqual([]);
  });
  it('shows a Russian and an Arabic visitor nothing in English, from the pick to the saved file', async () => {
    const FILES = [
      PROBE,
      { ...PROBE, size: 300_000 }, // far below what its resolution needs, and below every preset
      { ...PROBE, duration: 36_000 }, // ten hours do not fit any preset
      { ...PROBE, width: 0, height: 0, videoCodec: null, size: 300_000 }, // sound only
    ];
    // What the trimmer says about copying waits for the owner (item 15): only its other modes are read here.
    const modes = tool === 'VideoTrimmer' ? ['reencode', 'size'] : [''];
    for (const lang of ['ru', 'ar'] as const) for (const mode of modes) for (const probed of FILES) {
      const page = start(tool, { lang, probe: async () => probed });
      page.el('mode').value = mode;
      page.pick(video('a.mp4'));
      await settle();
      page.el('mode').fire('change');
      expect(latin(page.shown()), lang).toEqual([]);
      page.run();
      await settle();
      if (tool === 'VideoCompressor') page.el('save').fire('click');
      expect(page.saveBlob, lang).toHaveBeenCalled();
      expect(latin(page.shown()), lang).toEqual([]);
    }
  });
});

describe('the buttons a FAQ names', () => {
  const SLUGS = { 'video-trimmer': 'VideoTrimmer', 'video-compressor': 'VideoCompressor', 'video-converter': 'VideoConverter', 'video-to-mp3': 'VideoToMp3' } as const;
  it.each(LANGS)('exist on the %s page under that name', (lang) => {
    const missing = Object.entries(SLUGS).flatMap(([slug, tool]) => {
      const faq = (lang === 'en' ? ENGLISH.find((t) => t.slug === slug)?.faq : TRANSLATIONS[lang]?.[slug]?.faq) ?? [];
      expect(faq.length).toBeGreaterThan(0);
      // English writes the label's dash as a colon.
      const labels = Object.values(wordsOf(tool)[lang]).map((label) => (lang === 'en' ? label.replace(' — ', ': ') : label).toLowerCase());
      return faq.flatMap(({ a }) => [...a.matchAll(/"([^"]+)"|«([^»]+)»/g)].map((m) => m[1] ?? m[2]))
        .filter((quote) => !labels.some((label) => label.includes(quote.toLowerCase())))
        .map((quote) => `${slug}: ${quote}`);
    });
    expect(missing).toEqual([]);
  });
});

it('the size presets still hold the two words the tools translate', () => {
  for (const word of ['Custom…', 'email']) expect(bitrate.presetOptions().split(word)).toHaveLength(2);
});
