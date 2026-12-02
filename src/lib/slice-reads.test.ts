import { describe, expect, test } from 'vitest';
import * as mediabunny from 'mediabunny';
import { withSliceReads } from './encode';

/** One second of 8 kHz mono 16-bit silence as a WAV file. */
function wav(): Uint8Array<ArrayBuffer> {
  const seconds = 1, rate = 8000;
  const data = seconds * rate * 2;
  const bytes = new Uint8Array(44 + data);
  const v = new DataView(bytes.buffer);
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF'); v.setUint32(4, 36 + data, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ascii(36, 'data'); v.setUint32(40, data, true);
  return bytes;
}

/** A file Android Chrome can still read in slices but whose streams fail, as they do there. */
class StreamlessBlob extends Blob {
  override stream(): ReadableStream<Uint8Array<ArrayBuffer>> {
    return new ReadableStream({ pull: (c) => c.error(new TypeError('network error')) });
  }
  override slice(start?: number, end?: number, type?: string): Blob {
    return new StreamlessBlob([super.slice(start, end, type)], { type });
  }
}

/** Seconds of a WAV whose streams fail, opened through `library`'s BlobSource. */
const duration = (library: typeof mediabunny, options?: { useStreamReader?: boolean }) =>
  new library.Input({ source: new library.BlobSource(new StreamlessBlob([wav()]), options), formats: library.ALL_FORMATS })
    .computeDuration();

describe('withSliceReads', () => {
  test('a file whose streams fail still opens: reads go through slice().arrayBuffer()', async () => {
    expect(await duration(withSliceReads(mediabunny))).toBeCloseTo(1, 2);
  });

  test('the stock BlobSource on the same file fails the way users saw it', async () => {
    await expect(duration(mediabunny)).rejects.toThrow('network error');
  });

  test('a caller that asks for streams explicitly still gets them', async () => {
    await expect(duration(withSliceReads(mediabunny), { useStreamReader: true })).rejects.toThrow('network error');
  });
});
