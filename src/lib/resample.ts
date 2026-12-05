/**
 * MP3 has no sample rate above 48 kHz: a 96 kHz song (a studio export, a DAW bounce) made the cutter
 * and the normalizer fail with «This specific encoder configuration (mp3 … 96000 Hz) is not
 * supported» (found filming the tools, 6 Dec 2026). The rate an MP3 is written at, and a resampler
 * that converts a stream chunk by chunk with no seam between chunks.
 */
export const MP3_MAX_RATE = 48_000;

/** The rate to write an MP3 at for a source at `rate`. */
export function mp3Rate(rate: number): number {
  return rate > MP3_MAX_RATE ? MP3_MAX_RATE : rate;
}

/** Linear-interpolating resampler for planar channels, fed in chunks; it keeps the position and the
 * last input sample of each channel, so chunk boundaries leave no click. */
export class Resampler {
  private pos = 0; // the next output sample's position, in input samples, relative to the chunk start
  private last: number[] | null = null;
  constructor(
    readonly from: number,
    readonly to: number,
  ) {}

  push(chs: Float32Array[]): Float32Array[] {
    const step = this.from / this.to;
    const n = chs[0]?.length ?? 0;
    // input with the previous chunk's last sample in front, at index -1
    const at = (c: number, i: number) => (i < 0 ? (this.last?.[c] ?? chs[c][0]) : chs[c][Math.min(i, n - 1)]);
    const out: number[][] = chs.map(() => []);
    let p = this.pos;
    while (p <= n - 1) {
      const i = Math.floor(p), f = p - i;
      for (let c = 0; c < chs.length; c++) out[c].push(at(c, i) * (1 - f) + at(c, i + 1) * f);
      p += step;
    }
    this.pos = p - n;
    if (n) this.last = chs.map((ch) => ch[n - 1]);
    return out.map((a) => Float32Array.from(a));
  }
}
