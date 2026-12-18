/**
 * Pull audio from a stream of decoded buffers at a fixed rate and channel count, in pieces of any
 * length: the video's own sound is read this way alongside the music, so the two can be mixed
 * without holding either one whole in memory. Linear resampling, carried across buffer edges;
 * past the end of the source, silence.
 */

/** The part of an AudioBuffer this reads (an AudioBuffer fits; tests pass plain objects). */
export interface PcmChunk {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

export class AudioPuller {
  private pending: Float32Array[] = [];
  /** Position of the next output frame, in source frames from the start of `pending`. */
  private pos = 0;
  private srcRate = 0;
  private done = false;

  constructor(
    private readonly source: AsyncIterator<PcmChunk>,
    private readonly rate: number,
    private readonly channels: number,
  ) {}

  private async more(): Promise<boolean> {
    if (this.done) return false;
    const next = await this.source.next();
    if (next.done) { this.done = true; return false; }
    const chunk = next.value;
    if (!this.srcRate) this.srcRate = chunk.sampleRate;
    const n = chunk.numberOfChannels;
    for (let c = 0; c < this.channels; c++) {
      const data = chunk.getChannelData(Math.min(c, n - 1)).subarray(0, chunk.length);
      const old = this.pending[c] ?? new Float32Array(0);
      const joined = new Float32Array(old.length + data.length);
      joined.set(old);
      joined.set(data, old.length);
      this.pending[c] = joined;
    }
    return true;
  }

  /** The next `frames` frames, one Float32Array per channel. */
  async pull(frames: number): Promise<Float32Array[]> {
    const out = Array.from({ length: this.channels }, () => new Float32Array(frames));
    if (!this.srcRate && !(await this.more())) return out;
    const step = this.srcRate / this.rate;
    // Enough source for the last frame's right neighbour, or the source is over.
    const need = Math.floor(this.pos + (frames - 1) * step) + 2;
    while ((this.pending[0]?.length ?? 0) < need && (await this.more())) { /* keep reading */ }
    const have = this.pending[0]?.length ?? 0;
    for (let i = 0; i < frames; i++) {
      const p = this.pos + i * step;
      const k = Math.floor(p);
      if (k >= have) break;
      const t = p - k;
      for (let c = 0; c < this.channels; c++) {
        const src = this.pending[c];
        const a = src[k];
        const b = k + 1 < have ? src[k + 1] : a;
        out[c][i] = a + (b - a) * t;
      }
    }
    // Drop what is consumed, keep the fractional position.
    const next = this.pos + frames * step;
    const drop = Math.min(Math.floor(next), have);
    this.pos = next - drop;
    for (let c = 0; c < this.channels; c++) this.pending[c] = this.pending[c].subarray(drop);
    return out;
  }
}

/** `music * 1 + own * level`, held inside [-1, 1] so loud passages clip softly instead of wrapping. */
export function mixInto(music: Float32Array, own: Float32Array, level: number): void {
  for (let i = 0; i < music.length; i++) {
    const v = music[i] + (own[i] ?? 0) * level;
    music[i] = v > 1 ? 1 : v < -1 ? -1 : v;
  }
}
