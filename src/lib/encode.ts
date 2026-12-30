import { isStaleChunkError } from './stale-chunk';
import type { AudioSample, EncodedPacket, EncodedPacketSink, InputTrack, VideoCodec } from 'mediabunny';
import { PieceSink } from './sink';
import { withDequeueEvent } from './decoder-dequeue';
import { noteInput } from './source-facts';
import { cannotDecodeVideoError, explainFailure, isDecoderStop, isEncoderFailure, noSoundEncoderError, soundLostError } from './failure-text';
/**
 * Reading and re-encoding media in the browser.
 *
 * mediabunny drives WebCodecs — the same decoder and encoder the browser uses to play and record
 * video, hardware-accelerated where the machine allows. That is what makes trimming, compressing
 * and converting possible locally at all: no ffmpeg build shipped over the wire, no
 * SharedArrayBuffer headers, and nothing leaving the machine.
 *
 * It is ~670 KB, so every entry point here imports it dynamically. A page that only describes what
 * it can do should not pay for the machinery until someone uses it.
 */

export type Container = 'mp4' | 'webm' | 'mov' | 'wav' | 'mp3' | 'ogg';

export interface Probe {
  duration: number;
  width: number;
  height: number;
  /** Bytes of the source file, for showing what the change actually bought. */
  size: number;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean;
  /** Needed to predict an uncompressed size honestly — mono weighs half what stereo does. */
  channels: number;
  sampleRate: number;
}

export type QualityName = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export interface EncodeOptions {
  container: Container;
  trim?: { start: number; end: number };
  /**
   * Longest edge of the output, or the exact box when `fit` is given.
   *
   * Honoured as written: mediabunny's `width` is the horizontal edge after rotation, so a portrait
   * source is sized by `height` instead, and nothing is ever scaled UP past the source.
   */
  width?: number;
  height?: number;
  fit?: 'fill' | 'contain' | 'cover';
  quality?: QualityName;
  /** Explicit bits per second, used when aiming at a file size. Takes precedence over `quality`. */
  videoBitrate?: number;
  audioBitrate?: number;
  /**
   * Re-encode even when the track could have been copied.
   *
   * mediabunny copies whenever the requested settings do not actually require a transcode — which
   * is usually what you want, and is exactly wrong when trimming: a copied cut can only begin at a
   * keyframe. Forcing the transcode is what buys a frame-accurate in-point.
   */
  forceTranscode?: boolean;
  /**
   * Turn the picture clockwise and/or mirror it. Without `bakeTransform` this is written as the
   * file's rotation/flip metadata and the frames are copied untouched; with it the turn is drawn into
   * the frames (a re-encode), for the players and uploaders that ignore that metadata.
   */
  rotate?: 0 | 90 | 180 | 270;
  /** Region of the (rotated) picture to keep, in source pixels. Always re-encodes. */
  crop?: { left: number; top: number; width: number; height: number };
  flip?: boolean;
  bakeTransform?: boolean;
  /** Drop the picture — used by "extract the audio". */
  discardVideo?: boolean;
  /** Drop the sound — used to make a file smaller when nobody will hear it. */
  discardAudio?: boolean;
  mono?: boolean;
  onProgress?: (fraction: number) => void;
}

export interface EncodeResult {
  blob: Blob;
  /**
   * True when the video track was copied through rather than re-encoded.
   *
   * This is the difference between a trim that is bit-for-bit identical to the source and one that
   * has been through a generation of compression — worth telling the user, since it is the whole
   * reason to prefer one over the other.
   */
  copiedVideo: boolean;
  /** Seconds the cut begins before the asked in-point: a copy can only start on a keyframe. */
  startedEarly?: number;
}

const CONTAINER_MIME: Record<Container, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
};

export const CONTAINER_EXTENSION: Record<Container, string> = {
  mp4: 'mp4',
  webm: 'webm',
  mov: 'mov',
  wav: 'wav',
  mp3: 'mp3',
  ogg: 'ogg',
};

/** Containers that hold no picture — asking for video options with these is a contradiction. */
const AUDIO_ONLY = new Set<Container>(['wav', 'mp3', 'ogg']);

const isAudioOnly = (container: Container) => AUDIO_ONLY.has(container);

export const STALE_PAGE_MESSAGE = 'The site was updated while this page was open. Reload the page and run it again.';

type Mediabunny = typeof import('mediabunny');

/** Loaded once and shared: two tools on one page must not fetch 670 KB twice. */
let libraryPromise: Promise<Mediabunny> | null = null;

/**
 * mediabunny whose `BlobSource` reads a file in `slice().arrayBuffer()` pieces instead of keeping
 * `blob.stream()` readers open. Up to four such readers per file stay open after the Input is gone
 * (its dispose cancels none), and on Android Chrome a picked video's later reads then fail as
 * «TypeError: network error»: 15 people in 7 days to 2 Dec 2026, 17 of 18 on Android, nearly all
 * at the run after the same file had opened, several after an earlier run on the page had saved.
 * Safari and iOS already read this way (mediabunny turns streams off for WebKit).
 */
export function withSliceReads(library: Mediabunny): Mediabunny {
  type Options = ConstructorParameters<Mediabunny['BlobSource']>[1];
  class SliceBlobSource extends library.BlobSource {
    constructor(blob: Blob, options?: Options) {
      super(blob, { useStreamReader: false, ...options });
    }
  }
  return { ...library, BlobSource: SliceBlobSource };
}

/**
 * AAC for every MP4 we write. Firefox and Chromium on Linux have no AAC encoder in WebCodecs, so
 * mediabunny fell back to Opus-in-MP4, which QuickTime, iPhone and most editors do not play (a
 * tester's three rounds, 7 Dec 2026: 15 tools). The WASM encoder (FFmpeg's AAC-LC) loads only there.
 */
async function withAac(library: Mediabunny): Promise<Mediabunny> {
  if (!(await library.canEncodeAudio('aac').catch(() => false))) {
    // Without it the file still saves, with Opus: better than refusing the run.
    await import('@mediabunny/aac-encoder').then((m) => m.registerAacEncoder(), () => {});
  }
  return library;
}

export function loadMediabunny() {
  // A failed fetch is not cached: a dropped connection used to leave the promise rejected for the
  // life of the page, so every later click failed without trying again.
  withDequeueEvent(globalThis as unknown as Record<string, unknown>);
  libraryPromise ??= import('mediabunny').then(withAac).then(withSliceReads, (error) => {
    libraryPromise = null;
    // A deploy renames every chunk, so a page opened before it asks for a file that is gone.
    // Seen 4 times to 19 Nov 2026 as «Failed to fetch dynamically imported module»; retrying cannot help.
    if (isStaleChunkError(error)) {
      throw new Error(STALE_PAGE_MESSAGE, { cause: error });
    }
    throw error;
  });
  return libraryPromise;
}

/** What is actually in this file — shown before anything is changed. */
export async function probe(file: File): Promise<Probe> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);

  const [duration, videoTrack, audioTrack] = await Promise.all([
    input.computeDuration(),
    input.getPrimaryVideoTrack(),
    input.getPrimaryAudioTrack(),
  ]);

  return {
    duration,
    width: videoTrack?.displayWidth ?? 0,
    height: videoTrack?.displayHeight ?? 0,
    size: file.size,
    videoCodec: videoTrack?.codec ?? null,
    audioCodec: audioTrack?.codec ?? null,
    hasAudio: Boolean(audioTrack),
    channels: audioTrack?.numberOfChannels ?? 2,
    sampleRate: audioTrack?.sampleRate ?? 44100,
  };
}

/**
 * Which video codecs to ask for, best first, per container.
 *
 * mediabunny takes the first codec the browser can encode, and Chrome offers VP9 for MP4. The
 * result was an .mp4 holding VP9: played in Chrome, refused by QuickTime and by Photos on the very
 * iPhone it was converted for (production, Oct 2026). H.264 is what "MP4" means to a person.
 */
export function codecPreference(container: Container): VideoCodec[] {
  switch (container) {
    case 'mp4':
    case 'mov':
      return ['avc', 'hevc', 'vp9', 'av1'];
    case 'webm':
      return ['vp9', 'vp8', 'av1'];
    default:
      return [];
  }
}

/**
 * Which codecs may be COPIED into a container without re-encoding.
 *
 * Narrower than what the container can technically hold: MP4 can carry VP9, and mediabunny will
 * happily remux it, but QuickTime and Photos will not play it. "MP4" to a person means a file that
 * opens everywhere, so only H.264 and HEVC pass through untouched; anything else is transcoded.
 */
/**
 * Sound an MP4 or MOV may carry as it is. Opus and Vorbis are legal there, and Chrome plays them,
 * but QuickTime, iPhone and most editors do not: a WebM turned into MP4 kept its Vorbis and played
 * silent (tester, 7 Dec 2026). Anything else is re-encoded to AAC.
 * Decision, 2026-12-30: when no AAC encoder can be loaded the tools refuse and say what to do (`soundCodec`); a film
 * silent on an iPhone and called saved is the defect itself, so Opus is no fallback here.
 */
export function playableAudio(container: Container, codec: string): boolean {
  return container !== 'mp4' && container !== 'mov' ? true : codec === 'aac' || codec === 'mp3';
}

export function copyableCodecs(container: Container): VideoCodec[] {
  switch (container) {
    case 'mp4':
    case 'mov':
      return ['avc', 'hevc'];
    case 'webm':
      return ['vp8', 'vp9', 'av1'];
    default:
      return [];
  }
}

/**
 * How one encode attempt is configured, and what the next one changes after a failure.
 *
 * Measured on production, Oct 2026: 30 of the ~60 tool failures in four weeks were one sentence,
 * "This specific encoder configuration (avc1.640028 … 1920x1080, hardware acceleration:
 * prefer-hardware) is not supported by this browser". The codec had been chosen by a check that
 * asked about neither the frame size nor the hardware, and the encode then insisted on both. On a
 * machine without a hardware encoder for that size the browser refuses, and the person got an
 * error instead of a slower file. Seven more were MP3 extractions dying on a timestamp of
 * −0.0000023 s — rounding in the resampler, one sample before zero.
 */
export interface Attempt {
  acceleration: 'prefer-hardware' | 'no-preference' | 'prefer-software';
  /** Start a millisecond in, so a sample rounded to just below zero is dropped, not fatal. */
  nudgeStart: boolean;
  /**
   * Copy the packets instead of decoding them: no decoder, no encoder. The cut begins at the
   * keyframe at or before the in-point, so the clip may start a moment early.
   */
  copy?: boolean;
}

/**
 * The browser accepted a hardware configuration and then refused to run it. mediabunny ended that
 * sentence with "by this browser" until 1.54 and with "in this environment" since 1.66 (bumped 19 Nov
 * 2026): a rule on the ending kept this retry dead for five weeks, and a person on /tools/video-compressor/
 * read the raw codec string (12 Dec). So the rule is on the part that names the hardware, and
 * `codec.test.ts` fills the sentence of the installed library and expects the retry.
 */
const HARDWARE_REFUSAL = /hardware acceleration: prefer-hardware\) is not supported|failed to initialize video encode accelerator/i;
/**
 * A codec that said yes to `isConfigSupported` and failed on the first real frame. Chrome words it
 * "Unsupported configuration. Check isConfigSupported() prior to calling configure()" (an
 * OperationError, raised by a decoder or encoder after the probe passed); mid-stream it is
 * "Decoding error". Measured: 109 `tool_failed` events in 28 days, from two people.
 * Safari words a decoder dying "EncodingError: Decoder failure" (12 people in 7 days to 6 Dec 2026, all
 * Safari, iOS 17-27 and macOS 26); until then it matched nothing here, so it got no copy retry and no
 * readable message.
 * "This specific encoder configuration (…)" is mediabunny refusing before the first frame. After the
 * hardware retry it means no encoder here takes that size: copy when the cut allows it, else the sentence.
 */
const CODEC_REFUSAL = /unsupported configuration|decoding error|decoder failure|specific encoder configuration \(/i;

/**
 * The attempt to make after `error`, or null when another try would fail the same way.
 * `canCopy`: the request needs no pixel changed, so a keyframe-snapped copy is a valid last resort.
 */
export function nextAttempt(error: unknown, current: Attempt, canCopy = false): Attempt | null {
  const message = error instanceof Error ? error.message : String(error);
  if (current.acceleration === 'prefer-hardware' && HARDWARE_REFUSAL.test(message)) {
    return { ...current, acceleration: 'no-preference' };
  }
  // The hardware encoder took the configuration and died at work. 'no-preference' may pick the same
  // one again, so this retry names software.
  if (isEncoderFailure(error) && !current.copy && current.acceleration !== 'prefer-software') {
    return { ...current, acceleration: 'prefer-software' };
  }
  if (!current.nudgeStart && /timestamps must be non-negative/i.test(message)) {
    return { ...current, nudgeStart: true };
  }
  if (CODEC_REFUSAL.test(message)) {
    // The encoder may be the one that refused: software is one cheap try (it fails in the first
    // second). A decoder error mid-stream says nothing about the encoder, so it skips that.
    if (current.acceleration === 'prefer-hardware' && /unsupported configuration/i.test(message)) {
      return { ...current, acceleration: 'no-preference' };
    }
    if (canCopy && !current.copy) return { ...current, copy: true };
  }
  return null;
}

/**
 * Whether the request could be met by copying packets: nothing about the picture or sound is
 * asked to change, the container takes the source codecs as they are, and there is a video track
 * to cut. Pure, so the choice is testable without a browser.
 */
export function canCopyTrim(
  options: Pick<
    EncodeOptions,
    'container' | 'width' | 'height' | 'fit' | 'videoBitrate' | 'audioBitrate' | 'mono' | 'quality' | 'discardVideo'
  >,
  source: { videoCodec: string | null; audioCodec: string | null; audioSupported: (codec: string) => boolean },
): boolean {
  if (isAudioOnly(options.container) || options.discardVideo) return false;
  if (options.width || options.height || options.fit || options.videoBitrate || options.audioBitrate) return false;
  if (options.mono || options.quality) return false;
  if (!source.videoCodec || !(copyableCodecs(options.container) as string[]).includes(source.videoCodec)) return false;
  return !source.audioCodec || source.audioSupported(source.audioCodec);
}

/** What the person is told when every attempt was refused: no codec jargon, one thing to try. */
export const CODEC_REFUSED_MESSAGE =
  'This browser cannot process that video (its codec or settings are not supported here). ' +
  'Try desktop Chrome, or convert the video to a standard H.264 MP4 first.';

export const isCodecRefusal = (error: unknown) =>
  CODEC_REFUSAL.test(error instanceof Error ? error.message : String(error));

/** One line for the `tool_failed` event: what was attempted, never a name or a byte of content. */
export function describeAttempt(
  attempt: Attempt,
  facts: { src?: string; out?: string },
): string {
  const how = attempt.copy ? 'copy' : `enc/${attempt.acceleration === 'prefer-hardware' ? 'hw' : 'sw'}`;
  return [how, facts.src && `src=${facts.src}`, facts.out && `out=${facts.out}`].filter(Boolean).join(' ');
}

/** The size the encoder will actually be asked for, so the capability check asks the same thing. */
export function outputSize(
  source: { width: number; height: number },
  box: { width?: number; height?: number },
): { width: number; height: number } | undefined {
  if (!source.width || !source.height) return undefined;
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  if (box.width && box.height) return { width: even(box.width), height: even(box.height) };
  if (box.width) return { width: even(box.width), height: even((source.height * box.width) / source.width) };
  if (box.height) return { width: even((source.width * box.height) / source.height), height: even(box.height) };
  return { width: even(source.width), height: even(source.height) };
}

/** The codec this browser will actually use for `container`, or null when it can encode none. */
export async function encodableCodec(container: Container, size?: { width: number; height: number }) {
  const library = await loadMediabunny();
  const wanted = codecPreference(container);
  if (!wanted.length) return null;
  return library.getFirstEncodableVideoCodec(wanted, size);
}

/** Every attempt refused for a codec reason becomes one readable sentence; the raw text rides in `context`. */
/**
 * The file stopped being readable mid-way: moved or renamed, still syncing from a cloud folder, or on
 * a disk that went away. Chrome says «TypeError: network error» for a File it can no longer read,
 * Safari «NotReadableError», both «NotFoundError». 23 failures in 14 days to 19 Nov 2026, all at the
 * last step, each reported as a bare exception name.
 */
export const FILE_LOST_MESSAGE =
  'The browser lost access to the file while reading it (moved, still syncing from a cloud folder, or on a disk that went away). Copy it to a local folder and choose it again.';

/**
 * The line shown when a picked file cannot be opened: an empty file says so, and a reason that ends
 * in a full stop does not get a second one («format..», tester 7 Dec 2026).
 */
export function cannotReadMessage(file: File, error: unknown, hint = ''): string {
  if (file.size === 0) return 'That file is empty (0 bytes). Choose another one.';
  const reason = error instanceof Error ? error.message.trim().replace(/[.\s]+$/, '') : '';
  return `${reason ? `Could not read that file — ${reason}.` : 'Could not read that file.'}${hint ? ` ${hint}` : ''}`;
}

export function isFileLost(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'NotReadableError' ||
    error.name === 'NotFoundError' ||
    (error.name === 'TypeError' && /^network error$/i.test(error.message))
  );
}

function describeFailure(error: unknown, tried: string[]): Error {
  // An error that already carries what the browser said (`soundDecodeError`) keeps it for `tool_failed`.
  const told = (error as { context?: string } | null)?.context;
  const raw = told ?? (error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  const out = isCodecRefusal(error)
    ? new Error(CODEC_REFUSED_MESSAGE, { cause: error })
    : explainFailure(error)
      ? new Error(explainFailure(error) as string, { cause: error })
      : error instanceof Error
        ? error
        : new Error(raw);
  (out as Error & { context?: string }).context = `${tried.join(' > ')} | ${raw}`.slice(0, 190);
  return out;
}

/** A track's packets that start in [from, to), in order. */
async function* packetsBetween(sink: EncodedPacketSink, from: number, to: number): AsyncGenerator<EncodedPacket, void> {
  const first = (await sink.getPacket(from)) ?? (await sink.getFirstPacket());
  if (!first) return;
  for await (const packet of sink.packets(first)) {
    if (packet.timestamp >= to) return;
    if (packet.timestamp >= from) yield packet;
  }
}

/**
 * The cut without decoding: packets from the keyframe at or before the in-point to the out-point,
 * moved to time zero. It runs when this browser's decoder or encoder refuses the file — a copy
 * needs neither. The clip may begin a moment early (the length of the group of pictures).
 */
export async function copyTrimmed(
  file: File,
  options: EncodeOptions,
  format: () => InstanceType<typeof import('mediabunny').OutputFormat>,
  library: typeof import('mediabunny'),
): Promise<{ buffer: PieceSink; startedEarly: number }> {
  const { Input, Output, StreamTarget, BlobSource, ALL_FORMATS, EncodedPacketSink, EncodedVideoPacketSource, EncodedAudioPacketSource } = library;
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const sink = new PieceSink();
  const output = new Output({ format: format(), target: new StreamTarget(sink.stream(), { chunked: true }) });
  const video = await input.getPrimaryVideoTrack();
  const audio = options.discardAudio ? null : await input.getPrimaryAudioTrack();
  if (!video) throw new Error('That file has no video track.');
  const start = options.trim?.start ?? 0;
  const end = options.trim?.end ?? Infinity;

  const videoSink = new EncodedPacketSink(video);
  const key = (await videoSink.getKeyPacket(start, { verifyKeyPackets: true })) ?? (await videoSink.getFirstPacket());
  if (!key) throw new Error('That file has no video track.');
  const origin = key.timestamp;

  const videoSource = new EncodedVideoPacketSource(video.codec as VideoCodec);
  // A phone writes a portrait clip as a lying picture plus this turn; without it the copy lies on its side.
  output.addVideoTrack(videoSource, {
    rotation: await video.getRotation(),
    flip: await video.getFlip(),
    transformationMatrix: (await video.getTransformationMatrix()) ?? undefined,
  });
  const audioSource = audio ? new EncodedAudioPacketSource(audio.codec as never) : null;
  if (audio && audioSource) output.addAudioTrack(audioSource);
  await output.start();

  // Sound goes in beside the picture, and its track closes when it ends: the writer holds one track's
  // packets until every open track has reached their time.
  const audioMeta = { decoderConfig: (await audio?.getDecoderConfig()) ?? undefined };
  const sound = audio && packetsBetween(new EncodedPacketSink(audio), origin, end);
  let next = await sound?.next();
  const soundUpTo = async (time: number) => {
    while (sound && next && !next.done && next.value.timestamp <= time) {
      await audioSource?.add(next.value.clone({ timestamp: next.value.timestamp - origin }), audioMeta);
      next = await sound.next();
    }
    if (next?.done) {
      audioSource?.close();
      next = undefined;
    }
  };

  const videoMeta = { decoderConfig: (await video.getDecoderConfig()) ?? undefined };
  for await (const packet of videoSink.packets(key)) {
    if (packet.timestamp >= end) break;
    await soundUpTo(packet.timestamp);
    await videoSource.add(packet.clone({ timestamp: packet.timestamp - origin }), videoMeta);
    options.onProgress?.(Math.min(0.9, (packet.timestamp - origin) / Math.max(0.001, end - origin)));
  }
  videoSource.close();
  await soundUpTo(Infinity);

  await output.finalize();
  if (!sink.size) throw new Error('The encoder produced no data.');
  options.onProgress?.(1);
  return { buffer: sink, startedEarly: Math.max(0, start - origin) };
}

export async function encode(file: File, options: EncodeOptions): Promise<Blob> {
  return (await encodeDetailed(file, options)).blob;
}

export async function encodeDetailed(file: File, options: EncodeOptions): Promise<EncodeResult> {
  const library = await loadMediabunny();
  const {
    Input,
    Output,
    Conversion,
    StreamTarget,
    BlobSource,
    ALL_FORMATS,
    Mp4OutputFormat,
    WebMOutputFormat,
    MovOutputFormat,
    WavOutputFormat,
    Mp3OutputFormat,
    OggOutputFormat,
  } = library;

  // LAME, loaded only when someone asks for MP3 — no reason to ship an encoder to people
  // converting to WAV.
  if (options.container === 'mp3') {
    const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
    registerMp3Encoder();
  }

  const quality = options.quality
    ? {
        very_low: library.QUALITY_VERY_LOW,
        low: library.QUALITY_LOW,
        medium: library.QUALITY_MEDIUM,
        high: library.QUALITY_HIGH,
        very_high: library.QUALITY_VERY_HIGH,
      }[options.quality]
    : undefined;

  const format = {
    mp4: () => new Mp4OutputFormat(),
    webm: () => new WebMOutputFormat(),
    mov: () => new MovOutputFormat(),
    wav: () => new WavOutputFormat(),
    mp3: () => new Mp3OutputFormat(),
    ogg: () => new OggOutputFormat(),
  }[options.container];

  // Only for reading what the file holds; each attempt opens its own.
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);

  const dropVideo = options.discardVideo || isAudioOnly(options.container);

  // A number aims at a size; a quality name aims at a look. The number wins when both are given,
  // because a size target is a hard constraint and a quality preference is not.
  const videoBitrate = options.videoBitrate ?? quality;

  // Decided once, up front. This was previously inferred from `Object.keys(video).length` after the
  // object had been mutated twice — order-dependent, and silently wrong the moment a video key that
  // does not imply a transcode gets added.
  const transcode =
    !dropVideo &&
    Boolean(options.width || options.height || options.fit || videoBitrate || options.forceTranscode || options.bakeTransform || options.crop);

  const sourceTrack = dropVideo ? null : await input.getPrimaryVideoTrack();
  // A source codec the container should not carry (VP9 into MP4) forces a transcode even when
  // nothing else asked for one; otherwise the "conversion" is a remux that plays only in Chrome.
  const sourceCodec = sourceTrack?.codec ?? null;
  const foreign = Boolean(sourceCodec && !copyableCodecs(options.container).includes(sourceCodec));
  // A plain trim is a copy too: mediabunny 1.66 starts it at the keyframe before the in-point and hides
  // the lead-in with an edit list. Naming a codec for it re-encoded HEVC (the usual iPhone clip) in the
  // mode that promises a copy, and called a copied H.264 clip re-encoded (measured 25 Dec 2026).
  const reencode = transcode || foreign;
  // "Longest edge", literally, and never upward. A 1080×1920 Reel asked for "720p" used to come out
  // 1280×2276: 2.8× the pixels, a forced transcode, a larger file.
  const srcW = sourceTrack?.displayWidth ?? 0;
  const srcH = sourceTrack?.displayHeight ?? 0;
  const portrait = srcH > srcW;
  const box: { width?: number; height?: number } = options.fit
    ? { width: options.width, height: options.height }
    : options.width
      ? portrait
        ? { height: Math.min(options.width, srcH || options.width) }
        : { width: Math.min(options.width, srcW || options.width) }
      : {};

  const size = outputSize({ width: srcW, height: srcH }, box);
  const codec = reencode && !dropVideo ? await encodableCodec(options.container, size) : null;
  // Hardware where this exact configuration is accepted — 180 fps against 34 on an M5 at 1080p,
  // and the software encoder overshot the bitrate threefold — and whatever the browser has where
  // it is not. Asking first is cheaper than failing; `nextAttempt` covers a browser that says yes
  // and then refuses anyway.
  const hardware =
    codec !== null &&
    (await library
      .canEncodeVideo(codec, {
        ...size,
        ...(typeof videoBitrate === 'number' ? { bitrate: videoBitrate } : {}),
        hardwareAcceleration: 'prefer-hardware',
      })
      .catch(() => false));

  const turn = {
    ...(options.rotate && { rotate: options.rotate }),
    ...(options.flip && { flip: true }),
    // A crop is in display pixels (after rotation): draw the turn into the frames so they agree.
    ...((options.bakeTransform || options.crop) && { allowTransformationMetadata: false }),
    ...(options.crop && { crop: options.crop }),
  };
  const videoFor = (attempt: Attempt) =>
    dropVideo
      ? { discard: true as const }
      : reencode
        ? {
            ...(codec && { codec }),
            ...(box.width && { width: box.width }),
            ...(box.height && { height: box.height }),
            ...(options.fit && { fit: options.fit }),
            ...(videoBitrate && { bitrate: videoBitrate }),
            ...(options.forceTranscode && { forceTranscode: true }),
            ...turn,
            hardwareAcceleration: attempt.acceleration,
          }
        : turn;

  // WAV is uncompressed: sample rate × bit depth × channels, with no bitrate to choose. Every other
  // container here has one. Testing `isAudioOnly` instead used to lump MP3 and OGG in with WAV, and
  // a second spread bolted the bitrate back on for MP3 only — leaving OGG silently unset while the
  // page that offers an OGG bitrate predicted a size based on it.
  // Only an explicit audio bitrate re-encodes the sound. Inheriting the VIDEO quality name here made
  // mediabunny transcode AAC into AAC on every "pick a quality" compression: slower, lossy, pointless.
  const audioBitrate = options.container === 'wav' ? undefined : options.audioBitrate;

  const sourceAudio = options.discardAudio ? null : await input.getPrimaryAudioTrack();
  const audioToAac = Boolean(sourceAudio && !playableAudio(options.container, sourceAudio.codec ?? ''));
  // A film whose sound has no decoder here (Safari before 26): a bitrate would make mediabunny decode it and,
  // failing that, drop it. Left alone it is copied; where a copy would not play, `soundByHand` reads it.
  const undecodable = Boolean(sourceAudio && !dropVideo && !(await sourceAudio.canDecode().catch(() => false)));
  let soundByHand = undecodable && audioToAac, countSound = false;
  const soundOptions = () => options.discardAudio
    ? { discard: true as const }
    : {
        // Named whenever the sound is encoded: left to choose, mediabunny takes Opus where AAC is missing (sound-codec.ts).
        ...((audioToAac || (!undecodable && (audioBitrate || options.mono) && (options.container === 'mp4' || options.container === 'mov'))) && { codec: 'aac' as const }),
        ...(!undecodable && audioBitrate && { bitrate: audioBitrate }),
        ...(!undecodable && options.mono && { numberOfChannels: 1 }),
      };

  const run = async (attempt: Attempt): Promise<PieceSink | null> => {
    // A fresh input and output per attempt: a failed conversion leaves both half-consumed.
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    noteInput(input);
    const sink = new PieceSink();
    const output = new Output({ format: format(), target: new StreamTarget(sink.stream(), { chunked: true }) });
    const video = videoFor(attempt), sound = soundOptions();
    // Read by hand, the main sound is left out of the conversion; the film's other soundtracks go through it as before.
    let heard = 0;
    const main = soundByHand ? { discard: true as const }
      : { ...sound, process: (sample: AudioSample) => { heard = Math.max(heard, sample.timestamp + sample.duration); return sample; } };
    const audio = soundByHand || countSound ? (track: InputTrack) => (track.id === sourceAudio?.id ? main : sound) : sound;
    const trim = attempt.nudgeStart
      ? { start: (options.trim?.start ?? 0) + 0.001, ...(options.trim && { end: options.trim.end }) }
      : options.trim;
    const feed = soundByHand ? await (await import('./sound/add-sound')).addSound(input, output, file, trim, audioBitrate) : null;

    const conversion = await Conversion.init({
      input,
      output,
      // A sound file holds one soundtrack: the film's own, where the first in the file may be a commentary.
      ...(dropVideo && { tracks: 'primary' as const }),
      ...(feed ? { trim: feed.trim, composable: true } : trim ? { trim } : {}),
      // An empty options object would still force a transcode; omitting it lets mediabunny copy
      // the track through untouched when nothing about it needs to change.
      ...(Object.keys(video).length ? { video } : {}),
      ...(soundByHand || countSound || Object.keys(sound).length ? { audio } : {}),
    });

    // Still «valid» when the sound can be copied, and the film would come out with no picture.
    const noPicture = conversion.discardedTracks.find(({ track }) => track.id === sourceTrack?.id)?.reason;
    if (noPicture === 'undecodable_source_codec' || noPicture === 'unknown_source_codec') throw cannotDecodeVideoError();
    if (noPicture && conversion.isValid) throw new Error(CODEC_REFUSED_MESSAGE);
    // Valid too with the picture alone: a film that lost its sound must not be saved as a success. A second
    // sound track (an iPhone's spatial one) may go.
    const noSound = !options.discardAudio && !dropVideo && !feed && conversion.discardedTracks.find(({ track }) => track.id === sourceAudio?.id)?.reason;
    // A cut with no sound in it loses none.
    if (noSound && sourceAudio && await (await import('./audio-io')).hasPackets(sourceAudio, trim?.start ?? 0, trim?.end ?? Infinity)) throw noSound === 'no_encodable_target_codec' ? noSoundEncoderError() : soundLostError(file);
    if (!conversion.isValid) {
      const reasons = conversion.discardedTracks
        .map((track: { reason?: string }) => track.reason)
        .filter(Boolean)
        .join(', ');
      if (dropVideo && reasons.includes('undecodable_source_codec')) {
        // No AudioDecoder here (Safari before 26): the sound has other doors.
        return (await import('./audio-tools/extract-sound')).extractSound(file, options);
      }
      throw new Error(
        reasons
          ? `This file cannot be converted that way (${reasons}).`
          : 'This file cannot be converted to that format in your browser.',
      );
    }

    if (options.onProgress) conversion.onProgress = options.onProgress;
    if (feed) await feed.write(conversion);
    else await conversion.execute();
    if (!sink.size) return null;
    // Sound copied for want of a decoder has none to stop early.
    if (sourceAudio && !feed && !undecodable) {
      const { endedEarly, soundCutShort } = await import('./sound/cut-short'); // it reads through this file
      const start = trim?.start ?? Math.max(0, await (dropVideo ? sourceAudio : input).getFirstTimestamp());
      if (countSound ? await endedEarly(sourceAudio, heard, start, trim?.end)
        : await soundCutShort(sink.peek(CONTAINER_MIME[options.container]), sourceAudio, conversion.utilizedTracks, start, trim?.end)) {
        if (dropVideo) return (await import('./audio-tools/extract-sound')).extractSound(file, options);
        if (options.container === 'mp4' || options.container === 'mov') soundByHand = true;
        // The one missing may be another soundtrack, which gave nothing: once more, with the main one counted on its way.
        else if (!countSound && conversion.utilizedTracks.filter((track) => track.isAudioTrack()).length > 1) countSound = true;
        else throw soundLostError(file);
        return run(attempt);
      }
    }
    return sink;
  };

  const audioTrack = dropVideo || options.discardAudio ? null : await input.getPrimaryAudioTrack().catch(() => null);
  const canCopy =
    Boolean(options.trim) &&
    canCopyTrim(options, {
      videoCodec: sourceCodec,
      audioCodec: audioTrack?.codec ?? null,
      audioSupported: (codec) =>
        (format().getSupportedAudioCodecs() as string[]).includes(codec) && playableAudio(options.container, codec),
    });

  // What failed, for the next regression to be diagnosable. Codec strings and sizes only.
  const facts = {
    src: sourceCodec
      ? `${(await sourceTrack?.getCodecParameterString().catch(() => null)) ?? sourceCodec} ${srcW}x${srcH}` +
        (audioTrack ? ` a=${audioTrack.codec}` : '')
      : undefined,
    out: codec ? `${codec} ${size ? `${size.width}x${size.height}` : ''}`.trim() : undefined,
  };

  let attempt: Attempt | null = { acceleration: hardware ? 'prefer-hardware' : 'no-preference', nudgeStart: false };
  let buffer: PieceSink | null = null;
  let startedEarly: number | undefined;
  const tried: string[] = [];
  // The software retry may be refused in words of its own; the person reads about the first failure.
  let encoderFailure: unknown;
  while (attempt) {
    tried.push(describeAttempt(attempt, facts));
    try {
      if (attempt.copy) {
        const copied = await copyTrimmed(file, options, format, library);
        buffer = copied.buffer;
        startedEarly = copied.startedEarly;
      } else {
        buffer = await run(attempt);
      }
      break;
    } catch (error) {
      if (isEncoderFailure(error)) encoderFailure ??= error;
      // canDecode() said yes and the sound decoder stopped partway: the browser's other decoder may read all of it.
      if (dropVideo && !options.trim && isDecoderStop(error) && (options.container === 'mp3' || options.container === 'wav')) {
        const { extractSound } = await import('./audio-tools/extract-sound');
        buffer = await extractSound(file, options).catch(() => { throw describeFailure(error, tried); });
        break;
      }
      const next = nextAttempt(error, attempt, canCopy);
      if (next) {
        attempt = next;
        continue;
      }
      throw describeFailure(encoderFailure ?? error, tried);
    }
  }
  if (!buffer) throw new Error('The encoder produced no data.');

  return {
    blob: buffer.blob(CONTAINER_MIME[options.container]),
    copiedVideo: (!reencode && !dropVideo) || startedEarly !== undefined,
    ...(startedEarly !== undefined && { startedEarly }),
  };
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // The download resolves the blob URL asynchronously; revoking it on the next line raced that in
  // browsers that do not snapshot the blob at click time.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** `1:04.5` — clip lengths are chosen to the tenth, so the tenth is shown. */
export function preciseClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
