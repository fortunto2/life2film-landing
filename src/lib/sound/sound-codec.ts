/**
 * The sound encoder for a film: AAC in an MP4 and nothing else. Chrome without AAC of its own (Linux) gets ours by
 * download; when that failed, mediabunny's first choice was Opus, and the MP4 played silent on iPhone and in QuickTime.
 */
import { loadMediabunny } from '../encode';
import { noSoundEncoderError } from '../failure-text';

export async function soundCodec(container: 'mp4' | 'webm', numberOfChannels = 2, sampleRate = 48_000) {
  const { getFirstEncodableAudioCodec } = await loadMediabunny();
  const codec = await getFirstEncodableAudioCodec(container === 'mp4' ? ['aac'] : ['opus', 'vorbis'], { numberOfChannels, sampleRate, bitrate: 192_000 });
  if (!codec) throw noSoundEncoderError();
  return codec;
}
