/**
 * The sound of a file written as MP3 or WAV when mediabunny has no decoder for it. mediabunny decodes
 * through WebCodecs' AudioDecoder, which Safari got in version 26: on an older iPhone or Mac
 * /tools/video-to-mp3/ refused every video with «cannot be converted that way (undecodable_source_codec)»
 * (es, iOS, 29 Dec 2026), while the other sound tools read the same file through `decodeAnyAudio`.
 */
import { decodeAnyAudio, RATE } from '../audio-io';
import { loadMediabunny, type EncodeOptions } from '../encode';
import { soundDecodeError } from '../failure-text';
import { PieceSink } from '../sink';

/** OGG needs an encoder from the browser, and the ones without a decoder have none either. */
export const NO_OGG_MESSAGE = 'This browser cannot write OGG from that file. Choose MP3 or WAV and run again.';

/** One channel out of all of them, or the channels as they are. */
export function mixdown(channels: Float32Array[], mono: boolean): Float32Array[] {
  if (!mono || channels.length < 2) return channels;
  const out = new Float32Array(channels[0].length);
  for (const channel of channels) for (let i = 0; i < out.length; i++) out[i] += channel[i] / channels.length;
  return [out];
}

type SoundOptions = Pick<EncodeOptions, 'container' | 'audioBitrate' | 'mono' | 'onProgress'>;

/**
 * `orPart` false: a file read only partway is refused, not saved short.
 * `encode` has registered the MP3 encoder by the time it asks for this.
 */
export async function extractSound(file: File, o: SoundOptions, orPart = true): Promise<PieceSink> {
  if (o.container !== 'mp3' && o.container !== 'wav') throw new Error(NO_OGG_MESSAGE);
  const { Output, StreamTarget, Mp3OutputFormat, WavOutputFormat, AudioBufferSource } = await loadMediabunny();
  const sound = await decodeAnyAudio(file, new OfflineAudioContext(2, 1, RATE), orPart).catch((error) => { throw soundDecodeError(error); });
  const channels = mixdown(Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, c) => sound.getChannelData(c)), Boolean(o.mono));

  const sink = new PieceSink();
  const output = new Output({
    format: o.container === 'mp3' ? new Mp3OutputFormat() : new WavOutputFormat(),
    target: new StreamTarget(sink.stream(), { chunked: true }),
  });
  const source = new AudioBufferSource(o.container === 'mp3' ? { codec: 'mp3', bitrate: o.audioBitrate ?? 192_000 } : { codec: 'pcm-s16' });
  output.addAudioTrack(source);
  await output.start();
  const rate = sound.sampleRate;
  for (let at = 0; at < sound.length; at += rate) {
    const length = Math.min(rate, sound.length - at);
    const piece = new AudioBuffer({ length, numberOfChannels: channels.length, sampleRate: rate });
    channels.forEach((channel, c) => piece.getChannelData(c).set(channel.subarray(at, at + length)));
    await source.add(piece);
    o.onProgress?.((at + length) / sound.length);
  }
  source.close();
  await output.finalize();
  return sink;
}
