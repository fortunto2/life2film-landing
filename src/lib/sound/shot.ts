/**
 * A shot's own sound at 48 kHz stereo, `duration` seconds from the clip's second `from`. Refused when neither way
 * of reading it gives the whole shot: a montage has no place to say which of its shots went silent.
 */
import { trackStereo, type Sound, type Stereo } from '../audio-io';
import { soundLostError } from '../failure-text';

export async function shotStereo(sound: Sound | null, duration: number, from: number): Promise<Stereo | null> {
  const pcm = await trackStereo(sound, duration, undefined, from);
  if (sound?.file && pcm?.stopped && !pcm.stopped.clipped) throw soundLostError(sound.file, pcm.stopped.error);
  return pcm;
}
