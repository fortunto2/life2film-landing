/**
 * Whether a written film has less sound than its source. A decoder may end early and say nothing, and the
 * conversion around it then succeeds; the finished file tells, whoever wrote it. `start` and `end` are the
 * seconds of the source the film was made of.
 */
import type { InputAudioTrack } from 'mediabunny';
import { hasPackets } from '../audio-io';
import { loadMediabunny } from '../encode';
import { UNREAD_TAIL } from './sound-end';

export async function soundCutShort(result: Blob, source: InputAudioTrack, start: number, end = Infinity): Promise<boolean> {
  const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
  const written = await new Input({ source: new BlobSource(result), formats: ALL_FORMATS }).getPrimaryAudioTrack();
  const got = written ? await written.computeDuration() : 0;
  const due = Math.min(end, await source.computeDuration()) - start;
  return due - got > Math.min(UNREAD_TAIL, due / 4) && hasPackets(source, start + got, end);
}
