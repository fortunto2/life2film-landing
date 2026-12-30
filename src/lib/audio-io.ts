/**
 * Sound in and out of the canvas renderers: one decode of a track to 48 kHz stereo, and one way to
 * hand stereo samples to the encoder. Shared by redraw, ranges and split-screen.
 */
import type { AudioBufferSource, InputAudioTrack } from 'mediabunny';
import { isFileLost, loadMediabunny } from './encode';
import { markSoundFailure, soundLostError } from './failure-text';
import { UNREAD_TAIL, unreadTail } from './sound/sound-end';
import { JITTER, type Piece } from './sound/timed';
import { lastSource, noteInput } from './source-facts';
import { track as report } from './track';

export const RATE = 48_000;

/**
 * Where a decoded buffer that starts at `timestamp` (seconds of the track) goes when the render
 * starts at `from`: `when` into the render, skipping `offset` of the buffer's own head.
 */
export function placeBuffer(timestamp: number, from: number): { when: number; offset: number } {
  return timestamp >= from ? { when: timestamp - from, offset: 0 } : { when: 0, offset: from - timestamp };
}

/**
 * What an audio decoder yields, up to the point it throws. canDecode() only checks the codec's
 * configuration, so Safari's AAC decoder ("EncodingError: Decoder failure", "InternalAudioDecoderCocoa
 * decoding failed") and Android's ("Decoding error.") pass it and fail on a packet in the middle
 * of the file: 10 people of 10 in the 7 days to 2 Dec 2026, in 6 tools that render a video with its
 * sound, and each lost the whole render for a sound track. The sound decoded so far is kept; the
 * rest of the render is silent.
 * `onStop` hears the decoder's error, so a caller can tell that silence from a track that ended.
 */
export async function* decodedUntilFailure<T>(source: AsyncIterable<T>, onStop?: (error: unknown) => void): AsyncGenerator<T> {
  try {
    yield* source;
  } catch (error) {
    // A file the browser lost is not a decoder fault: silence would hide it, so it still fails.
    if (isFileLost(error)) throw error;
    // The picture is what the person came for; the sound ends where the decoder gave up.
    onStop?.(error);
  }
}

/**
 * Left and right at 48 kHz. `stopped` is there only when the decoder gave up: `at` is the second the
 * sound ends, and what follows is silence nobody recorded. A track that simply ends has none.
 */
export type Stereo = [Float32Array, Float32Array] & { stopped?: SoundStop };

/**
 * A film's sound: its track, and the file to read it from when WebCodecs cannot. With `file` null there is
 * no second way: a track that cannot be read is then the same as none, and the caller looks elsewhere.
 * `whole` skips the decoder, for a track it has already given up on.
 */
export interface Sound { track: InputAudioTrack; file: File | null; whole?: boolean }

const decodes = (track: InputAudioTrack): Promise<boolean> => track.canDecode().catch(() => false);

/** Kept per track: a montage asks for the sound of one clip once per shot. */
const whole = new WeakMap<InputAudioTrack, Promise<Piece>>();

/**
 * The whole track through decodeAudioData, at its second of the film. Safari before 26 has no AudioDecoder
 * but reads AAC and MP3 this way. Throws `soundLostError` when that fails too: a film whose sound was
 * lost must not be saved as a success.
 */
function wholeSound(track: InputAudioTrack, file: File): Promise<Piece> {
  let found = whole.get(track);
  if (!found) {
    found = (async () => {
      const timestamp = Math.max(0, await track.getFirstTimestamp());
      const ctx = new OfflineAudioContext(1, 1, track.sampleRate);
      const viaCopy = async () => ctx.decodeAudioData(await copiedSound(file, timestamp));
      const viaFile = async () => ctx.decodeAudioData(await fileOfOneSound(file));
      return { buffer: await firstThatWorks(isVideoFile(file) ? [viaCopy, viaFile] : [viaFile]), timestamp };
    })().catch((error) => { throw soundLostError(file, error); });
    whole.set(track, found);
  }
  return found;
}

/**
 * Let go of a sound `wholeSound` read: 10 minutes of stereo are 230 MB. For a render that reads each film once;
 * a montage, which asks once per shot, keeps it.
 */
export const releaseSound = (sound: Sound | null): void => { if (sound) whole.delete(sound.track); };

/** Refuse a film whose sound between two seconds cannot be read before its picture is rendered, not after. */
export async function requireSound(sound: Sound | null, from = 0, to = Infinity): Promise<void> {
  if (sound?.file && !(await decodes(sound.track)) && (await hasPackets(sound.track, from, to))) await wholeSound(sound.track, sound.file);
}

/** Whether the track has more than `least` seconds of sound between two seconds, decoded or not. */
export async function hasPackets(track: InputAudioTrack, from: number, to: number, least = JITTER): Promise<boolean> {
  const { EncodedPacketSink } = await loadMediabunny();
  const sink = new EncodedPacketSink(track);
  let sound = 0;
  for (let p = (await sink.getPacket(from)) ?? (await sink.getFirstPacket()); p && p.timestamp < to; p = await sink.getNextPacket(p)) {
    sound += Math.max(0, Math.min(to, p.timestamp + p.duration) - Math.max(from, p.timestamp));
    // A packet well inside counts even without a length of its own, as some WebM files have them.
    if (sound > least || (p.timestamp > from + least && p.timestamp < to - least)) return true;
  }
  return false;
}

/** Where the reading of a sound ended before the sound did, in its own seconds. `lost`: how much of it was not read. `clipped`: only a last moment, which is no loss. */
export interface SoundStop { error: unknown; at: number; lost: number; clipped: boolean }

/** `unreadTail` of the sound a track has between two seconds: the silence before it starts is not sound. */
export async function forgivenTail(track: InputAudioTrack, from: number, to: number, forgiven = UNREAD_TAIL): Promise<number> {
  return unreadTail(Math.min(to, await track.computeDuration()) - Math.max(from, await track.getFirstTimestamp()), forgiven);
}

/**
 * Decoded pieces of the sound from second `from` to `to`, each with its timestamp. Where the decoder cannot
 * read, or gives up partway, the rest comes from `wholeSound`. When that cannot read it either, a sound that
 * gave nothing is refused; for one that gave a part, `onStop` hears why it stopped and at which second, and
 * whether that is a loss: the one place that decides it, for every tool.
 */
export async function* soundPieces({ track, file, whole: skipDecoder }: Sound, from = 0, to = Infinity, onStop?: (stop: SoundStop) => void, forgiven = UNREAD_TAIL): AsyncGenerator<Piece> {
  let end = from, gaveUp: { error: unknown } | undefined;
  // Both ways may hand over what ends before `from`: it is not heard, so it must not count as the sound.
  const early = (second: number) => second <= from + 1e-6;
  // What may be missing at the end: a clipped last packet, not a good part of a short shot.
  const due = Math.min(to, await track.computeDuration()), tail = await forgivenTail(track, from, to, forgiven);
  const tell = (error: unknown) => onStop?.({ error, at: end, lost: Math.max(0, due - end), clipped: end > from && due - end <= tail });
  if (!skipDecoder && (await decodes(track))) {
    const { AudioBufferSink } = await loadMediabunny();
    let heard = false, stop: { error: unknown } | undefined;
    for await (const piece of decodedUntilFailure(new AudioBufferSink(track).buffers(from, to), (error) => { stop = { error }; })) {
      if (early(piece.timestamp + piece.buffer.duration)) continue;
      heard = true;
      end = piece.timestamp + piece.buffer.duration;
      yield piece;
    }
    // Some decoders end early with no error: right where the track is quiet, a failure where it has more packets.
    if (!stop) {
      if ((heard && due - end <= tail) || !(await hasPackets(track, end, to))) return;
      stop = { error: new Error('the decoder ended before the sound did') };
    }
    if (!file) { tell(stop.error); return; }
    if (heard) gaveUp = stop;
  }
  // Nothing was read and there is nothing to read: a part of the film with no sound in it is no loss.
  if (!file || (!gaveUp && !(await hasPackets(track, from, to)))) return;
  let read: Piece;
  try {
    read = await wholeSound(track, file);
  } catch (error) {
    if (!gaveUp || isFileLost(error)) throw error;
    tell(gaveUp.error);
    return;
  }
  const { buffer, timestamp } = read;
  const { sampleRate, numberOfChannels } = buffer;
  const first = gaveUp ? Math.round((end - timestamp) * sampleRate) : Math.floor(from - timestamp) * sampleRate;
  let given = !!gaveUp;
  for (let i = Math.max(0, first); i < buffer.length && timestamp + i / sampleRate < to; i += sampleRate) {
    const piece = new AudioBuffer({ length: Math.min(sampleRate, buffer.length - i), numberOfChannels, sampleRate });
    for (let c = 0; c < numberOfChannels; c++) piece.getChannelData(c).set(buffer.getChannelData(c).subarray(i, i + piece.length));
    if (early(timestamp + (i + piece.length) / sampleRate)) continue;
    given = true;
    yield { buffer: piece, timestamp: timestamp + i / sampleRate };
  }
  // The second way may stop short too, and it says nothing. A clipped tail is forgiven to a sound that gave some of itself.
  if (given) end = Math.max(end, timestamp + buffer.duration);
  if (given ? due - end > tail : await hasPackets(track, from, to)) tell(gaveUp?.error ?? new Error('the sound was not read to its end'));
}

/**
 * A track's sound from `from` (default 0) for `duration`, resampled to 48 kHz stereo, through an optional node chain
 * (`chain` gets the context and returns the node the sources connect to). Null when there is none to hear.
 */
export async function trackStereo(
  sound: Sound | null,
  duration: number,
  chain?: (ctx: OfflineAudioContext) => AudioNode,
  from = 0,
): Promise<Stereo | null> {
  if (!sound) return null;
  const off = new OfflineAudioContext(2, Math.max(1, Math.round(duration * RATE)), RATE);
  const into = chain ? chain(off) : off.destination;
  const play = (buffer: AudioBuffer, when: number, offset = 0) => {
    const s = off.createBufferSource();
    s.buffer = buffer;
    s.connect(into);
    s.start(when, offset);
  };
  const decoded: Piece[] = [];
  let stopped: Stereo['stopped'];
  const onStop = (stop: SoundStop) => {
    stopped = { ...stop, at: Math.max(0, stop.at - from) };
    report('sound_stopped', { cfg: `src=${lastSource()}` }, { at_s: Math.round(stopped.at), of_s: Math.round(duration) });
  };
  for await (const { buffer, timestamp } of soundPieces(sound, from, from + duration, onStop)) {
    decoded.push({ buffer, timestamp });
  }
  if (!decoded.length) {
    if (stopped && sound.file) throw soundLostError(sound.file, stopped.error);
    return null;
  }
  // Joined into a few long sources: one node per AAC frame (~8,400 for 3 minutes) made startRendering
  // take 52 of the 68 s that remove-background-noise needed for a 3-min MP4 (10 Dec 2026), and people
  // left at a frozen bar.
  const runs = joined(decoded, from);
  decoded.length = 0; // the runs hold the sound now: a second copy of a long film's sound is what a phone lacks
  for (const run of runs) play(run.buffer, run.when - from, run.offset);
  return Object.assign(await finish(off), stopped && { stopped });
}


/**
 * Buffers that follow each other, copied into one AudioBuffer per run, each at its own second of the
 * track: `when`, skipping `offset` of its head where sound before it (or before `from`) already is.
 * Until 24 Dec 2026 they were laid end to end from 0, so sound that starts late or has a hole ran
 * ahead of the picture by the length of every hole before it.
 */
function joined(list: Piece[], from: number): Array<{ buffer: AudioBuffer; when: number; offset: number }> {
  const out: Array<{ buffer: AudioBuffer; when: number; offset: number }> = [];
  let end = from;
  for (let i = 0; i < list.length; ) {
    const { sampleRate, numberOfChannels } = list[i].buffer;
    const start = list[i].timestamp;
    const follows = ({ buffer: b, timestamp }: Piece, at: number) =>
      b.sampleRate === sampleRate && b.numberOfChannels === numberOfChannels && Math.abs(timestamp - at) <= JITTER;
    let j = i, length = 0;
    while (j < list.length && follows(list[j], start + length / sampleRate)) length += list[j++].buffer.length;
    const run = list.slice(i, j);
    i = j;
    const { when, offset } = placeBuffer(start, end);
    const heard = length / sampleRate - offset;
    if (heard <= 0) continue;
    const buffer = new AudioBuffer({ length, numberOfChannels, sampleRate });
    for (let c = 0; c < numberOfChannels; c++) {
      const dst = buffer.getChannelData(c);
      let o = 0;
      for (const { buffer: b } of run) { dst.set(b.getChannelData(c), o); o += b.length; }
    }
    out.push({ buffer, when: end + when, offset });
    end += when + heard;
  }
  return out;
}

async function finish(off: OfflineAudioContext): Promise<[Float32Array, Float32Array]> {
  const r = await off.startRendering();
  return [r.getChannelData(0), r.getChannelData(1)];
}

/** Second 0 is the track's `from`. Prime once before choosing the output tracks. The owner returns the iterator even on a failed picture. */
export async function streamStereo(sound: Sound | null, duration: number, gain?: (t: number) => number, onStop?: (stopped: NonNullable<Stereo['stopped']>) => void, from = 0) {
  if (!sound) return null;
  let end = 0, at = 0, base = 0;
  let stopped: Stereo['stopped'];
  const input = soundPieces(sound, from, from + duration, stop => {
    stopped = { ...stop, at: Math.max(0, stop.at - from) };
    onStop?.(stopped);
    report('sound_stopped', { cfg: `src=${lastSource()}` }, { at_s: Math.round(stopped.at), of_s: Math.round(duration) });
  });
  const pull = async () => {
    const piece = await input.next();
    if (!piece.done) piece.value = { ...piece.value, timestamp: piece.value.timestamp - from };
    return piece;
  };
  let next = await pull();
  if (next.done) {
    if (stopped && sound.file) throw soundLostError(sound.file, stopped.error);
    return null;
  }
  let runs: {
    start: number; frames: number; sampleRate: number; numberOfChannels: number;
    parts: { first: number; buffer: AudioBuffer }[];
  }[] = [];
  const total = Math.max(1, Math.round(duration * RATE));
  async function read() {
    const length = Math.min(RATE, total - at), now = at / RATE, until = (at + length) / RATE;
    while (!next.done && (at + length === total || next.value.timestamp < until + 2 * JITTER)) {
      const { timestamp, buffer } = next.value;
      const { sampleRate, numberOfChannels } = buffer;
      let run = runs.at(-1);
      // Match joined() on the original clock, even when every part so far was covered.
      if (!run || run.sampleRate !== sampleRate || run.numberOfChannels !== numberOfChannels ||
          Math.abs(timestamp - (run.start + run.frames / sampleRate)) > JITTER) {
        runs.push(run = { start: timestamp, frames: 0, sampleRate, numberOfChannels, parts: [] });
      }
      run.parts.push({ first: run.frames, buffer });
      run.frames += buffer.length;
      end = timestamp + buffer.duration;
      next = await pull();
    }
    const lead = Math.min(now, 2), off = new OfflineAudioContext(2, lead * RATE + length, RATE);
    let cursor = base;
    runs = runs.filter((run, index) => {
      const { start, frames, sampleRate, numberOfChannels } = run;
      const { when, offset } = placeBuffer(start, cursor);
      const time = cursor + when, heard = frames / sampleRate - offset;
      if (heard > 0) cursor += when + heard;
      const open = !next.done && index === runs.length - 1;
      if (!open && cursor <= now - JITTER) { base = cursor; return false; }
      // Cut on whole seconds to keep both sample grids aligned and leave interpolation room.
      const skip = Math.max(0, Math.floor(now - time - JITTER)), first = (skip + Math.floor(offset)) * sampleRate;
      const last = Math.min(frames, Math.ceil((until - start + JITTER) * sampleRate));
      run.parts = run.parts.filter(p => p.first + p.buffer.length > first);
      if (heard <= 0 || time >= until || last <= first) return open || heard > 0;
      const node = off.createBufferSource();
      node.buffer = new AudioBuffer({ length: last - first, sampleRate, numberOfChannels });
      for (const p of run.parts) if (p.first < last) for (let c = 0; c < numberOfChannels; c++) {
        const data = p.buffer.getChannelData(c).subarray(Math.max(0, first - p.first), last - p.first);
        node.buffer.getChannelData(c).set(data, Math.max(0, p.first - first));
      }
      node.connect(off.destination);
      node.start(time - (now - lead - skip), offset - Math.floor(offset));
      return true;
    });
    const pcm = (await finish(off)).map(ch => ch.subarray(lead * RATE)) as [Float32Array, Float32Array];
    if (gain) for (let i = 0; i < length; i++) {
      const g = gain((at + i) / RATE);
      for (const channel of pcm) channel[i] *= g;
    }
    at += length;
    return pcm;
  }
  return {
    get stopped() { return stopped; },
    /** The second the sound read so far ends at. */
    get end() { return Math.min(end, duration); },
    read, close: () => input.return(undefined),
    async send(source: AudioBufferSource | null, time: number) {
      if (!source) return;
      while (at < total && at <= time * RATE) await addStereo(source, ...await read());
      if (time === Infinity) source.close();
    },
  };
}

/** Give stereo samples to the encoder in one-second AudioBuffers, then close it. */
export async function pushStereo(source: AudioBufferSource, L: Float32Array, R: Float32Array): Promise<void> {
  await addStereo(source, L, R);
  source.close();
}

/** The same, leaving the encoder open for the next piece of sound. */
export async function addStereo(source: AudioBufferSource, L: Float32Array, R: Float32Array): Promise<void> {
  for (let o = 0; o < L.length; o += RATE) {
    const len = Math.min(RATE, L.length - o);
    const b = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: RATE });
    b.getChannelData(0).set(L.subarray(o, o + len));
    b.getChannelData(1).set(R.subarray(o, o + len));
    // Marked: a video encoder in software would not help a sound encoder that failed (`withSoftwareRetry`).
    try { await source.add(b); } catch (error) { markSoundFailure(error); throw error; }
  }
}

/**
 * Stereo for the encoder beside its picture: call the result with the time of each picture before
 * adding it, and with Infinity at the end. Sound goes in a second at a time, never behind, and the
 * source closes with the last of it. The MP4 writer holds one track's packets until the other reaches
 * their time, so a film whose sound came after its last picture sat whole in the tab's memory.
 */
export function soundBeside(source: AudioBufferSource, L: Float32Array, R: Float32Array): (time: number) => Promise<void> {
  let at = 0;
  let open = true;
  return async (time) => {
    while (at < L.length && at <= time * RATE) {
      const to = Math.min(at + RATE, L.length);
      await addStereo(source, L.subarray(at, to), R.subarray(at, to));
      at = to;
    }
    if (open && at >= L.length) {
      open = false;
      source.close();
    }
  };
}

/** A video container by type or name: its sound is read through mediabunny before decodeAudioData. */
export function isVideoFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm|mkv|3gp)$/i.test(file.name);
}

/** The track's sound as a 48 kHz stereo AudioBuffer through mediabunny; null when it has none it can decode. */
async function demuxBuffer(file: File): Promise<{ buffer: AudioBuffer; stopped: Stereo['stopped']; lost: number; clipped: boolean } | null> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  noteInput(input);
  const track = await input.getPrimaryAudioTrack();
  // No file: `decodeAnyAudio` tries the other doors itself, and keeps the part this one read.
  const pcm = await trackStereo(track && { track, file: null }, await input.computeDuration());
  if (!pcm || !pcm[0].length) return null;
  const b = new AudioBuffer({ length: pcm[0].length, numberOfChannels: 2, sampleRate: RATE });
  b.getChannelData(0).set(pcm[0]);
  b.getChannelData(1).set(pcm[1]);
  return { buffer: b, stopped: pcm.stopped, clipped: !!pcm.stopped?.clipped, lost: pcm.stopped?.lost ?? 0 };
}

/**
 * The video's sound track copied, not decoded, into an audio-only .m4a: the AAC packets as they are.
 * Needs no WebCodecs, so it is the door for a browser that has no AudioDecoder (Safari 18). Null
 * when the track cannot be copied into MP4. `start`: the second of the film that becomes its zero.
 */
async function soundAsM4a(file: File, start?: number): Promise<ArrayBuffer | null> {
  const { Input, BlobSource, ALL_FORMATS, Output, Mp4OutputFormat, BufferTarget, Conversion } = await loadMediabunny();
  const target = new BufferTarget();
  const conversion = await Conversion.init({
    input: new Input({ source: new BlobSource(file), formats: ALL_FORMATS }),
    output: new Output({ format: new Mp4OutputFormat(), target }),
    // The film's own sound or none: with every track asked for, a commentary was copied in place of a main sound that cannot be.
    tracks: 'primary',
    video: { discard: true },
    ...(start !== undefined && { trim: { start } }),
    copy: { mode: 'forced' },
    showWarnings: false,
  });
  if (!conversion.isValid) return null;
  await conversion.execute();
  return target.buffer;
}

/**
 * How long the film's sound is by the index of its container; 0 when there is none to trust: an MP3 cut from
 * a longer one keeps the old length in its header, and a WAV written as a stream has none.
 */
async function indexedSeconds(file: File): Promise<number> {
  try {
    const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    if (!/mp4|quicktime|webm|matroska/.test(await input.getMimeType())) return 0;
    const track = await input.getPrimaryAudioTrack();
    return track ? (await track.computeDuration()) - Math.max(0, await track.getFirstTimestamp()) : 0;
  } catch { return 0; }
}

/** The file for decodeAudioData, which reads one sound track of its own choice: refused when a film has several. */
async function fileOfOneSound(file: File): Promise<ArrayBuffer> {
  if (isVideoFile(file)) {
    const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
    const tracks = await new Input({ source: new BlobSource(file), formats: ALL_FORMATS }).getAudioTracks().catch(() => []);
    if (tracks.length > 1) throw new Error('several sound tracks, and no way to tell which one was read');
  }
  return file.arrayBuffer();
}

async function copiedSound(file: File, start?: number): Promise<ArrayBuffer> {
  const m4a = await soundAsM4a(file, start);
  if (!m4a) throw new Error('no sound track to copy');
  return m4a;
}

/**
 * A file's sound as an AudioBuffer, whatever the container. Safari's decodeAudioData refuses an
 * iPhone .mov («EncodingError: Decoding failed»: 5 people of 5 on /tools/bpm-detector/ who picked
 * a .mov on iOS, 24-28 Nov 2026), so a video goes through mediabunny first — which also never
 * loads the whole file — and decodeAudioData is the fallback; audio files go the other way round.
 * Safari 18 has no AudioDecoder, so mediabunny cannot decode there either (the first .mov after the
 * fix, 29 Nov, Safari 18 / iOS, failed both ways): the next door copies the sound into an .m4a,
 * which decodeAudioData reads. It goes before the whole file, which may be gigabytes of picture.
 * A demuxer whose decoder stopped partway is a door that failed; the part it read is handed over only
 * when no other door reads the whole sound, and only to a caller that listens to it (`orPart`: a tempo, a key, a
 * preview). One that saves it gets an error: the file would go silent partway without a word.
 */
export async function decodeAnyAudio(file: File, ctx: BaseAudioContext, orPart = false): Promise<AudioBuffer> {
  let partial: { buffer: AudioBuffer; lost: number; clipped: boolean } | null = null;
  let seconds: Promise<number> | undefined;
  /** decodeAudioData stops at a packet it cannot read, and says nothing. */
  const whole = async (bytes: ArrayBuffer) => {
    const b = await ctx.decodeAudioData(bytes);
    const due = await (seconds ??= indexedSeconds(file)), lost = due - b.duration;
    if (lost <= unreadTail(due)) return b;
    if (!partial || lost < partial.lost) partial = { buffer: b, lost, clipped: false };
    throw new Error('the sound was not read to its end');
  };
  const viaBrowser = async () => whole(await fileOfOneSound(file));
  const viaDemux = async () => {
    const b = await demuxBuffer(file);
    if (b?.stopped) {
      partial = b;
      throw b.stopped.error;
    }
    if (!b) throw new Error('This browser cannot decode the sound of that file. MP3, M4A, WAV, MP4 and MOV usually work.');
    return b.buffer;
  };
  const viaPartial = async () => {
    if (!partial || (!orPart && !partial.clipped)) throw new Error('the sound was not read to its end');
    return partial.buffer;
  };
  const viaCopy = async () => whole(await copiedSound(file));
  return firstThatWorks(isVideoFile(file) ? [viaDemux, viaCopy, viaBrowser, viaPartial] : [viaBrowser, viaDemux, viaPartial]);
}

/** Run the doors in order; the first result wins, and when all fail the FIRST error is the one thrown. */
export async function firstThatWorks<T>(doors: Array<() => Promise<T>>): Promise<T> {
  let first: unknown;
  for (const door of doors) {
    try {
      return await door();
    } catch (error) {
      first ??= error;
    }
  }
  throw first;
}
