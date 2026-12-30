/**
 * The sound of a film written beside its converted picture, for a browser whose WebCodecs cannot read it:
 * a WebM's Opus going into an MP4 in Safari before 26. mediabunny would drop the track. The sound comes
 * through `streamStereo`, which has a second way to read it and throws when there is none.
 */
import type { Conversion, Input, Output } from 'mediabunny';
import { streamStereo } from '../audio-io';
import { loadMediabunny } from '../encode';
import { noSoundEncoderError, soundLostError } from '../failure-text';
import { UNREAD_TAIL } from './sound-end';

/** Seconds of picture converted between two pieces of sound. */
const STEP = 1;

/** `trim` is what the picture's conversion must be given, so both start at the same second of the film. */
export async function addSound(input: Input, file: File, cut: { start?: number; end?: number } | undefined, bitrate = 192_000) {
  const { AudioBufferSource, getFirstEncodableAudioCodec } = await loadMediabunny();
  const track = await input.getPrimaryAudioTrack();
  const start = cut?.start ?? Math.max(0, await input.getFirstTimestamp());
  const end = Math.min(cut?.end ?? Infinity, await input.computeDuration());
  const pcm = await streamStereo(track && { track, file }, end - start, undefined, ({ at, error }) => {
    if (end - start - at > UNREAD_TAIL) throw soundLostError(file, error);
  }, start);
  const codec = await getFirstEncodableAudioCodec(['aac'], { numberOfChannels: 2, sampleRate: 48_000, bitrate });
  if (!codec) throw noSoundEncoderError();
  return {
    trim: { start, end },
    /** Runs `picture` (made with `composable`) into `output` with the sound in step, and finishes the file. */
    async write(output: Output, picture: Conversion): Promise<void> {
      const source = new AudioBufferSource({ codec, bitrate });
      output.addAudioTrack(source);
      try {
        await output.start();
        if (!pcm) source.close();
        for (let at = 0; at < end - start; at += STEP) {
          await pcm?.send(source, at);
          await picture.execute({ until: at + STEP });
        }
        await pcm?.send(source, Infinity);
        await picture.execute();
        await output.finalize();
      } catch (error) {
        // `composable` leaves the output to us; the next attempt opens its own.
        await picture.cancel().catch(() => {});
        await output.cancel().catch(() => {});
        throw error;
      } finally { await pcm?.close(); }
    },
  };
}
