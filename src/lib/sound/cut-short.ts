/**
 * Whether a written film has less of its soundtrack than its source. A decoder may end early and say nothing, and
 * the conversion around it then succeeds; the finished file tells, whoever wrote it. `start` and `end` are the
 * seconds of the source the film was made of, `used` the source's tracks that went into it.
 */
import type { InputAudioTrack, InputTrack } from 'mediabunny';
import { forgivenTail, hasPackets, soundPieces, type SoundStop } from '../audio-io';
import { loadMediabunny } from '../encode';

export async function soundCutShort(result: Blob, source: InputAudioTrack, used: readonly InputTrack[], start: number, end = Infinity): Promise<boolean> {
  if (!(await hasPackets(source, start, end))) return false;
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const written = await new Input({ source: new BlobSource(result), formats: ALL_FORMATS }).getAudioTracks();
  const asked = used.filter((track) => track.isAudioTrack());
  // A track that gave nothing is not in the file, and nothing there says which one it was: a commentary read whole must
  // not cover for the main sound, nor a commentary that is quiet or broken be taken for it. The main one is read alone.
  if (written.length !== asked.length) return (await source.canDecode()) && !(await readsWhole(source, start, end));
  const got = await written[asked.findIndex((track) => track.id === source.id)].computeDuration();
  return Math.min(end, await source.computeDuration()) - start - got > await forgivenTail(source, start, end) && hasPackets(source, start + got, end);
}

async function readsWhole(track: InputAudioTrack, start: number, end: number): Promise<boolean> {
  let stop: SoundStop | undefined, heard = false;
  for await (const _ of soundPieces({ track, file: null }, start, end, (s) => { stop = s; })) heard = true;
  return heard && (!stop || stop.clipped);
}
