/**
 * The sound of a film written beside its converted picture, for a browser whose WebCodecs cannot read it:
 * a WebM's Opus going into an MP4 in Safari before 26. mediabunny would drop the track. The sound comes
 * through `streamStereo`, which has a second way to read it and throws when there is none.
 */
import type { AudioTrackMetadata, Conversion, Input, InputAudioTrack, Output } from 'mediabunny';
import { streamStereo } from '../audio-io';
import { loadMediabunny } from '../encode';
import { soundLostError } from '../failure-text';
import { soundCodec } from './sound-codec';

/** Seconds of picture converted between two pieces of sound. */
const STEP = 1;

/** What a track written by hand keeps of its source's; a language only as three letters, as the writer takes no other (a WebM may say «en»). */
export async function marksOf(track: InputAudioTrack): Promise<AudioTrackMetadata> {
  const language = await track.getLanguageCode();
  return {
    ...(/^[a-z]{3}$/.test(language) && { languageCode: language }),
    name: (await track.getName()) ?? undefined,
    disposition: await track.getDisposition(),
  };
}

/** `trim` is what the picture's conversion must be given, so both start at the same second of the film. */
export async function addSound(input: Input, output: Output, file: File, cut: { start?: number; end?: number } | undefined, bitrate = 192_000) {
  const { AudioBufferSource } = await loadMediabunny();
  const track = await input.getPrimaryAudioTrack();
  const start = cut?.start ?? Math.max(0, await input.getFirstTimestamp());
  const end = Math.min(cut?.end ?? Infinity, await input.computeDuration());
  const codec = await soundCodec('mp4');
  // Before the conversion adds its own: the main sound stays ahead of a commentary that goes through it.
  const source = new AudioBufferSource({ codec, bitrate });
  output.addAudioTrack(source, track ? await marksOf(track) : {});
  return {
    trim: { start, end },
    /** Runs `picture` (made with `composable`) into the output with the sound in step, and finishes the file. */
    async write(picture: Conversion): Promise<void> {
      let pcm: Awaited<ReturnType<typeof streamStereo>> = null;
      try {
        pcm = await streamStereo(track && { track, file }, end - start, undefined, ({ clipped, error }) => {
          if (!clipped) throw soundLostError(file, error);
        }, start);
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
