/**
 * Speech to subtitles in the browser: the sound is decoded to 16 kHz mono here, and Whisper
 * (transformers.js, ONNX) runs on the GPU through WebGPU where the browser has it, on the CPU through
 * WebAssembly otherwise. The model files come from the Hugging Face CDN once and are cached by the
 * browser; the audio itself never leaves the machine.
 *
 * transformers.js is loaded at run time from jsDelivr, pinned, not bundled: its onnxruntime wasm is
 * 26.9 MB, over Cloudflare Pages' 25 MiB per-file limit, and only people who press the button need it.
 */
import type * as Transformers from '@huggingface/transformers';
import { decodeAnyAudio } from './audio-io';

import { TRANSFORMERS_URL } from './cdn-pins';

export interface Chunk {
  start: number;
  end: number;
  text: string;
}

export type ModelSize = 'base' | 'small';
/**
 * One export per size for every tool on the site. Word timestamps need cross-attention outputs,
 * which only the `_timestamped` exports carry; they transcribe phrases just as well and their files
 * are the same size, so auto-subtitles uses them too. Two repos meant two downloads of ~80-200 MB
 * (the browser caches by URL): a tester waited for the model again on the second tool, 7 Dec 2026.
 */
export const MODELS: Record<ModelSize, string> = {
  base: 'onnx-community/whisper-base_timestamped',
  small: 'onnx-community/whisper-small_timestamped',
};

/**
 * The spoken languages the subtitle tools offer, by ISO code. There is no «detect»: transformers.js
 * 4.3.2 has none and takes English when no language is given, so Russian or Arabic speech came out
 * as English words with no error. The tool pages state this list's length.
 */
export const SPEECH_LANGUAGES: readonly (readonly [code: string, name: string])[] = [
  ['en', 'English'], ['ru', 'Русский'], ['es', 'Español'], ['pt', 'Português'], ['id', 'Bahasa Indonesia'],
  ['tr', 'Türkçe'], ['ar', 'العربية'], ['de', 'Deutsch'], ['fr', 'Français'], ['it', 'Italiano'],
  ['uk', 'Українська'], ['ja', '日本語'], ['zh', '中文'], ['ko', '한국어'], ['hi', 'हिन्दी'],
];

/**
 * The language to preselect. A translated page says it itself; the English page is also where
 * everybody else lands, so there the browser's first language on the list decides.
 */
export function speechLanguage(page: string, browser: readonly string[]): string {
  const code = (tag: string) => tag.toLowerCase().split('-')[0];
  const offered = (tag: string) => SPEECH_LANGUAGES.some(([c]) => c === tag);
  const wanted = code(page) === 'en' ? browser.map(code) : [code(page)];
  return wanted.find(offered) ?? 'en';
}

/** Preselect in the page's language list, unless the person chose before this script loaded. */
export function preselectLanguage(select: HTMLSelectElement): void {
  if (!select.selectedOptions[0]?.defaultSelected) return;
  select.value = speechLanguage(document.documentElement.lang, navigator.languages);
}

const stamp = (t: number) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
};

/**
 * Cues no longer than `maxChars` (split on words, time shared by length) and no shorter than they
 * can be read; an open end (Whisper leaves the last one null) runs to `fallbackEnd`.
 */
export function toCues(chunks: { timestamp: [number, number | null]; text: string }[], fallbackEnd: number, maxChars = 84): Chunk[] {
  const out: Chunk[] = [];
  chunks.forEach((c, i) => {
    const text = c.text.trim();
    if (!text) return;
    const start = c.timestamp[0];
    const end = c.timestamp[1] ?? chunks[i + 1]?.timestamp[0] ?? fallbackEnd;
    if (!(end > start)) return;
    const words = text.split(/\s+/);
    // As many pieces as the length needs, each aimed at an equal share, so no word is left alone.
    const parts = Math.max(1, Math.ceil(text.length / maxChars));
    const aim = text.length / parts;
    const pieces: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && pieces.length < parts - 1 && (next.length > maxChars || next.length > aim + w.length / 2)) { pieces.push(line); line = w; } else line = next;
    }
    if (line) pieces.push(line);
    const total = pieces.reduce((s, p) => s + p.length, 0);
    let t = start;
    for (const p of pieces) {
      const d = ((end - start) * p.length) / total;
      out.push({ start: t, end: t + d, text: p });
      t += d;
    }
  });
  return out;
}

/**
 * Word timestamps into short captions: up to `perCaption` words, a new caption after a sentence end
 * or a pause longer than `gap` seconds, each shown until the next begins (no flicker between words
 * of one phrase) but never longer than 1.5 s past its last word.
 */
export function groupWords(words: { timestamp: [number, number | null]; text: string }[], fallbackEnd: number, perCaption = 3, gap = 0.6): Chunk[] {
  const clean = words
    .map((w, i) => ({ start: w.timestamp[0], end: w.timestamp[1] ?? words[i + 1]?.timestamp[0] ?? fallbackEnd, text: w.text.trim() }))
    .filter((w) => w.text);
  const out: Chunk[] = [];
  let cur: typeof clean = [];
  const flush = () => {
    if (cur.length) out.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ') });
    cur = [];
  };
  for (const w of clean) {
    const last = cur[cur.length - 1];
    if (cur.length >= perCaption || (last && (w.start - last.end > gap || /[.!?…]$/.test(last.text)))) flush();
    cur.push(w);
  }
  flush();
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1]?.start ?? Infinity;
    out[i].end = Math.min(Math.max(out[i].end, Math.min(next, out[i].end + 1.5)), next);
  }
  return out;
}

export function toSrt(cues: Chunk[]): string {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
}

export function toVtt(cues: Chunk[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.start).replace(',', '.')} --> ${stamp(c.end).replace(',', '.')}\n${c.text}\n`).join('\n')}`;
}

async function pcm16k(file: File): Promise<Float32Array> {
  const ctx = new AudioContext();
  try {
    const raw = await decodeAnyAudio(file, ctx, true);
    const off = new OfflineAudioContext(1, Math.max(1, Math.round(raw.duration * 16_000)), 16_000);
    const node = off.createBufferSource();
    node.buffer = raw;
    node.connect(off.destination);
    node.start();
    return (await off.startRendering()).getChannelData(0);
  } catch {
    throw new Error('This browser cannot decode the sound of that file. MP4, MOV, MP3, M4A and WAV usually work.');
  } finally {
    void ctx.close();
  }
}

export interface TranscribeOptions {
  model: ModelSize;
  /** ISO code from SPEECH_LANGUAGES. Required: without one the library transcribes as English. */
  language: string;
  /** Word-level timestamps instead of phrase chunks (for short, punchy captions). */
  words?: boolean;
  /** With `words`: how many words per caption (default 3). */
  perCaption?: number;
  onStage?: (stage: 'audio' | 'model' | 'listening', fraction?: number) => void;
}

/**
 * Which weights to fetch. With half-precision shaders, fp16 + q4f16: base 110 MB instead of 206,
 * small 322 instead of 586, and the same text and word times on a noisy English clip and a Russian
 * one (measured 7 Dec 2026, Chrome on an M5). The 206 MB first run was where a tester saw the
 * download «stall at 72-83%». Without them fp32 + q4; on the CPU q8 (base 77 MB).
 */
export function gpuDtype(adapter: { features: { has(f: string): boolean } } | null | undefined) {
  if (!adapter) return 'q8' as const;
  return adapter.features.has('shader-f16')
    ? { encoder_model: 'fp16' as const, decoder_model_merged: 'q4f16' as const }
    : { encoder_model: 'fp32' as const, decoder_model_merged: 'q4' as const };
}

export async function transcribe(file: File, o: TranscribeOptions): Promise<{ cues: Chunk[]; duration: number; device: string }> {
  o.onStage?.('audio');
  const audio = await pcm16k(file);
  const duration = audio.length / 16_000;
  const { pipeline } = (await import(/* @vite-ignore */ TRANSFORMERS_URL)) as typeof Transformers;
  type Adapter = { features: { has(f: string): boolean } };
  const adapter = typeof navigator !== 'undefined' && 'gpu' in navigator
    ? await (navigator as Navigator & { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu?.requestAdapter().catch(() => null)
    : null;
  const gpu = !!adapter;
  const files = new Map<string, number>();
  o.onStage?.('model', 0);
  const asr = await pipeline('automatic-speech-recognition', MODELS[o.model], {
    device: gpu ? 'webgpu' : 'wasm',
    dtype: gpuDtype(adapter),
    progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file && p.total) {
        files.set(p.file, (p.loaded ?? 0) / p.total);
        const all = [...files.values()];
        o.onStage?.('model', all.reduce((s, v) => s + v, 0) / all.length);
      }
    },
  });
  o.onStage?.('listening');
  const result = (await asr(audio, {
    return_timestamps: o.words ? 'word' : true,
    chunk_length_s: 30,
    stride_length_s: 5,
    task: 'transcribe',
    language: o.language,
  })) as { chunks?: { timestamp: [number, number | null]; text: string }[]; text: string };
  await asr.dispose?.();
  const chunks = result.chunks?.length ? result.chunks : [{ timestamp: [0, duration] as [number, number], text: result.text }];
  return { cues: o.words ? groupWords(chunks, duration, o.perCaption ?? 3) : toCues(chunks, duration), duration, device: gpu ? 'webgpu' : 'wasm' };
}
