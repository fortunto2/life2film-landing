/**
 * Put a music track under a video: the picture is copied packet for packet, the music is decoded,
 * cut to the video's length from a chosen offset, faded out at the end, and encoded to AAC (or
 * whatever audio codec the browser can encode for the container). The video's own sound is dropped,
 * or kept under the music at `keepOwn` (and carried on alone where the music runs out).
 */
import { soundCodec } from './sound/sound-codec';
import { PieceSink } from './sink';
import { copyableCodecs, loadMediabunny } from './encode';
import { mixInto } from './audio-mix';
import { forgivenTail, RATE, streamStereo } from './audio-io';
import { cannotDecodeVideoError, SONG_LOST, SONG_STARTS_LATE, soundLostError } from './failure-text';
import { soundAhead } from './sound/timed';
import { noteInput } from './source-facts';

export interface AddMusicOptions {
  /** Seconds into the music where the film's sound begins. */
  musicStart: number;
  /** Seconds of fade-out at the end; 0 for none. */
  fadeOut: number;
  /** Level of the video's own sound under the music, 0 (dropped) to 1 (as recorded). */
  keepOwn?: number;
  onProgress?: (fraction: number) => void;
}

export interface AddMusicResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  /** Seconds of the video with music under it (shorter than the video when the music runs out). */
  covered: number;
  /** The video's own sound was mixed in (false when asked but the video has none; one that cannot be read is refused). */
  keptOwn: boolean;
  /** The film goes on without music from `covered`: the song is that short, or its end could not be read. */
  short: boolean;
  duration: number;
}

export async function addMusic(video: File, music: File, options: AddMusicOptions): Promise<AddMusicResult> {
  const mb = await loadMediabunny();
  const {
    Input, BlobSource, ALL_FORMATS, Output, StreamTarget, Mp4OutputFormat, WebMOutputFormat,
    EncodedPacketSink, EncodedVideoPacketSource, AudioBufferSource,
  } = mb;

  const vin = new Input({ source: new BlobSource(video), formats: ALL_FORMATS });
  noteInput(vin);
  const min = new Input({ source: new BlobSource(music), formats: ALL_FORMATS });
  const vtrack = await vin.getPrimaryVideoTrack();
  if (!vtrack) throw new Error('That video file has no picture.');
  const atrack = await min.getPrimaryAudioTrack();
  if (!atrack) throw new Error('That music file has no sound.');
  const from = Math.max(0, options.musicStart);
  if (from >= (await atrack.computeDuration())) throw soundLostError(music, undefined, SONG_STARTS_LATE);

  const duration = await vin.computeDuration();
  const vcodec = vtrack.codec;
  if (!vcodec) throw cannotDecodeVideoError();
  // The picture is copied, so its codec picks the container: VP8, VP9 and AV1 go into WebM (an MP4 with
  // them does not play on iPhone or in QuickTime), H.264 and HEVC into MP4, which plays everywhere.
  const webm = copyableCodecs('webm').includes(vcodec);
  const format = webm ? new WebMOutputFormat() : new Mp4OutputFormat();
  const acodec = await soundCodec(webm ? 'webm' : 'mp4');

  // Both at 48 kHz stereo on the film's own seconds. Music that cannot be read to its end is told by `covered`;
  // the film's own sound has no such line, so a part of it is refused.
  const keep = Math.max(0, Math.min(1, options.keepOwn ?? 0));
  const vaudio = keep > 0 ? await vin.getPrimaryAudioTrack() : null;
  let own = null as Awaited<ReturnType<typeof streamStereo>>, song = null as Awaited<ReturnType<typeof streamStereo>>;
  const total = Math.max(1, Math.round(duration * RATE));
  async function* mixed(): AsyncGenerator<AudioBuffer> {
    for (let at = 0; at < total; at += RATE) {
      const under = await own?.read();
      const out = new AudioBuffer({ length: Math.min(RATE, total - at), numberOfChannels: 2, sampleRate: RATE });
      (await song!.read()).forEach((channel, c) => {
        const dst = out.getChannelData(c);
        dst.set(channel);
        if (under) mixInto(dst, under[c], keep);
        if (options.fadeOut > 0) for (let i = 0; i < dst.length; i++) {
          const left = duration - (at + i) / RATE;
          if (left < options.fadeOut) dst[i] *= Math.max(0, left / options.fadeOut);
        }
      });
      yield out;
    }
  }

  // Written in pieces, not one ArrayBuffer: Chrome refuses a single buffer past ~2 GB (see sink.ts).
  const sink = new PieceSink();
  const output = new Output({ format, target: new StreamTarget(sink.stream(), { chunked: true }) });
  const vsource = new EncodedVideoPacketSource(vcodec);
  output.addVideoTrack(vsource, { rotation: vtrack.rotation });
  const asource = new AudioBufferSource({ codec: acodec, bitrate: 192_000 });
  output.addAudioTrack(asource);
  const sound = soundAhead(mixed(), asource);
  try {
    if (vaudio) {
      own = await streamStereo({ track: vaudio, file: video }, duration, undefined, ({ clipped, error }) => {
        if (!clipped) throw soundLostError(video, error);
      });
    }
    song = await streamStereo({ track: atrack, file: music }, duration, undefined, undefined, from)
      .catch((error) => { throw soundLostError(music, error, SONG_LOST); });
    if (!song) throw soundLostError(music, undefined, SONG_LOST);
    await output.start();
    // Picture: copied as is, so quality and length are untouched.
    const decoderConfig = (await vtrack.getDecoderConfig()) ?? undefined;
    let first = true;
    for await (const packet of new EncodedPacketSink(vtrack).packets()) {
      await sound.until(packet.timestamp);
      await vsource.add(packet, first && decoderConfig ? { decoderConfig } : undefined);
      first = false;
      options.onProgress?.(Math.min(0.99, packet.timestamp / duration));
    }
    vsource.close();
    await sound.until(Infinity);
    // The song has a pause here longer than the film: only what comes before the start was read.
    if (song.end <= 0) throw soundLostError(music, undefined, SONG_LOST);
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    await sound.stop();
    await Promise.all([song?.close(), own?.close()]);
  }
  options.onProgress?.(1);

  if (!sink.size) throw new Error('Nothing was written.');
  const lost = !!song.stopped && !song.stopped.clipped;
  // As long as its track says when only a clipped last moment is missing; else as long as what was heard: the header
  // of an MP3 cut from a longer one still has the old length.
  const track = Math.min(duration, (await atrack.computeDuration()) - from);
  const reach = track - song.end <= await forgivenTail(atrack, from, from + duration) ? track : song.end;
  return {
    blob: sink.blob(webm ? 'video/webm' : 'video/mp4'),
    extension: webm ? 'webm' : 'mp4',
    covered: song.end,
    short: lost || reach < duration - 0.5,
    duration,
    keptOwn: !!own,
  };
}
