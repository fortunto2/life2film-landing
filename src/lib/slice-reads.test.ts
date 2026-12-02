import { describe, expect, test } from 'vitest';
import * as mediabunny from 'mediabunny';
import { withSliceReads } from './encode';

/** One second of 8 kHz mono 16-bit silence as a WAV file. */
function wav(seconds = 1, rate = 8000): Uint8Array<ArrayBuffer> {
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

describe('withSliceReads', () => {
  test('a file whose streams fail still opens: reads go through slice().arrayBuffer()', async () => {
    const { Input, BlobSource, ALL_FORMATS } = withSliceReads(mediabunny);
    const input = new Input({ source: new BlobSource(new StreamlessBlob([wav()])), formats: ALL_FORMATS });
    expect(await input.computeDuration()).toBeCloseTo(1, 2);
  });

  test('the stock BlobSource on the same file fails the way users saw it', async () => {
    const { Input, BlobSource, ALL_FORMATS } = mediabunny;
    const input = new Input({ source: new BlobSource(new StreamlessBlob([wav()])), formats: ALL_FORMATS });
    await expect(input.computeDuration()).rejects.toThrow('network error');
  });

  test('a caller that asks for streams explicitly still gets them', async () => {
    const { Input, BlobSource, ALL_FORMATS } = withSliceReads(mediabunny);
    const source = new BlobSource(new StreamlessBlob([wav()]), { useStreamReader: true });
    await expect(new Input({ source, formats: ALL_FORMATS }).computeDuration()).rejects.toThrow('network error');
  });
});
