/**
 * Sound that keeps its own seconds and goes into the file beside its picture: for the renderers that write
 * decoded pieces themselves (speed, merge, reverse).
 */
import type { AudioBufferSource } from 'mediabunny';
import { markSoundFailure } from '../failure-text';

export interface Piece { buffer: AudioBuffer; timestamp: number }

/** How far a buffer may sit from the end of the one before it and still follow it: timestamps are rounded. */
export const JITTER = 0.02;

/** A part of `source` in samples, or that much silence past its end. */
export function slice(source: AudioBuffer, from: number, length: number): AudioBuffer {
  const { sampleRate, numberOfChannels } = source;
  const out = new AudioBuffer({ length, numberOfChannels, sampleRate });
  for (let c = 0; c < numberOfChannels; c++) out.getChannelData(c).set(source.getChannelData(c).subarray(from, from + length));
  return out;
}

/**
 * The pieces as one unbroken sound from second 0: silence where the track starts late or has a hole, the head
 * of a piece cut where sound before it already is. Laid end to end instead, everything after a hole ran ahead
 * of its picture by the length of the hole.
 */
export async function* gapless(pieces: AsyncIterable<Piece>): AsyncGenerator<AudioBuffer> {
  let end = 0;
  for await (const { buffer, timestamp } of pieces) {
    const { sampleRate, length } = buffer;
    let hole = timestamp - end > JITTER ? Math.round((timestamp - end) * sampleRate) : 0;
    for (; hole > 0; hole -= sampleRate) {
      const silence = slice(buffer, length, Math.min(sampleRate, hole));
      end += silence.length / sampleRate;
      yield silence;
    }
    const over = end - timestamp > JITTER ? Math.round((end - timestamp) * sampleRate) : 0;
    if (over >= length) continue;
    end += (length - over) / sampleRate;
    yield over ? slice(buffer, over, length - over) : buffer;
  }
}

/** The same with each piece's second in the film, counted from the track's second `from`. */
export async function* gaplessFrom(pieces: AsyncIterable<Piece>, from: number): AsyncGenerator<Piece> {
  const shifted = async function* () { for await (const { buffer, timestamp } of pieces) yield { buffer, timestamp: timestamp - from }; };
  let at = 0;
  for await (const buffer of gapless(shifted())) { yield { buffer, timestamp: at }; at += buffer.duration; }
}

/**
 * `until(t)` before the picture of second `t`, and `until(Infinity)` at the end, which closes the source. The
 * MP4 writer holds one track's packets until the other reaches their time: a film whose sound came after its
 * last picture sat whole in the tab's memory. `stop` lets go of the decoder when the picture failed.
 */
export function soundAhead(blocks: AsyncGenerator<AudioBuffer>, source: AudioBufferSource) {
  let at = 0, open = true;
  return {
    async until(t: number): Promise<void> {
      while (open && at <= t) {
        const next = await blocks.next();
        if (next.done) { open = false; source.close(); return; }
        try { await source.add(next.value); } catch (error) { markSoundFailure(error); throw error; }
        at += next.value.duration;
      }
    },
    stop: async () => { await blocks.return(undefined); },
  };
}
