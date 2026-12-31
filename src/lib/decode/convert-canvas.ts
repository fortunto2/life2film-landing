import type { Conversion, ConversionOptions, InputVideoTrack, VideoCodec, VideoSample, WrappedCanvas } from 'mediabunny';
import { loadMediabunny } from '../encode';
import { isDecoderStop } from '../failure-text';
import { PieceSink } from '../sink';
import { onScreen, survivingPictures } from './frames-at';

export type Frame = Pick<VideoSample, 'timestamp' | 'drawWithFit'>;

/** `canvases`: the one that is encoded, then those drawn on the way to it. */
export async function executeCanvas(
  conversion: Conversion, sink: PieceSink, video: InputVideoTrack, canvases: [OffscreenCanvas, ...OffscreenCanvas[]],
  options: ConversionOptions & { video: { codec: VideoCodec; hardwareAcceleration?: HardwareAcceleration; process: (frame: Frame) => OffscreenCanvas } },
  reset?: () => void,
): Promise<Blob> {
  const result = (s: PieceSink) => {
    if (!s.size) throw new Error('Nothing was written.');
    return s.blob('video/mp4');
  };
  const show = conversion.onProgress;
  let reached = 0;
  conversion.onProgress = (p, time) => { reached = p; show?.(p, time); };
  try {
    await conversion.execute();
  } catch (first) {
    if (!isDecoderStop(first)) throw first;
    try {
      await onScreen(); // the second run would be stopped too while the page is in the background
      reset?.();
      const { EncodedPacketSink, CanvasSink, Output, Mp4OutputFormat, StreamTarget, CanvasSource, Conversion, QUALITY_HIGH } = await loadMediabunny();
      const { input, audio } = options;
      if ((await input.getVideoTracks()).length !== 1) throw first;
      // Conversion shifts all tracks together. Packets arrive in decode order, including B frames.
      const start = Math.max(0, await input.getFirstTimestamp());
      const frames: { at: number; t: number; duration: number }[] = [];
      for await (const { timestamp, duration } of new EncodedPacketSink(video).packets(undefined, undefined, { metadataOnly: true })) {
        const t = Math.max(start, timestamp);
        if (timestamp >= start || timestamp + duration > start) frames.push({ at: timestamp, t, duration: duration - (t - timestamp) });
      }
      frames.sort((a, b) => a.t - b.t);
      if (!frames.length) throw first;

      const fresh = new PieceSink();
      const output = new Output({ format: new Mp4OutputFormat(), target: new StreamTarget(fresh.stream(), { chunked: true }) });
      const source = new CanvasSource(canvases[0], { codec: options.video.codec, bitrate: QUALITY_HIGH, hardwareAcceleration: options.video.hardwareAcceleration });
      output.addVideoTrack(source);
      // Let Conversion handle packet copy and AAC exactly as before, including audio leading the picture.
      const sound = await Conversion.init({ input, output, composable: true, video: { discard: true }, audio, trim: { start } });
      if (!sound.isValid || sound.discardedTracks.some(d => d.track.isAudioTrack())) throw first;
      let cancelled = false;
      const pictures = async () => {
        let i = 0;
        const times = frames.map(f => f.t);
        const decode = (from: number) => new CanvasSink(video, { poolSize: 2 }).canvasesAtTimestamps(times.slice(from));
        for await (const picture of survivingPictures<WrappedCanvas | null>(times.length, decode)) {
          if (cancelled || !picture) throw first;
          const { at, t, duration } = frames[i++];
          // A decoder that drops the damaged end without a word gets its last good picture repeated for the rest.
          if (Math.abs(picture.timestamp - at) > 0.00001) throw first;
          const timestamp = t - start;
          options.video.process({
            timestamp,
            // CanvasSink has already applied the display rotation.
            drawWithFit: ctx => ctx.drawImage(picture.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height),
          });
          // A lost canvas draws nothing and says nothing.
          if ([picture.canvas, ...canvases].some((c) => (c.getContext('2d') as OffscreenCanvasRenderingContext2D | null)?.isContextLost?.())) throw first;
          await source.add(timestamp, duration);
          if (i % 15 === 0) show?.(reached + (1 - reached) * 0.95 * i / frames.length, timestamp);
        }
        if (i !== frames.length) throw first;
        source.close();
      };
      try {
        await output.start();
        await Promise.all([sound.execute(), pictures()]);
        await output.finalize();
        const blob = result(fresh);
        show?.(1, frames.at(-1)!.t - start);
        return blob;
      } catch {
        cancelled = true;
        await Promise.allSettled([sound.cancel(), output.cancel()]);
        throw first;
      }
    } catch { throw first; }
  }
  return result(sink);
}
