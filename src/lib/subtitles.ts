/**
 * Burn subtitles (SRT or WebVTT) into a video: every frame is drawn to a canvas, the cue showing at
 * that moment is drawn on top (white, black outline, wrapped to 90% of the width), and the result
 * is encoded once. Sound every player takes in an MP4 is copied as it is; Opus and Vorbis become AAC.
 */
import { mp4Sound } from './blur-fill';
import { cannotDecodeVideoError, renderTwice, type Acceleration } from './failure-text';
import { executeCanvas, type Frame } from './decode/convert-canvas';
import { PieceSink } from './sink';
import { loadMediabunny, encodableCodec } from './encode';
import { noteInput } from './source-facts';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;

function seconds(stamp: string): number | null {
  const m = TIME.exec(stamp);
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

/** Parse SRT or WebVTT. Tags (<i>, <b>, {\an8}) are dropped; cues come back sorted by start. */
export function parseCues(text: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n');
    const at = lines.findIndex((l) => l.includes('-->'));
    if (at < 0) continue;
    const [a, b] = lines[at].split('-->');
    const start = seconds(a);
    const end = seconds(b);
    if (start === null || end === null || end <= start) continue;
    const body = lines
      .slice(at + 1)
      .map((l) => l.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '').trim())
      .filter(Boolean)
      .join('\n');
    if (body) cues.push({ start, end, text: body });
  }
  return cues.sort((x, y) => x.start - y.start);
}

/**
 * The legacy code pages subtitle files are still saved in, each with the languages it is guessed for.
 * windows-1252 has none: it is the guess when no language names another.
 */
export const SUBTITLE_ENCODINGS: readonly { id: string; name: string; langs: readonly string[] }[] = [
  { id: 'windows-1251', name: 'Русский, Українська', langs: ['ru', 'uk', 'be', 'bg', 'sr', 'mk', 'kk'] },
  { id: 'windows-1254', name: 'Türkçe', langs: ['tr', 'az'] },
  { id: 'windows-1256', name: 'العربية', langs: ['ar', 'fa', 'ur'] },
  { id: 'windows-1250', name: 'Polski, Čeština', langs: ['pl', 'cs', 'sk', 'hu', 'ro', 'hr', 'sl', 'bs'] },
  { id: 'windows-1253', name: 'Ελληνικά', langs: ['el'] },
  { id: 'windows-1255', name: 'עברית', langs: ['he', 'iw'] },
  { id: 'big5', name: '繁體中文', langs: ['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant'] },
  { id: 'gb18030', name: '简体中文', langs: ['zh'] },
  { id: 'shift_jis', name: '日本語', langs: ['ja'] },
  { id: 'euc-kr', name: '한국어', langs: ['ko'] },
  { id: 'windows-1252', name: 'English, Español, Português', langs: [] },
];

/**
 * The text of a subtitle file and the encoding it was read in. A byte order mark is a fact, valid
 * UTF-8 as good as one; anything else is a guess by `languages` (the page's, then the browser's), so
 * `guessed` tells the page to offer the choice. The first language with a page of its own wins: a
 * Russian whose browser lists English first still has Russian files.
 */
export function decodeSubtitles(bytes: Uint8Array, languages: readonly string[]): { text: string; encoding: string; guessed: boolean } {
  const read = (encoding: string, guessed = false) => ({ text: new TextDecoder(encoding).decode(bytes), encoding, guessed });
  const [a, b] = bytes;
  // Without a mark, a cue number or «WEBVTT» in UTF-16 has a zero byte next to its first character.
  if ((a === 0xff && b === 0xfe) || (a && b === 0)) return read('utf-16le');
  if ((a === 0xfe && b === 0xff) || (a === 0 && b)) return read('utf-16be');
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8', guessed: false };
  } catch {
    for (const tag of languages.map((l) => l.toLowerCase())) {
      const page = SUBTITLE_ENCODINGS.find((e) => e.langs.some((l) => tag === l || tag.startsWith(`${l}-`)));
      if (page) return read(page.id, true);
    }
    return read('windows-1252', true);
  }
}

/** The cue on screen at `t`, if any (binary search over starts, then a short walk back for overlaps). */
export function cueAt(cues: Cue[], t: number): Cue | null {
  let lo = 0;
  let hi = cues.length - 1;
  let last = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) { last = mid; lo = mid + 1; } else hi = mid - 1;
  }
  for (let i = last; i >= 0 && i > last - 8; i--) if (t < cues[i].end) return cues[i];
  return null;
}

/** Text height in pixels for a frame: a share of its short side. */
export function captionPx(width: number, height: number, size: BurnOptions['size']): number {
  return Math.round(Math.min(width, height) * { s: 0.045, m: 0.06, l: 0.08, xl: 0.11 }[size]);
}

/**
 * The pieces a word too wide for a line may be cut into: Chinese, Japanese and Thai write a sentence without
 * spaces, and it ran off both sides of the picture. Words by the browser's dictionary, then letters.
 */
function cuts(word: string, max: number, measure: (s: string) => number): string[] {
  const by = (granularity: 'word' | 'grapheme', s: string) =>
    typeof Intl.Segmenter === 'function' ? Array.from(new Intl.Segmenter(undefined, { granularity }).segment(s), (x) => x.segment) : [...s];
  return by('word', word).flatMap((part) => (measure(part) > max ? by('grapheme', part) : [part]));
}

/** Break a cue into lines no wider than `max`, keeping the cue's own line breaks. */
export function wrap(text: string, max: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= max) { line = next; continue; }
      if (line) out.push(line);
      line = '';
      for (const part of measure(word) > max ? cuts(word, max, measure) : [word]) {
        if (line && measure(line + part) > max) { out.push(line); line = part; } else line += part;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

export interface BurnOptions {
  /** xl: the short-video look (TikTok captions), a few words big in the middle. */
  size: 's' | 'm' | 'l' | 'xl';
  position: 'bottom' | 'top' | 'middle';
  /** Font weight; 600 by default, 800 for the bold short-caption look. */
  weight?: number;
  /** Longest side of the result in pixels: 1920 by default, FAST_SIDE for a quicker run. */
  maxSide?: number;
  onProgress?: (fraction: number) => void;
}

/** 720p: 2.25 times fewer pixels to draw and encode than 1080p. */
export const FAST_SIDE = 1280;

/** One caption over a frame already on the canvas: the render and the page's preview draw through here. */
export function drawCue(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, width: number, height: number, o: Pick<BurnOptions, 'size' | 'position' | 'weight'>): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  let px = captionPx(width, height, o.size), lines: string[];
  // A caption with more lines than the picture has room for is made smaller until all of it shows.
  const room = o.position === 'middle' ? height : height * 0.93;
  for (;;) {
    // Set for every caption: a graphics card that restarts gives the canvas back with none of it.
    ctx.font = `${o.weight ?? 600} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;
    lines = wrap(text, width * 0.9, (s) => ctx.measureText(s).width);
    if (lines.length * px * 1.25 <= room || px <= 8) break;
    px = Math.max(8, Math.floor(px * 0.92));
  }
  const lh = px * 1.25;
  const block = lh * lines.length;
  const top = o.position === 'bottom' ? height - height * 0.07 - block : o.position === 'middle' ? (height - block) / 2 : height * 0.07;
  lines.forEach((line, i) => {
    const y = top + lh * (i + 0.5);
    ctx.lineWidth = px * 0.18;
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.strokeText(line, width / 2, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, width / 2, y);
  });
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export const burnSubtitles = (file: File, cues: Cue[], o: BurnOptions): Promise<{ blob: Blob; shown: number }> =>
  renderTwice(o.onProgress, (acceleration, onProgress) => burnOnce(file, cues, { ...o, onProgress }, acceleration));

async function burnOnce(file: File, cues: Cue[], o: BurnOptions, acceleration: Acceleration): Promise<{ blob: Blob; shown: number }> {
  if (!cues.length) throw new Error('No subtitles found in that file. SRT and VTT are supported.');
  const { Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, Conversion, QUALITY_HIGH } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error('That file has no picture.');
  if (!(await video.canDecode())) throw cannotDecodeVideoError();

  const scale = Math.min(1, (o.maxSide ?? 1920) / Math.max(video.displayWidth, video.displayHeight));
  const width = even(video.displayWidth * scale);
  const height = even(video.displayHeight * scale);
  const codec = await encodableCodec('mp4', { width, height });
  if (!codec) throw new Error('This browser cannot encode MP4 video. Chrome or Edge usually can.');

  const sound = await mp4Sound(input, file);

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  const shownCues = new Set<Cue>();

  const sink = new PieceSink();
  const output = new Output({ format: new Mp4OutputFormat(), target: new StreamTarget(sink.stream(), { chunked: true }) });
  const options = {
    input,
    output,
    video: {
      codec,
      bitrate: QUALITY_HIGH,
      hardwareAcceleration: acceleration,
      processedWidth: width,
      processedHeight: height,
      process: (sample: Frame) => {
        sample.drawWithFit(ctx, { fit: 'fill' });
        const cue = cueAt(cues, sample.timestamp);
        if (cue) {
          shownCues.add(cue);
          drawCue(ctx, cue.text, width, height, o);
        }
        return canvas;
      },
    },
    ...sound.options,
  };
  const conversion = await Conversion.init(options);
  if (!conversion.isValid) throw new Error('This file cannot be rewritten in this browser.');
  sound.refuseLoss(conversion);
  conversion.onProgress = (p) => o.onProgress?.(p);
  const blob = await sound.whole(await executeCanvas(conversion, sink, video, [canvas], options, () => shownCues.clear()), conversion);
  return { blob, shown: shownCues.size };
}
