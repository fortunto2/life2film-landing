/**
 * What the person's file held, kept for `tool_failed` (track.ts). Its own module, importing nothing at
 * run time, so encode.ts can note a source without a cycle through track and failure-text.
 */
import type { Input } from 'mediabunny';

/**
 * What the last opened source held (codec string, size, seconds, sound), for a failure that carries no
 * `context` of its own: the canvas renderers (boomerang, border, fade, split screen) decode outside the
 * encoder, and their «Decoder failure» reached us with no codec at all (6 Dec 2026).
 */
let facts = '';
export function noteSource(line: string): void {
  facts = line.slice(0, 120);
}

/** The line `noteSource` kept last, or an empty string. */
export function lastSource(): string {
  return facts;
}

/** One line about a source for `tool_failed`: codec, size, whole seconds, sound codec. No name, no content. */
export function sourceFacts(codec: string, width: number, height: number, duration: number, audio: string | null): string {
  return `${codec} ${width}x${height} ${Math.round(duration)}s${audio ? ` a=${audio}` : ''}`;
}

/**
 * Note what `input` holds, in the background, for a later failure with no context of its own. Every
 * tool that opens the person's file calls this once: until 10 Dec 2026 only the canvas renderers did,
 * so blur-background-video's iOS «Decoder failure» (5 of 15 in 14 days) arrived with no codec.
 * Never throws and never delays the tool; a failure before the facts are read carries none.
 */
export function noteInput(input: Input): void {
  void (async () => {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const seconds = await input.computeDuration();
    if (!video) {
      if (audio) noteSource(`audio ${audio.codec ?? '?'} ${Math.round(seconds)}s`);
      return;
    }
    const codec = (await video.getCodecParameterString().catch(() => null)) ?? video.codec ?? '?';
    noteSource(sourceFacts(codec, video.displayWidth, video.displayHeight, seconds, audio?.codec ?? null));
  })().catch(() => {});
}
