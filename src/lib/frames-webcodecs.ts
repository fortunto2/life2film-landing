/**
 * The second way to read frames, for files `<video>` refuses.
 *
 * `<video>` decodes only what the browser's media pipeline was built to play. WebCodecs reaches the
 * platform decoders directly and mediabunny reads more containers than `<video>` does, so a file
 * that "could not be decoded" often decodes fine this way (HEVC on Windows and Android with a
 * hardware decoder, MOV/MKV wrappers). 19 Nov 2026: ~45 «could not decode» failures in 14 days,
 * the commonest single tool error.
 *
 * When this fails too the error names the codec, which is what a person can act on.
 */
import type { Frame, VideoSource } from './frames';
import { isFileLost, loadMediabunny } from './encode';
import { noteInput } from './source-facts';

const CODEC_NAMES: Record<string, string> = {
  hevc: 'HEVC (H.265)',
  avc: 'H.264',
  vp9: 'VP9',
  vp8: 'VP8',
  av1: 'AV1',
};

export function undecodableMessage(codec: string | null): string {
  if (!codec) return 'The browser could not decode that video, and found no video track it knows. Try MP4 (H.264) or WebM.';
  const name = CODEC_NAMES[codec] ?? codec;
  return `This video is ${name}, and this browser has no decoder for it. Chrome or Edge on a computer usually do; or export it from your phone as H.264 ("Most Compatible").`;
}

function toRGB24(rgba: Uint8ClampedArray): Uint8Array {
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    rgb[j] = rgba[i];
    rgb[j + 1] = rgba[i + 1];
    rgb[j + 2] = rgba[i + 2];
  }
  return rgb;
}

/**
 * What kind of file a refusal was about, never its name: MIME type, extension, size in MB.
 * 21 Nov 2026: «found no video track it knows» was the commonest tool failure left (Android and
 * Windows Chrome, video-to-frames and video-splitter) and the event said nothing about the file,
 * so the cause could not be told apart from a container mediabunny does not read.
 */
export function fileShape(file: { name: string; type: string; size: number }): string {
  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
  return `type=${file.type || '?'} ext=${ext || '?'} mb=${Math.round(file.size / 1e6)}`;
}

/**
 * What the file's first bytes are, never its content: the MP4 `ftyp` brand, a known container
 * magic, or the first four bytes in hex. `unreadable:<ErrorName>` when the bytes cannot be read.
 * 27 Nov 2026: 22 of 27 «found no video track it knows» in 7 days were `.mp4` on Android Chrome
 * with `format=unread` — mediabunny could not read the container at all, and the swallowed error
 * left open whether the file was unreadable (a cloud copy) or not an MP4 inside.
 */
export function headSignature(bytes: Uint8Array): string {
  if (bytes.length === 0) return 'empty';
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.slice(from, to)).replace(/[^ -~]/g, '.');
  if (bytes.length >= 12 && ascii(4, 8) === 'ftyp') return `ftyp:${ascii(8, 12).trim()}`;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'ebml';
  if (ascii(0, 4) === 'RIFF') return `riff:${ascii(8, 12)}`;
  if (bytes.length >= 8 && ['moov', 'mdat', 'wide', 'free', 'skip'].includes(ascii(4, 8))) return `box:${ascii(4, 8)}`;
  // MPEG program stream (.mpg, DVD rips): pack header 00 00 01 BA, or a bare sequence header 00 00 01 B3.
  if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && (bytes[3] === 0xba || bytes[3] === 0xb3)) return 'mpeg-ps';
  if (ascii(0, 5).toLowerCase() === '<!doc' || ascii(0, 5).toLowerCase() === '<html') return 'html';
  return `hex:${Array.from(bytes.slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

async function readHead(file: Blob): Promise<{ head: string; lost: boolean }> {
  try {
    return { head: headSignature(new Uint8Array(await file.slice(0, 16).arrayBuffer())), lost: false };
  } catch (error) {
    const name = error instanceof Error ? error.name : 'Error';
    return { head: `unreadable:${name}`, lost: isFileLost(error) || name === 'TypeError' };
  }
}

/** Shown when the browser cannot read the file's bytes at all — on a phone, mostly a cloud copy. */
export const FILE_UNREADABLE_MESSAGE =
  'The browser could not read that file at all. On a phone this is usually a video that is still in the cloud (Google Photos, Drive): download it to the phone and choose it again.';

/**
 * What to tell a person whose file has no video track mediabunny can open, from the file's first
 * bytes. 2 Dec 2026: of 11 such events in 7 days (10 people), 4 were AVI or MPEG-PS on Windows
 * Chrome: containers mediabunny has no demuxer for, so no codec is "unknown", the wrapper is.
 * Two more were MP4s under 0.5 MB (a stub or cut-off copy) and the rest predate the head capture.
 */
export function refusalMessage(head: string, lost: boolean, size: number): string {
  if (lost) return FILE_UNREADABLE_MESSAGE;
  if (head === 'empty' || size === 0) return 'That file is empty (0 bytes).';
  if (head === 'html') return 'That file is a web page saved with a video name, not a video. Download the video itself and choose it again.';
  if (head.startsWith('riff:AVI')) return 'This is an AVI file, and browsers cannot open AVI. Convert it to MP4 (H.264) first, then choose it again.';
  if (head === 'mpeg-ps') return 'This is an MPEG file (.mpg, .vob), and browsers cannot open that container. Convert it to MP4 (H.264) first, then choose it again.';
  if (size < 500_000) return 'That file is under 0.5 MB and has no picture in it: it looks cut off or is only a link to a video in the cloud. Download the whole video to the device and choose it again.';
  if (size >= 2e9 && (head.startsWith('ftyp:') || head.startsWith('box:'))) return bigMp4Message(size);
  return undecodableMessage(null);
}

/**
 * 8 Dec 2026 (analytics-loop h023): «Try MP4 (H.264) or WebM» went to people whose file already was
 * an MP4: 4.3, 4.7 and 7.3 GB, `ftyp:isom`/`iso4`, Windows Chrome, splitter, 2 people in 3 days,
 * one retried three times. The container opens, its track list (moov) does not. In a long
 * recording that list is written last, so a recording stopped by a crash or a full disk has none.
 */
export function bigMp4Message(size: number): string {
  const gb = (size / 1e9).toFixed(1);
  return `This is an MP4 of ${gb} GB, and the browser could not read its list of tracks. A long recording writes that list last, so if it was stopped by a crash or a full disk, it was never written and no program can open the file as it is. If the video plays in a player, cut a shorter piece of it there (under 2 GB) and choose that.`;
}

export async function openVideoWebCodecs(file: File): Promise<VideoSource> {
  const { Input, BlobSource, ALL_FORMATS, CanvasSink } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const format = await input
    .getFormat()
    .then((f) => f.name)
    .catch((e: unknown) => `unread:${e instanceof Error ? e.name : 'Error'}`);
  // The error is kept for `cfg`: swallowed, it left «no track» without a cause (8 Dec 2026, files of 4-7 GB).
  let trackError = 'none';
  const track = await input.getPrimaryVideoTrack().catch((e: unknown) => {
    trackError = e instanceof Error ? `${e.name}:${e.message.slice(0, 60)}` : 'Error';
    return null;
  });
  if (!track) {
    const { head, lost } = await readHead(file);
    // `context` is what `toolFailed` sends as `cfg`.
    const context = `${fileShape(file)} format=${format} head=${head} track=${trackError}`;
    // A song or a voice memo in an .mp4 opened fine: it has sound and nothing to look at.
    const sound = lost ? null : await input.getPrimaryAudioTrack().catch(() => null);
    const message = sound ? 'That file has no video track.' : refusalMessage(head, lost, file.size);
    throw Object.assign(new Error(message), { context });
  }
  if (!(await track.canDecode().catch(() => false))) throw new Error(undecodableMessage(track.codec));

  const duration = await input.computeDuration();
  const width = track.displayWidth;
  const height = track.displayHeight;
  if (!width || !height) throw new Error('That file has no video track.');
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('That video has no duration the browser can read.');

  // One sink per output width: a sink scales every frame it hands out to its own size.
  const sinks = new Map<number, InstanceType<typeof CanvasSink>>();
  const sinkFor = (w: number) => {
    let sink = sinks.get(w);
    if (!sink) {
      sink = new CanvasSink(track, { width: w, height: Math.max(1, Math.round((height * w) / width)), fit: 'fill', poolSize: 2 });
      sinks.set(w, sink);
    }
    return sink;
  };
  const out = document.createElement('canvas');
  const context = out.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is unavailable in this browser.');

  const drawScaled = async (seconds: number, targetWidth: number) => {
    const t = Math.max(0, Math.min(seconds, duration - 0.001));
    const wrapped = (await sinkFor(targetWidth).getCanvas(t)) ?? (await sinkFor(targetWidth).getCanvas(0));
    if (!wrapped) throw new Error(`no frame at ${t.toFixed(2)}s`);
    out.width = wrapped.canvas.width;
    out.height = wrapped.canvas.height;
    context.drawImage(wrapped.canvas as CanvasImageSource, 0, 0);
    return out;
  };

  return {
    duration,
    width,
    height,
    async frameAt(seconds, size): Promise<Frame> {
      const drawn = await drawScaled(seconds, size);
      const { data } = context.getImageData(0, 0, drawn.width, drawn.height);
      return { timestamp: seconds, width: drawn.width, height: drawn.height, rgb24: toRGB24(data) };
    },
    async thumbnailAt(seconds, thumbWidth) {
      return (await drawScaled(seconds, thumbWidth)).toDataURL('image/jpeg', 0.72);
    },
    async imageAt(seconds, imageWidth, type, quality = 0.92) {
      const drawn = await drawScaled(seconds, imageWidth || width);
      return new Promise<Blob>((done, failed) =>
        drawn.toBlob((b) => (b ? done(b) : failed(new Error('The browser could not encode the frame.'))), type, quality),
      );
    },
    release() {
      sinks.clear();
      input.dispose?.();
    },
  };
}
