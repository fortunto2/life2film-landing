/**
 * A film whose sound decoder gave up partway is still saved, silent from there on. The renderers say
 * where the sound ends (`soundEndsAt`), and the tool says it to the person beside «Saved».
 */
import type { Stereo } from '../audio-io';
import { preciseClock } from '../encode';
import { fill, toolStrings } from '../strings';

/** What a renderer hands back beside its film. */
export interface SoundEnd {
  /** The second of the RESULT its sound ends at; there only when the decoder gave up with more to read. */
  soundEndsAt?: number;
}

/** How much of the end may go unread without a word, in seconds: a clipped last packet is common. */
export const UNREAD_TAIL = 1;

/** `soundEndsAt` for a result `duration` long; empty for sound read whole, or a clipped last moment. */
export function soundEnd(stopped: Stereo['stopped'], duration: number): SoundEnd {
  return stopped && duration - stopped.at > UNREAD_TAIL ? { soundEndsAt: stopped.at } : {};
}

/** The tool's «Saved» line, and where the sound ends when it ends early. */
export function savedLine(saved: string, { soundEndsAt }: SoundEnd): string {
  return soundEndsAt === undefined ? saved : `${saved} ${fill(toolStrings().soundEnds, { at: preciseClock(soundEndsAt) })}`;
}
