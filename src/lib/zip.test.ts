import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { crc32, zipStored, zipStoredBlob, ZipTooLargeError } from './zip';

describe('zip', () => {
  test('crc32 matches the known answer', () => {
    // The standard check value for "123456789".
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  test('a real unzip reads it back byte for byte', () => {
    const a = new Uint8Array([1, 2, 3, 250, 0, 7]);
    const b = new TextEncoder().encode('hello frames');
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    const path = join(dir, 'out.zip');
    writeFileSync(path, zipStored([{ name: 'frame-0001.jpg', data: a }, { name: 'frame-0002.jpg', data: b }]));

    // Python's zipfile verifies every CRC on testzip(); None means all entries are intact.
    const report = execFileSync('python3', ['-I', '-c', `
import zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
print(z.testzip(), z.namelist(), list(z.read('frame-0001.jpg')), z.read('frame-0002.jpg').decode())
`, path]).toString().trim();
    expect(report).toBe("None ['frame-0001.jpg', 'frame-0002.jpg'] [1, 2, 3, 250, 0, 7] hello frames");
  });
});

describe('zipStoredBlob', () => {
  test('is byte-for-byte the archive zipStored builds', async () => {
    const entries = [
      { name: 'frame-0001.jpg', data: new Uint8Array([1, 2, 3]) },
      { name: 'frame-0002.jpg', data: new Uint8Array([4, 5]) },
    ];
    const zip = await zipStoredBlob(entries.map(({ name, data }) => ({ name, blob: new Blob([data]) })));
    expect(zip.type).toBe('application/zip');
    expect([...new Uint8Array(await zip.arrayBuffer())]).toEqual([...zipStored(entries)]);
  });

  test('the files are read one at a time', async () => {
    let reading = 0, most = 0;
    class Watched extends Blob {
      override async arrayBuffer() {
        most = Math.max(most, ++reading);
        const bytes = await super.arrayBuffer();
        reading--;
        return bytes;
      }
    }
    const files = Array.from({ length: 5 }, (_, i) => ({ name: `frame-${i}.jpg`, blob: new Watched([new Uint8Array([i])]) }));
    await zipStoredBlob(files);
    expect(most).toBe(1);
  });

  test('past 4 GB, where the offsets of a plain ZIP wrap, it is refused before anything is read', async () => {
    const huge = (size: number) => ({ size, arrayBuffer: async () => { throw new Error('read'); } }) as unknown as Blob;
    await expect(zipStoredBlob([{ name: 'a.png', blob: huge(2 ** 32 + 1) }])).rejects.toThrow(ZipTooLargeError);
    // The headers count too: one entry with a 5-letter name takes 108 bytes more than its file.
    await expect(zipStoredBlob([{ name: 'a.png', blob: huge(2 ** 32 - 1 - 107) }])).rejects.toThrow(ZipTooLargeError);
    await expect(zipStoredBlob([{ name: 'a.png', blob: huge(2 ** 32 - 1 - 108) }])).rejects.toThrow('read');
  });
});
