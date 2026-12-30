import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as subtitlesLib from './subtitles';
import { captionPx, cueAt, decodeSubtitles, drawCue, parseCues, wrap } from './subtitles';
import { TOOLS } from './tools';
import { TRANSLATIONS } from './tools/index';
import * as encode from './encode';
import * as strings from './strings';
import * as toolDom from './tool-dom';
import * as handoff from './page/handoff';
import * as timeLeft from './page/time-left';
import * as transcribeLib from './transcribe';
import { SPEECH_LANGUAGES, speechLanguage } from './transcribe';

const SRT = `1
00:00:01,000 --> 00:00:02,500
Hello <i>there</i>

2
00:00:03,000 --> 00:00:04,000
{\\an8}Second line
two
`;

const VTT = `WEBVTT

00:01.000 --> 00:02.500 align:start
Hello

NOTE a comment

1:00:00.000 --> 1:00:01.000
An hour in
`;

describe('parseCues', () => {
  it('reads SRT with commas, strips tags, keeps line breaks', () => {
    expect(parseCues(SRT)).toEqual([
      { start: 1, end: 2.5, text: 'Hello there' },
      { start: 3, end: 4, text: 'Second line\ntwo' },
    ]);
  });
  it('reads WebVTT with dots, short stamps, settings and hours; skips notes', () => {
    expect(parseCues(VTT)).toEqual([
      { start: 1, end: 2.5, text: 'Hello' },
      { start: 3600, end: 3601, text: 'An hour in' },
    ]);
  });
  it('tolerates CRLF and a BOM', () => {
    expect(parseCues('﻿1\r\n00:00:00,500 --> 00:00:01,000\r\nHi\r\n')).toEqual([{ start: 0.5, end: 1, text: 'Hi' }]);
  });
  it('drops cues whose end is not after the start', () => {
    expect(parseCues('00:00:02,000 --> 00:00:01,000\nBackwards')).toEqual([]);
  });
});

describe('cueAt', () => {
  const cues = parseCues(SRT);
  it('finds the cue on screen and nothing in the gaps', () => {
    expect(cueAt(cues, 0.5)).toBeNull();
    expect(cueAt(cues, 1)?.text).toBe('Hello there');
    expect(cueAt(cues, 2.49)?.text).toBe('Hello there');
    expect(cueAt(cues, 2.6)).toBeNull();
    expect(cueAt(cues, 3.5)?.text).toBe('Second line\ntwo');
    expect(cueAt(cues, 4)).toBeNull();
  });
});

describe('drawCue', () => {
  /** Every letter as wide as the text is high, the way Chinese and Japanese are. */
  const drawn = (text: string, position: 'bottom' | 'top' | 'middle') => {
    const lines: Array<{ top: number; bottom: number; width: number; px: number }> = [];
    const ctx = { font: '', measureText: (s: string) => ({ width: s.length * px() }), strokeText() {}, fillText(s: string, _x: number, y: number) { lines.push({ top: y - px() / 2, bottom: y + px() / 2, width: s.length * px(), px: px() }); } };
    const px = () => Number(/([\d.]+)px/.exec(ctx.font)![1]);
    drawCue(ctx as unknown as CanvasRenderingContext2D, text, 1000, 1000, { size: 'l', position });
    return lines;
  };
  it.each(['bottom', 'top', 'middle'] as const)('a caption of many long lines is made smaller until all of it is in the picture: %s', (position) => {
    const lines = drawn(Array(6).fill('字'.repeat(12)).join('\n'), position);
    expect(Math.min(...lines.map((l) => l.top))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...lines.map((l) => l.bottom))).toBeLessThanOrEqual(1000);
    expect(Math.max(...lines.map((l) => l.width))).toBeLessThanOrEqual(900);
    expect(lines[0].px).toBeGreaterThan(50);
  });
  it('one that fits keeps its size', () => {
    expect(drawn(Array(9).fill('ab').join('\n'), 'bottom').map((l) => l.px)).toEqual(Array(9).fill(80));
  });
});

describe('wrap', () => {
  const measure = (s: string) => s.length;
  it('breaks on words at the width and keeps explicit breaks', () => {
    expect(wrap('one two three four', 9, measure)).toEqual(['one two', 'three', 'four']);
    expect(wrap('a\nb c', 10, measure)).toEqual(['a', 'b c']);
  });
  it('cuts a word wider than the picture instead of drawing it past both sides', () => {
    expect(wrap('supercalifragilistic', 5, measure).join('')).toBe('supercalifragilistic');
    for (const text of ['今日はとても天気がいいので公園に行きましょう', 'วันนี้อากาศดีมากเราไปสวนสาธารณะกันเถอะ', 'an 今日はとても天気がいい day']) {
      const lines = wrap(text, 8, measure);
      expect(lines.every((l) => l.length <= 8)).toBe(true);
      expect(lines.join('').replace(/ /g, '')).toBe(text.replace(/ /g, ''));
      // a vowel sign never starts a line without its letter
      expect(lines.some((l) => /^\p{M}/u.test(l))).toBe(false);
    }
  });
});

describe('captionPx', () => {
  it('draws short-video captions big: 11% of the short side (79 px on 720p), above large', () => {
    expect(captionPx(1280, 720, 'xl')).toBe(79);
    expect(captionPx(1280, 720, 'l')).toBe(58);
    expect(captionPx(720, 1280, 'xl')).toBeGreaterThan(captionPx(720, 1280, 'l'));
  });
});

describe('one speech model per size for the whole site', () => {
  // Two repos for subtitles and captions meant two downloads (tester, 7 Dec 2026).
  it('both tools load the timestamped export', async () => {
    const { MODELS } = await import('./transcribe');
    expect(MODELS.base).toMatch(/_timestamped$/);
    expect(MODELS.small).toMatch(/_timestamped$/);
  });
  it('half-precision weights where the GPU has f16 shaders, q8 on the CPU', async () => {
    const { gpuDtype } = await import('./transcribe');
    const gpu = (f16: boolean) => ({ features: { has: (f: string) => f16 && f === 'shader-f16' } });
    expect(gpuDtype(gpu(true))).toEqual({ encoder_model: 'fp16', decoder_model_merged: 'q4f16' });
    expect(gpuDtype(gpu(false))).toEqual({ encoder_model: 'fp32', decoder_model_merged: 'q4' });
    expect(gpuDtype(null)).toBe('q8');
  });
});

/**
 * The client scripts of Auto Subtitles, Short Captions and Burn Subtitles, run as they are written in
 * the components: the script and the words are read out of the .astro file, the page is plain objects
 * (vitest has no DOM), and only the edges are stubbed (the speech model, the encoder, analytics).
 */

/** Calls the stubbed speech model got: the options of each transcription. */
const asr = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[] }));
vi.mock('./audio-io', () => ({ decodeAnyAudio: async () => ({ duration: 1 }) }));
vi.mock('./encode', async (actual) => ({ ...(await actual<typeof encode>()), loadMediabunny: vi.fn(), encodableCodec: vi.fn() }));
vi.mock('./cdn-pins', () => ({
  TRANSFORMERS_URL: `data:text/javascript,${encodeURIComponent('export const pipeline = (...a) => globalThis.fakePipeline(...a);')}`,
}));

const PAGE_LANGS = ['en', 'ru', 'es', 'pt', 'id', 'tr', 'ar'];

class FakeElement {
  hidden = false;
  disabled = false;
  value = '';
  files: File[] = [];
  textContent = '';
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  children: FakeElement[] = [];
  classList = { add() {}, remove() {}, toggle() {} };
  #listeners: Record<string, ((e: unknown) => void)[]> = {};
  addEventListener(type: string, fn: (e: unknown) => void) { (this.#listeners[type] ??= []).push(fn); }
  replaceChildren(...nodes: FakeElement[]) { this.children = nodes; }
  fire(type: string, event: object = {}) { for (const fn of this.#listeners[type] ?? []) fn({ target: this, preventDefault() {}, ...event }); }
}

/** The language list as the page renders it: the page's own language is the default option. */
class LanguageSelect extends FakeElement {
  constructor(private preset: string) { super(); this.value = preset; }
  get selectedOptions() { return [{ defaultSelected: this.value === this.preset }]; }
}

const compile = (code: string) => ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

interface Page { lang?: string; browser?: string[]; modules?: Record<string, object>; before?: (el: (id: string) => FakeElement) => void }

function openPage(component: string, { lang = 'en', browser = [], modules = {}, before }: Page = {}) {
  const source = readFileSync(`src/components/tools/${component}.astro`, 'utf8');
  const table = source.match(/const WORDS[^=]*= (\{[\s\S]*?\n\});/)![1];
  const words = (new Function(`return ${table}`)() as Record<string, Record<string, string>>)[lang];
  const nodes = new Map<string, FakeElement>();
  const el = (id: string) => {
    if (!nodes.has(id)) nodes.set(id, id === 'language' ? new LanguageSelect(lang) : new FakeElement());
    return nodes.get(id)!;
  };
  el('words').dataset.words = JSON.stringify(words);
  el('i18n').dataset.strings = JSON.stringify({ working: 'Working {n}%' });
  el('model').value = 'base';
  el('per').value = '3';
  vi.stubGlobal('document', { documentElement: { lang }, getElementById: el, createElement: () => new FakeElement() });
  vi.stubGlobal('navigator', { languages: browser });
  before?.(el);

  const track = { fileChosen: vi.fn(), toolFailed: vi.fn(), track: vi.fn() };
  const shell = {
    mountTool: vi.fn(),
    messageOf: String,
    newPick: (() => { let n = 0; return () => `pick-${++n}`; })(),
    keepReadable: vi.fn(async (files: File[], _pick: string, _keep?: string[]) => files),
    ...modules['superduper-tools/shell'],
  };
  const known: Record<string, object> = {
    '../../lib/track': track,
    '../../lib/strings': strings,
    '../../lib/tool-dom': toolDom,
    '../../lib/failure-text': { explainFailure: () => null },
    '../../lib/encode': { saveBlob: vi.fn(), formatBytes: String, preciseClock: String },
    '../../lib/transcribe': transcribeLib,
    '../../lib/page/time-left': timeLeft,
    '../../lib/page/handoff': handoff,
    '../../lib/decode/clip-still': { clipStill: vi.fn(async () => ({ canvas: null, seconds: NaN, later: false })) },
    ...modules,
    'superduper-tools/shell': shell,
  };
  const load = (name: string) => { if (!known[name]) throw new Error(`${component} imports ${name}: give the page a stub`); return known[name]; };
  new Function('require', 'exports', compile(source.match(/<script>([\s\S]*)<\/script>/)![1]))(load, {});
  return { el, words, track, shell, status: () => el('statusText').textContent };
}

const clip = (name = 'clip.mp4') => new File(['x'], name, { type: 'video/mp4' });
const pick = (input: FakeElement, ...files: File[]) => { input.files = files; input.fire('change'); };

beforeEach(() => {
  asr.calls.length = 0;
  vi.stubGlobal('fakePipeline', async () => async (_audio: Float32Array, options: Record<string, unknown>) => {
    asr.calls.push(options);
    return { text: 'hi', chunks: [{ timestamp: [0, 1], text: 'hi' }] };
  });
  vi.stubGlobal('AudioContext', class { close() {} });
  vi.stubGlobal('OfflineAudioContext', class {
    createBufferSource() { return { connect() {}, start() {} }; }
    async startRendering() { return { getChannelData: () => new Float32Array(16_000) }; }
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('the spoken language', () => {
  // Without `language` transformers.js transcribes as English, whatever was said (24 Dec 2026).
  it.each(PAGE_LANGS)('Auto Subtitles on a %s page tells the speech model that language', async (lang) => {
    const page = openPage('AutoSubtitles', { lang });
    pick(page.el('file'), clip());
    page.el('run').fire('click');
    await vi.waitFor(() => expect(asr.calls).toHaveLength(1));
    expect(asr.calls[0].language).toBe(lang);
  });
  it.each(PAGE_LANGS)('Short Captions on a %s page tells the speech model that language', async (lang) => {
    const page = openPage('ShortCaptions', { lang, modules: { '../../lib/subtitles': { burnSubtitles: async () => ({ blob: new Blob(['x']) }) } } });
    await page.shell.mountTool.mock.calls[0][0].run({ file: clip(), status: () => {} });
    expect(asr.calls[0].language).toBe(lang);
  });
  it.each(['AutoSubtitles', 'ShortCaptions'])('%s offers no «detect» entry', (component) => {
    const source = readFileSync(`src/components/tools/${component}.astro`, 'utf8');
    expect(source.match(/<select id="language">[\s\S]*?<\/select>/)![0]).not.toMatch(/value=""|words\./);
  });
  it('on the English page the browser decides, on a translated page the page does', () => {
    expect(speechLanguage('en', ['ru-RU', 'en-US'])).toBe('ru');
    expect(speechLanguage('en', ['zh-Hant-TW'])).toBe('zh');
    expect(speechLanguage('en', ['nl', 'de-AT'])).toBe('de');
    expect(speechLanguage('en', ['nl'])).toBe('en');
    expect(speechLanguage('en', [])).toBe('en');
    expect(speechLanguage('tr', ['en-US'])).toBe('tr');
  });
  it.each(['AutoSubtitles', 'ShortCaptions'])('%s preselects the browser language, and one chosen before the script loaded stays', (component) => {
    const modules = { '../../lib/subtitles': subtitlesLib };
    expect(openPage(component, { browser: ['ru'], modules }).el('language').value).toBe('ru');
    const page = openPage(component, { browser: ['ru'], modules, before: (el) => { el('language').value = 'fr'; } });
    expect(page.el('language').value).toBe('fr');
  });
  it('the feature lists state the number of languages the list has, in every language', () => {
    for (const slug of ['auto-subtitles', 'tiktok-captions']) {
      const lists = [TOOLS.find((t) => t.slug === slug)!.featureList, ...Object.values(TRANSLATIONS).map((t) => t?.[slug]?.featureList)].filter((l) => !!l);
      expect(lists).toHaveLength(PAGE_LANGS.length);
      for (const list of lists) {
        expect(list.filter((line) => new RegExp(`(^|\\D)${SPEECH_LANGUAGES.length}\\D`).test(line)), list.join('\n')).toHaveLength(1);
        expect(list.join('\n')).not.toMatch(/\b99\b/);
      }
    }
  });
});

describe('a file the phone withdraws after the pick', () => {
  // Android Chrome: minutes after the pick the original cannot be read, a copy in OPFS can.
  const isCopy = (f: File) => f.name.startsWith('copy of ');
  const keeping = () => ({ keepReadable: vi.fn(async ([f]: File[], _pick: string, _keep?: string[]) => [new File(['x'], `copy of ${f.name}`)]) });
  const srt = () => new File([SRT], 'a.srt');

  it('Auto Subtitles transcribes the copy, and a pick made meanwhile spares it', async () => {
    let finish!: (v: object) => void;
    const transcribe = vi.fn((_file: File) => new Promise((resolve) => { finish = resolve; }));
    const page = openPage('AutoSubtitles', { modules: { 'superduper-tools/shell': keeping(), '../../lib/transcribe': { ...transcribeLib, transcribe } } });
    pick(page.el('file'), clip('a.mp4'));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(transcribe).toHaveBeenCalledOnce());
    expect(transcribe.mock.calls[0][0].name).toBe('copy of a.mp4');
    pick(page.el('file'), clip('b.mp4'));
    expect(page.shell.keepReadable.mock.calls.map((c) => [c[1], c[2]])).toEqual([['pick-1', []], ['pick-2', ['pick-1']]]);
    finish({ cues: [], duration: 1, device: 'wasm' });
    await vi.waitFor(() => expect(page.el('run').disabled).toBe(false));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(transcribe).toHaveBeenCalledTimes(2));
    expect(transcribe.mock.calls[1][0].name).toBe('copy of b.mp4');
  });
  it('Burn Subtitles renders the copy, and a pick made meanwhile spares it', async () => {
    let finish!: (v: object) => void;
    const burnSubtitles = vi.fn((_file: File) => new Promise((resolve) => { finish = resolve; }));
    const saveBlob = vi.fn();
    const page = openPage('BurnSubtitles', { modules: {
      'superduper-tools/shell': keeping(),
      '../../lib/subtitles': { ...subtitlesLib, burnSubtitles },
      '../../lib/encode': { formatBytes: String },
      '../../lib/tool-dom': { ...toolDom, saveResult: saveBlob },
    } });
    pick(page.el('file'), clip('a.mp4'), srt());
    await vi.waitFor(() => expect(page.el('facts').children).toHaveLength(3)); // video, subtitles, their first line
    page.el('run').fire('click');
    await vi.waitFor(() => expect(burnSubtitles).toHaveBeenCalledOnce());
    expect(isCopy(burnSubtitles.mock.calls[0][0])).toBe(true);
    pick(page.el('file'), clip('b.mp4'));
    expect(page.shell.keepReadable.mock.calls.map((c) => [c[1], c[2]])).toEqual([['pick-1', []], ['pick-2', ['pick-1']]]);
    finish({ blob: new Blob(['x']), shown: 1 });
    // …and the saved file is named after the video that was burned, not after the one picked meanwhile.
    await vi.waitFor(() => expect(saveBlob).toHaveBeenCalledOnce());
    expect(saveBlob.mock.calls[0][1]).toBe('copy of a-subtitled.mp4');
  });
  it.each(['AutoSubtitles', 'BurnSubtitles'])('%s: a slow copy of an earlier pick does not replace the latest one', async (component) => {
    const copied: Record<string, () => void> = {};
    const keepReadable = vi.fn(([f]: File[]) => new Promise<File[]>((resolve) => { copied[f.name] = () => resolve([new File(['x'], `copy of ${f.name}`)]); }));
    const work = vi.fn((_file: File) => new Promise(() => {}));
    const page = openPage(component, { modules: {
      'superduper-tools/shell': { keepReadable },
      '../../lib/transcribe': { ...transcribeLib, transcribe: work },
      '../../lib/subtitles': { ...subtitlesLib, burnSubtitles: work },
    } });
    if (component === 'BurnSubtitles') {
      pick(page.el('subs'), srt());
      await vi.waitFor(() => expect(page.el('facts').children).toHaveLength(2)); // subtitles, their first line
    }
    pick(page.el('file'), clip('a.mp4'));
    pick(page.el('file'), clip('b.mp4'));
    copied['b.mp4']();
    copied['a.mp4']();
    page.el('run').fire('click');
    await vi.waitFor(() => expect(work).toHaveBeenCalledOnce());
    expect(work.mock.calls[0][0].name).toBe('copy of b.mp4');
  });
});

describe('Burn Subtitles without a usable subtitle file', () => {
  // 21 days to 27 Dec 2026: 10 phones pressed «Burn in», 1 saved; the refusal sent no event.
  const open = (lang = 'en') => {
    const burnSubtitles = vi.fn(async () => ({ blob: new Blob(['x']), shown: 1 }));
    return { burnSubtitles, ...openPage('BurnSubtitles', { lang, modules: { '../../lib/subtitles': { ...subtitlesLib, burnSubtitles } } }) };
  };
  it('burns the file picked last, though an earlier one is read after it, and waits for it', async () => {
    const page = open();
    const slow = (text: string, name: string) => {
      const f = new File([text], name);
      let go!: () => void;
      const gate = new Promise<void>((r) => { go = r; });
      f.arrayBuffer = async () => { await gate; return new TextEncoder().encode(text).buffer as ArrayBuffer; };
      return { f, go };
    };
    const a = slow(SRT.replace(/[a-zа-я]+/i, 'first'), 'a.srt'), b = slow('1\n00:00:00,000 --> 00:00:01,000\nsecond\n', 'b.srt');
    pick(page.el('file'), clip());
    pick(page.el('subs'), a.f);
    pick(page.el('subs'), b.f);
    page.el('run').fire('click');
    b.go();
    await new Promise((r) => setTimeout(r));
    a.go();
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    expect((page.burnSubtitles.mock.calls as unknown as [File, { text: string }[]][])[0][1].map((c) => c.text)).toEqual(['second']);
  });
  it('a press that waited for a file with no subtitles does not burn the earlier ones; the next press does', async () => {
    const page = open();
    pick(page.el('file'), clip());
    pick(page.el('subs'), new File([SRT], 'a.srt'));
    await vi.waitFor(() => expect(page.el('makeSubs').hidden).toBe(true));
    pick(page.el('subs'), new File(['nothing here'], 'b.srt'));
    page.el('run').fire('click');
    await new Promise((r) => setTimeout(r, 20));
    expect(page.burnSubtitles).not.toHaveBeenCalled();
    expect(page.status()).toContain('b.srt');
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
  });
  it('a file refused while a film was burned is told at the next press, not passed over', async () => {
    const page = open();
    let done!: () => void;
    page.burnSubtitles.mockImplementationOnce(() => new Promise((r) => { done = () => r({ blob: new Blob(['x']), shown: 1 }); }));
    pick(page.el('file'), clip());
    pick(page.el('subs'), new File([SRT], 'a.srt'));
    await vi.waitFor(() => expect(page.el('makeSubs').hidden).toBe(true));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    pick(page.el('subs'), new File(['nothing here'], 'b.srt'));
    await new Promise((r) => setTimeout(r, 20));
    done();
    await new Promise((r) => setTimeout(r, 20));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.status()).toContain('b.srt'));
    expect(page.burnSubtitles).toHaveBeenCalledTimes(1);
  });
  it('and picking another film does not take that refusal away unread', async () => {
    const page = open();
    let done!: () => void;
    page.burnSubtitles.mockImplementationOnce(() => new Promise((r) => { done = () => r({ blob: new Blob(['x']), shown: 1 }); }));
    pick(page.el('file'), clip());
    pick(page.el('subs'), new File([SRT], 'a.srt'));
    await vi.waitFor(() => expect(page.el('makeSubs').hidden).toBe(true));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    pick(page.el('subs'), new File(['nothing here'], 'b.srt'));
    await new Promise((r) => setTimeout(r, 20));
    done();
    await new Promise((r) => setTimeout(r, 20));
    pick(page.el('file'), clip());
    await vi.waitFor(() => expect(page.status()).toContain('b.srt'));
  });
  it('a stray file dropped beside the subtitles does not take them away, and is named', async () => {
    const page = open();
    page.el('drop').fire('drop', { dataTransfer: { files: [clip(), new File([SRT], 'captions.srt'), new File(['nothing here'], 'notes.txt')] } });
    await vi.waitFor(() => expect(page.status()).toContain('notes.txt'));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    expect((page.burnSubtitles.mock.calls as unknown as [File, { text: string }[]][])[0][1].length).toBeGreaterThan(0);
  });
  it('a drop of two subtitle files does not come back over a later pick', async () => {
    const page = open();
    const cue = (text: string) => `1\n00:00:00,000 --> 00:00:01,000\n${text}\n`;
    const late = (name: string) => {
      const f = new File([cue(name)], `${name}.srt`);
      f.arrayBuffer = async () => { await new Promise((r) => setTimeout(r, 5)); return new TextEncoder().encode(cue(name)).buffer as ArrayBuffer; };
      return f;
    };
    pick(page.el('file'), clip());
    page.el('drop').fire('drop', { dataTransfer: { files: [late('one'), late('two')] } });
    pick(page.el('subs'), new File([cue('three')], 'three.srt'));
    await new Promise((r) => setTimeout(r, 30));
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    expect((page.burnSubtitles.mock.calls as unknown as [File, { text: string }[]][])[0][1].map((c) => c.text)).toEqual(['three']);
  });
  it('a video picked while the subtitles of an earlier drop are read stays', async () => {
    const page = open();
    const subs = new File([SRT], 'a.srt');
    let go!: () => void;
    const gate = new Promise<void>((r) => { go = r; });
    subs.arrayBuffer = async () => { await gate; return new TextEncoder().encode(SRT).buffer as ArrayBuffer; };
    page.el('drop').fire('drop', { dataTransfer: { files: [subs, new File(['v'], 'A.mp4', { type: 'video/mp4' })] } });
    pick(page.el('file'), new File(['v'], 'B.mp4', { type: 'video/mp4' }));
    page.el('run').fire('click');
    go();
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledTimes(1));
    expect((page.burnSubtitles.mock.calls as unknown as [File][])[0][0].name).toBe('B.mp4');
  });
  it.each(PAGE_LANGS)('a %s page asks for the file, offers to make one, and counts the refused press', async (lang) => {
    const page = open(lang);
    pick(page.el('file'), clip());
    await vi.waitFor(() => expect(page.status()).toBe(page.words.needSubs));
    expect(page.el('makeSubs').hidden).toBe(false);
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.track.toolFailed).toHaveBeenCalledWith('run', new Error('no subtitle file chosen')));
    expect(page.burnSubtitles).not.toHaveBeenCalled();
    pick(page.el('subs'), new File([SRT], 'a.srt'));
    await vi.waitFor(() => expect(page.el('makeSubs').hidden).toBe(true));
    expect(page.el('status').hidden).toBe(true);
  });
  it('takes subtitles under any name, as phones hand them over', async () => {
    for (const name of ['a.txt', 'document', 'a.srt.bin']) {
      const page = open();
      pick(page.el('file'), clip());
      pick(page.el('subs'), new File([SRT], name));
      await vi.waitFor(() => expect(page.el('facts').children).toHaveLength(3));
      page.el('run').fire('click');
      await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledOnce());
    }
  });
  it('names a file with no subtitles in it, and keeps the good one picked before', async () => {
    const page = open();
    pick(page.el('file'), clip(), new File([SRT], 'a.srt'));
    await vi.waitFor(() => expect(page.el('facts').children).toHaveLength(3));
    pick(page.el('subs'), new File(['[Events]'], 'b.ass'));
    await vi.waitFor(() => expect(page.status()).toContain('b.ass'));
    expect(page.track.toolFailed.mock.calls[0][1].message).toMatch(/\(\.ass\)/);
    page.el('run').fire('click');
    await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledOnce());
  });
  it('has no accept list on the subtitle input', () => {
    expect(readFileSync('src/components/tools/BurnSubtitles.astro', 'utf8')).toMatch(/<input type="file" id="subs" class="sr-only" \/>/);
  });
});

describe('from Auto Subtitles to Burn Subtitles', () => {
  it('the subtitles come along, once', async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
    const auto = openPage('AutoSubtitles');
    pick(auto.el('file'), clip('talk.mp4'));
    auto.el('run').fire('click');
    await vi.waitFor(() => expect(auto.el('text').value).toBe('hi'));
    auto.el('burn').fire('click');
    vi.stubGlobal('location', { hash: (auto.el('burn') as unknown as { hash: string }).hash });
    const burn = openPage('BurnSubtitles', { modules: { '../../lib/subtitles': subtitlesLib } });
    await vi.waitFor(() => expect(JSON.stringify(burn.el('facts').children.map((c) => c.textContent))).toContain('talk.srt'));
    const again = openPage('BurnSubtitles', { modules: { '../../lib/subtitles': subtitlesLib } });
    await new Promise((r) => setTimeout(r, 5));
    expect(again.el('facts').children).toHaveLength(0);
  });
  it('the page opened any other way, for another film, does not get them, then or later', async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
    const link = { hash: '' };
    handoff.handOver(link, 'a.srt', SRT);
    vi.stubGlobal('location', { hash: '' });
    expect(handoff.takeOver()).toBeNull();
    vi.stubGlobal('location', link);
    expect(handoff.takeOver()).toBeNull();
    handoff.handOver(link, 'a.srt', SRT);
    expect(handoff.takeOver()?.name).toBe('a.srt');
  });
  it('a browser without storage opens the page as before', () => {
    vi.stubGlobal('sessionStorage', { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } });
    expect(() => handoff.handOver({ hash: '' }, 'a.srt', SRT)).not.toThrow();
    expect(handoff.takeOver()).toBeNull();
  });
});

describe('Burn Subtitles before and during a long run', () => {
  // 14 days to 30 Dec 2026: 13 of 23 people who pressed «Burn in» left without a word; half of the runs that finished took over 8 minutes.
  const open = (long: number, lang = 'en') => {
    const burnSubtitles = vi.fn((_f: File, _c: unknown, _o: subtitlesLib.BurnOptions) => new Promise<never>(() => {}));
    const drawCue = vi.fn();
    const clipStill = vi.fn(async (_f: File, _p: string, at: (s: number) => number, fit: (w: number, h: number) => number) => {
      expect(at(100)).toBe(1.75); // the middle of the first subtitle
      fit(long, long / 2);
      return { canvas: {}, width: 720, height: 360 };
    });
    const page = openPage('BurnSubtitles', { lang, modules: { '../../lib/subtitles': { ...subtitlesLib, burnSubtitles, drawCue }, '../../lib/decode/clip-still': { clipStill } },
      before: (el) => {
        Object.assign(el('preview'), { getContext: () => ({ drawImage() {} }) });
        el('preview').hidden = el('qualityWrap').hidden = true;
        [el('size').value, el('pos').value, el('quality').value] = ['m', 'bottom', 'full'];
      } });
    pick(page.el('file'), clip(), new File([SRT], 'a.srt'));
    return { ...page, burnSubtitles, drawCue, clipStill };
  };
  it('draws the first subtitle on the video, again when the size changes, without opening the video again', async () => {
    const page = open(1920);
    await vi.waitFor(() => expect(page.el('preview').hidden).toBe(false));
    expect(page.drawCue.mock.lastCall!.slice(1)).toEqual(['Hello there', 720, 360, { size: 'm', position: 'bottom' }]);
    page.el('size').value = 'l';
    page.el('size').fire('change');
    expect(page.drawCue.mock.lastCall![4]).toEqual({ size: 'l', position: 'bottom' });
    expect(page.clipStill).toHaveBeenCalledOnce();
  });
  it('offers 720p only for a bigger video, and passes it on', async () => {
    const small = open(1280);
    await vi.waitFor(() => expect(small.el('preview').hidden).toBe(false));
    expect(small.el('qualityWrap').hidden).toBe(true);
    const big = open(1920);
    await vi.waitFor(() => expect(big.el('qualityWrap').hidden).toBe(false));
    big.el('quality').value = 'fast';
    big.el('run').fire('click');
    await vi.waitFor(() => expect(big.burnSubtitles).toHaveBeenCalledOnce());
    expect(big.burnSubtitles.mock.calls[0][2].maxSide).toBe(subtitlesLib.FAST_SIDE);
  });
  it.each(PAGE_LANGS)('a %s page says how many minutes are left', async (lang) => {
    const page = open(1920, lang);
    await vi.waitFor(() => expect(page.el('facts').children).toHaveLength(3));
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    try {
      page.el('run').fire('click');
      await vi.waitFor(() => expect(page.burnSubtitles).toHaveBeenCalledOnce());
      const { onProgress } = page.burnSubtitles.mock.calls[0][2];
      now.mockReturnValue(2000);
      onProgress!(0.1);
      expect(page.status()).toBe('Working 10%');
      now.mockReturnValue(61_000);
      onProgress!(0.1);
      expect(page.status()).toBe(`Working 10% · ${page.words.left.replace('{n}', '9')}`);
      onProgress!(0.9);
      expect(page.status()).toContain(page.words.soon);
    } finally { now.mockRestore(); }
  });
});

describe('the sound of a burned video', () => {
  // A WebM kept its Opus inside the MP4: silent on iPhone and in QuickTime.
  const burnWith = async (codec: string | null, { canDecode = true, discarded = [] as number[] } = {}) => {
    const init = vi.fn(async (_options: { audio?: any }) => ({ isValid: true, discardedTracks: discarded.map((id) => ({ track: { id } })), execute: async () => {} }));
    vi.mocked(encode.encodableCodec).mockResolvedValue('avc');
    vi.mocked(encode.loadMediabunny).mockResolvedValue({
      Input: class {
        async getPrimaryVideoTrack() { return { id: 1, displayWidth: 640, displayHeight: 360, canDecode: async () => true }; }
        async getPrimaryAudioTrack() { return { id: 2, codec, canDecode: async () => canDecode }; }
      },
      BlobSource: class {}, Output: class {}, StreamTarget: class {}, Mp4OutputFormat: class {},
      Conversion: { init },
    } as never);
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return {}; } });
    const failure = await subtitlesLib.burnSubtitles(clip('a.webm'), parseCues(SRT), { size: 'm', position: 'bottom' }).then(() => '', (e: Error) => e.message);
    return { audio: init.mock.calls[0][0].audio, failure };
  };
  it('turns Opus and Vorbis into AAC and copies what every player takes', async () => {
    for (const id of [2, 3]) expect((await burnWith('opus')).audio({ id })).toMatchObject({ codec: 'aac' });
    for (const id of [2, 3]) expect((await burnWith('vorbis')).audio({ id })).toMatchObject({ codec: 'aac' });
    expect((await burnWith('aac')).audio).toBeUndefined();
    expect((await burnWith('mp3')).audio).toBeUndefined();
  });
  it('copies sound this browser cannot decode instead of dropping it', async () => {
    expect((await burnWith('ac3', { canDecode: false })).audio).toBeUndefined();
  });
  it('refuses to save a silent film when the sound was discarded, not when a second track was', async () => {
    expect((await burnWith(null, { canDecode: false, discarded: [2] })).failure).toMatch(/silent/);
    expect((await burnWith('aac', { discarded: [3] })).failure).not.toMatch(/silent/);
  });
});

describe('Auto Subtitles before a file and before its script', () => {
  it('takes a file picked before the script loaded', async () => {
    const page = openPage('AutoSubtitles', { before: (el) => { el('file').files = [clip('early.mp4')]; } });
    await vi.waitFor(() => expect(page.track.fileChosen).toHaveBeenCalledOnce());
    expect(page.status()).toBe('early.mp4');
    page.el('run').fire('click');
    await vi.waitFor(() => expect(asr.calls).toHaveLength(1));
  });
  it.each(PAGE_LANGS)('says to choose a file on a %s page and reports the refusal', (lang) => {
    const page = openPage('AutoSubtitles', { lang });
    page.el('run').fire('click');
    expect(page.words.need).toBeTruthy();
    expect(page.status()).toBe(page.words.need);
    expect(page.track.toolFailed).toHaveBeenCalledOnce();
  });
});

describe('a subtitle file that is not UTF-8', () => {
  const RU = '1\r\n00:00:01,000 --> 00:00:02,500\r\nПривет, мир\r\n';
  const ES = '1\n00:00:01,000 --> 00:00:02,500\n¿Qué?\n';
  const utf8 = new TextEncoder().encode(RU);
  const utf16 = (bigEndian: boolean, mark: boolean) => {
    const text = (mark ? '\uFEFF' : '') + RU;
    const view = new DataView(new ArrayBuffer(text.length * 2));
    [...text].forEach((c, i) => view.setUint16(i * 2, c.charCodeAt(0), !bigEndian));
    return new Uint8Array(view.buffer);
  };
  /** Any single-byte code page, written by reversing the decoder. */
  const legacy = (text: string, encoding: string) => {
    const table = new TextDecoder(encoding).decode(Uint8Array.from({ length: 256 }, (_, i) => i));
    return Uint8Array.from(text, (c) => table.indexOf(c));
  };
  const cues = [{ start: 1, end: 2.5, text: 'Привет, мир' }];

  it('reads the same cues from UTF-8, UTF-16 and windows-1251', () => {
    for (const bytes of [utf8, utf16(false, true), utf16(true, true), utf16(false, false), utf16(true, false)]) {
      const read = decodeSubtitles(bytes, ['es']);
      expect(parseCues(read.text)).toEqual(cues);
      expect(read.guessed).toBe(false);
    }
    const read = decodeSubtitles(legacy(RU, 'windows-1251'), ['ru']);
    expect(parseCues(read.text)).toEqual(cues);
    expect(read).toMatchObject({ encoding: 'windows-1251', guessed: true });
  });
  it('guesses the code page by the first language that has one, else Western', () => {
    const guess = (...languages: string[]) => decodeSubtitles(legacy(ES, 'windows-1252'), languages).encoding;
    expect(guess('en', 'en-US', 'ru-RU')).toBe('windows-1251');
    expect(guess('tr')).toBe('windows-1254');
    expect(guess('en', 'zh-Hant-TW')).toBe('big5');
    expect(guess('en', 'zh-CN')).toBe('gb18030');
    expect(guess('es', 'es-MX')).toBe('windows-1252');
    expect(parseCues(decodeSubtitles(legacy(ES, 'windows-1252'), ['es']).text)[0].text).toBe('¿Qué?');
  });
  it('an empty file is no subtitles, not a crash', () => {
    expect(parseCues(decodeSubtitles(new Uint8Array(), []).text)).toEqual([]);
  });

  it('Burn Subtitles shows the first line, and the choice of encoding only after a guess', async () => {
    const burnSubtitles = vi.fn(async (_file: File, _cues: unknown) => ({ blob: new Blob(['x']), shown: 1 }));
    const page = openPage('BurnSubtitles', { modules: { '../../lib/subtitles': { ...subtitlesLib, burnSubtitles } } });
    const first = () => page.el('facts').children.at(-1)?.textContent;
    page.el('encWrap').hidden = true;
    pick(page.el('subs'), new File([utf8], 'a.srt'));
    await vi.waitFor(() => expect(first()).toBe('“Привет, мир”'));
    expect(page.el('encWrap').hidden).toBe(true);

    // An English page and browser: the guess is Western, the first line shows it is wrong.
    pick(page.el('subs'), new File([legacy(RU, 'windows-1251')], 'b.srt'));
    await vi.waitFor(() => expect(first()).toBe('“Ïðèâåò, ìèð”'));
    expect(page.el('encWrap').hidden).toBe(false);
    expect(page.el('enc').value).toBe('windows-1252');
    page.el('enc').value = 'windows-1251';
    page.el('enc').fire('change');
    expect(first()).toBe('“Привет, мир”');

    pick(page.el('file'), clip());
    page.el('run').fire('click');
    await vi.waitFor(() => expect(burnSubtitles).toHaveBeenCalledOnce());
    expect(burnSubtitles.mock.calls[0][1]).toEqual(cues);
  });
});
