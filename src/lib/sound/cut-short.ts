/**
 * Whether a film has less of its soundtrack than its source: a decoder may end early and say nothing, and the
 * conversion around it then succeeds.
 */
import type { InputAudioTrack, InputTrack } from 'mediabunny';
import { forgivenTail, hasPackets } from '../audio-io';
import { loadMediabunny } from '../encode';
import { discardResult } from '../sink';

/** Of the track between two seconds of its film, the first `heard` seconds were given: whether more than a clipped last packet is missing. */
export const endedEarly = async (track: InputAudioTrack, heard: number, start: number, end = Infinity): Promise<boolean> =>
  Math.min(end, await track.computeDuration()) - start - heard > await forgivenTail(track, start, end) && hasPackets(track, start + heard, end);

/**
 * The same asked of the finished file, for a conversion that may have copied the sound. `used`: the source's tracks that
 * went into it. One without a packet between these seconds is not in the file. When another is missing too, the file does
 * not say which, and it counts as short: the caller writes it again with the main sound counted or by hand. A film found short is deleted: a big one lies on the disk, where the next
 * attempt needs the room.
 */
export async function soundCutShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end = Infinity): Promise<boolean> {
  let short = true; // nor is one kept that cannot be checked
  try {
    return (short = await isShort(result, source, used, start, end));
  } finally {
    if (short) await discardResult(result);
  }
}

async function isShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end: number): Promise<boolean> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const written = await new Input({ source: new BlobSource(result), formats: ALL_FORMATS }).getAudioTracks();
  let due = used.filter((track) => track.isAudioTrack());
  if (written.length !== due.length) {
    const any = await Promise.all(due.map((track) => hasPackets(track, start, end, 0)));
    due = due.filter((_, i) => any[i]);
  }
  const place = due.findIndex((track) => track.id === source.id);
  const got = written.length === due.length && place >= 0 ? await written[place].computeDuration() : 0;
  return endedEarly(source, got, start, end);
}
