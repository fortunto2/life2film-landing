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
  /** The same for a film played backwards: what could not be read is its beginning. */
  soundStartsAt?: number;
}

/** How much of the end may go unread without a word, in seconds: a clipped last packet is common. */
export const UNREAD_TAIL = 1;
/** The same for a sound `seconds` long: a good part of a short one is not its end. The millisecond is for seconds that do not subtract exactly. */
export const unreadTail = (seconds: number, forgiven = UNREAD_TAIL): number => Math.min(forgiven, seconds / 4) + 1e-3;

/** `soundEndsAt` for a result `duration` long; empty for sound read whole, or a clipped last moment. */
export function soundEnd(stopped: Stereo['stopped'], duration: number): SoundEnd {
  return stopped && !stopped.clipped && stopped.at < duration ? { soundEndsAt: stopped.at } : {};
}

/** The tool's «Saved» line, and where the sound ends when it ends early. */
export function savedLine(saved: string, { soundEndsAt, soundStartsAt }: SoundEnd): string {
  if (soundStartsAt !== undefined) return `${saved} ${fill(toolStrings().soundStarts, { at: preciseClock(soundStartsAt) })}`;
  return soundEndsAt === undefined ? saved : `${saved} ${fill(toolStrings().soundEnds, { at: preciseClock(soundEndsAt) })}`;
}
