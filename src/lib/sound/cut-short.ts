/**
 * Whether a written film has less of its soundtrack than its source. A decoder may end early and say nothing, and
 * the conversion around it then succeeds; the finished file tells, whoever wrote it. `start` and `end` are the
 * seconds of the source the film was made of, `used` the source's tracks that went into it: a commentary read
 * whole must not cover for a main sound that was not.
 */
import type { InputAudioTrack, InputTrack } from 'mediabunny';
import { forgivenTail, hasPackets } from '../audio-io';
import { loadMediabunny } from '../encode';

export async function soundCutShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end = Infinity): Promise<boolean> {
  if (!(await hasPackets(source, start, end))) return false;
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  // Tracks keep their order, and one that gave nothing is not in the file.
  const written = await new Input({ source: new BlobSource(result), formats: ALL_FORMATS }).getAudioTracks();
  let due = used.filter((track) => track.isAudioTrack());
  if (written.length !== due.length) {
    // However short: here a track is only looked for, its loss is measured below.
    const heard = await Promise.all(due.map(async (t) => (await t.getFirstTimestamp()) < end && (await t.computeDuration()) > start));
    due = due.filter((_, i) => heard[i]);
  }
  if (written.length !== due.length) return true;
  const got = await written[due.findIndex((track) => track.id === source.id)].computeDuration();
  return Math.min(end, await source.computeDuration()) - start - got > await forgivenTail(source, start, end) && hasPackets(source, start + got, end);
}
