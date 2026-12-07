import { describe, expect, it } from 'vitest';
import { AudioPuller, mixInto, type PcmChunk } from './audio-mix';

function chunk(rate: number, channels: number[][]): PcmChunk {
  const data = channels.map((c) => Float32Array.from(c));
  return { sampleRate: rate, numberOfChannels: data.length, length: data[0].length, getChannelData: (c) => data[c] };
}

async function* from(chunks: PcmChunk[]) { for (const c of chunks) yield c; }

describe('AudioPuller', () => {
  it('returns the source unchanged at the same rate, across chunk edges and pull sizes', async () => {
    const p = new AudioPuller(from([chunk(4, [[0, 1, 2]]), chunk(4, [[3, 4]])]), 4, 1);
    expect(Array.from((await p.pull(2))[0])).toEqual([0, 1]);
    expect(Array.from((await p.pull(3))[0])).toEqual([2, 3, 4]);
  });

  it('pads with silence after the source ends', async () => {
    const p = new AudioPuller(from([chunk(2, [[0.5, 0.5]])]), 2, 1);
    expect(Array.from((await p.pull(4))[0])).toEqual([0.5, 0.5, 0, 0]);
    expect(Array.from((await p.pull(2))[0])).toEqual([0, 0]);
  });

  it('upsamples 2x by interpolating between neighbours', async () => {
    const p = new AudioPuller(from([chunk(2, [[0, 1]]), chunk(2, [[2, 3]])]), 4, 1);
    expect(Array.from((await p.pull(6))[0])).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
  });

  it('downsamples 2x by taking every other frame, keeping the phase across pulls', async () => {
    const p = new AudioPuller(from([chunk(4, [[0, 1, 2, 3, 4, 5, 6, 7]])]), 2, 1);
    expect(Array.from((await p.pull(1))[0])).toEqual([0]);
    expect(Array.from((await p.pull(3))[0])).toEqual([2, 4, 6]);
  });

  it('copies a mono source into both channels', async () => {
    const [l, r] = await new AudioPuller(from([chunk(1, [[0.25, 0.75]])]), 1, 2).pull(2);
    expect(Array.from(l)).toEqual([0.25, 0.75]);
    expect(Array.from(r)).toEqual([0.25, 0.75]);
  });

  it('gives silence for a source with nothing in it', async () => {
    expect(Array.from((await new AudioPuller(from([]), 48000, 1).pull(3))[0])).toEqual([0, 0, 0]);
  });
});

describe('mixInto', () => {
  it('adds the own sound at its level and holds the sum inside [-1, 1]', () => {
    const music = Float32Array.from([0.5, 0.9, -0.9]);
    mixInto(music, Float32Array.from([0.5, 0.5, -0.5]), 0.5);
    expect(Array.from(music)).toEqual([0.75, 1, -1]);
  });
});
