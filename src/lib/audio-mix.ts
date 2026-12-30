/** `music * 1 + own * level`, held inside [-1, 1] so loud passages clip softly instead of wrapping. */
export function mixInto(music: Float32Array, own: Float32Array, level: number): void {
  for (let i = 0; i < music.length; i++) {
    const v = music[i] + (own[i] ?? 0) * level;
    music[i] = v > 1 ? 1 : v < -1 ? -1 : v;
  }
}
