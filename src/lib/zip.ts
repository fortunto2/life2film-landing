/**
 * A ZIP archive with no compression, built in the browser.
 *
 * The frames going in are JPEG or PNG, already compressed — deflating them again saves a percent
 * or two and costs a dependency. "Stored" entries are the simplest valid ZIP: a local header, the
 * bytes, and a central directory at the end. Every unzip tool and every OS opens it.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

interface Stored<T> { name: string; data: T; size: number; crc: number }

const encoder = new TextEncoder();

/** Entries in, archive parts out, in order. Names are ASCII here (frame-0001.jpg), flagged UTF-8 anyway. */
function zipParts<T>(entries: Stored<T>[]): Array<T | Uint8Array<ArrayBuffer>> {
  const locals: Array<T | Uint8Array<ArrayBuffer>> = [];
  const centrals: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;

  for (const { name, data, size, crc } of entries) {
    const nameBytes = encoder.encode(name);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 names
    lv.setUint16(8, 0, true); // stored
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    locals.push(local, data);
    centrals.push(central);
    offset += local.length + size;
  }

  const centralSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return [...locals, ...centrals, end];
}

export function zipStored(entries: ZipEntry[]): Uint8Array<ArrayBuffer> {
  const parts = zipParts(entries.map(({ name, data }) => ({ name, data, size: data.length, crc: crc32(data) })));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** The archive would pass 4 GB, where the 32-bit offsets of a plain ZIP wrap and it no longer opens. */
export class ZipTooLargeError extends Error {
  constructor(readonly size: number) {
    super(`A ZIP of ${(size / 1e9).toFixed(1)} GB is past the 4 GB a plain ZIP can hold.`);
    this.name = 'ZipTooLargeError';
  }
}

/**
 * The same archive as a Blob made of the files' own Blobs. Copying every frame into one Uint8Array failed
 * past ~2 GB in Chrome («ArrayBuffer/ArrayBufferView size exceeds the supported range», 19 Nov 2026); a Blob
 * built from parts has no such ceiling. Each file is read once, alone, for its checksum, so a long run is
 * never in memory as a whole. Byte-for-byte equal to `zipStored`; refused before any reading past 4 GB.
 */
export async function zipStoredBlob(files: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  // An entry's two headers are 30 + 46 bytes, each with its name; the end record is 22.
  const size = files.reduce((n, { name, blob }) => n + 76 + 2 * encoder.encode(name).length + blob.size, 22);
  if (size > 0xffffffff) throw new ZipTooLargeError(size);
  const entries: Stored<Blob>[] = [];
  for (const { name, blob } of files) {
    entries.push({ name, data: blob, size: blob.size, crc: crc32(new Uint8Array(await blob.arrayBuffer())) });
  }
  return new Blob(zipParts(entries), { type: 'application/zip' });
}
