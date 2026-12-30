/**
 * Whether a written film has less of its soundtrack than its source. A decoder may end early and say nothing, and
 * the conversion around it then succeeds; the finished file tells, whoever wrote it. `start` and `end` are the
 * seconds of the source the film was made of, `used` the source's tracks that went into it. A film found short is
 * deleted here: a big one lies on the disk, where the next attempt needs the room.
 */
import type { InputAudioTrack, InputTrack } from 'mediabunny';
import { forgivenTail, hasPackets, soundPieces } from '../audio-io';
import { loadMediabunny } from '../encode';
import { discardResult } from '../sink';

export async function soundCutShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end = Infinity): Promise<boolean> {
  const short = await isShort(result, source, used, start, end);
  if (short) await discardResult(result);
  return short;
}

async function isShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end: number): Promise<boolean> {
  if (!(await hasPackets(source, start, end))) return false;
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const written = await new Input({ source: new BlobSource(result), formats: ALL_FORMATS }).getAudioTracks();
  let due = used.filter((track) => track.isAudioTrack());
  // A track that gave nothing is not in the file, and nothing there says which one it was. Those that give nothing now
  // either are taken for it; when that does not explain the file, the one missing may be the main sound.
  if (written.length !== due.length) {
    const gives = await Promise.all(due.map((track) => givesSound(track, start, end)));
    due = due.filter((_, i) => gives[i]);
  }
  const place = due.findIndex((track) => track.id === source.id);
  if (written.length !== due.length || place < 0) return true;
  const got = await written[place].computeDuration();
  return Math.min(end, await source.computeDuration()) - start - got > await forgivenTail(source, start, end) && hasPackets(source, start + got, end);
}

/** Whether anything of the track can be read; one this browser has no decoder for went into the film as it was. */
async function givesSound(track: InputAudioTrack, start: number, end: number): Promise<boolean> {
  if (!(await track.canDecode())) return hasPackets(track, start, end);
  for await (const _ of soundPieces({ track, file: null }, start, end)) return true;
  return false;
}
