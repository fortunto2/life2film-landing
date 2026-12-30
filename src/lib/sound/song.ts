/**
 * The music chosen for a film, at 48 kHz stereo: `level` loud, from its second `cue`, faded out over the
 * last `fade` seconds. A song that cannot be read to the end of the film is read again through
 * decodeAudioData (the beats already came that way), and refused when that fails too: until 30 Dec 2026
 * Safari before 26 saved the film without its music and said «Saved».
 */
import type { InputAudioTrack } from 'mediabunny';
import { trackStereo, type Stereo } from '../audio-io';
import { loadMediabunny } from '../encode';
import { SONG_LOST, soundLostError } from '../failure-text';
import { unreadTail } from './sound-end';

export interface SongMix { level?: number; fade: number; cue?: number }

export async function songStereo(song: File, seconds: number, { level = 1, fade, cue = 0 }: SongMix): Promise<Stereo> {
  const read = (track: InputAudioTrack | null, whole: boolean) => trackStereo(track && { track, file: song, whole }, seconds, (off) => {
    const g = off.createGain();
    g.gain.setValueAtTime(level, 0);
    g.gain.setValueAtTime(level, Math.max(0, seconds - fade));
    g.gain.linearRampToValueAtTime(0, seconds);
    g.connect(off.destination);
    return g;
  }, cue);
  let cause: unknown;
  try {
    const { Input, BlobSource, ALL_FORMATS } = await loadMediabunny();
    const track = await new Input({ source: new BlobSource(song), formats: ALL_FORMATS }).getPrimaryAudioTrack();
    const short = (pcm: Stereo | null) => !pcm || (pcm.stopped && seconds - pcm.stopped.at > unreadTail(seconds));
    let pcm = await read(track, false);
    if (short(pcm)) pcm = await read(track, true);
    if (pcm && !short(pcm)) return pcm;
  } catch (error) { cause = error; }
  throw soundLostError(song, cause, SONG_LOST);
}
