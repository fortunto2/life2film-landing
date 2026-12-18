import { describe, expect, it } from 'vitest';
import { PieceSink, type DiskFile } from './sink';

const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

describe('PieceSink', () => {
  it('lays sequential writes end to end', async () => {
    const s = new PieceSink();
    s.write({ data: new Uint8Array([1, 2]), position: 0 });
    s.write({ data: new Uint8Array([3]), position: 2 });
    expect([...(await bytes(s.blob('x')))]).toEqual([1, 2, 3]);
  });

  it('patches bytes written earlier, as a muxer does with a size field', async () => {
    const s = new PieceSink();
    s.write({ data: new Uint8Array([0, 0, 0, 0]), position: 0 });
    s.write({ data: new Uint8Array([9, 9, 9, 9]), position: 4 });
    s.write({ data: new Uint8Array([7, 7]), position: 3 }); // straddles two pieces
    expect([...(await bytes(s.blob('x')))]).toEqual([0, 0, 0, 7, 7, 9, 9, 9]);
  });

  it('extends past the end and fills a gap with zeros', async () => {
    const s = new PieceSink();
    s.write({ data: new Uint8Array([1, 1]), position: 0 });
    s.write({ data: new Uint8Array([5, 6, 7]), position: 1 }); // half patch, half new
    s.write({ data: new Uint8Array([8]), position: 6 });
    expect([...(await bytes(s.blob('x')))]).toEqual([1, 5, 6, 7, 0, 0, 8]);
    expect(s.size).toBe(7);
  });

  it('copies data, so a reused muxer buffer cannot change what was written', async () => {
    const s = new PieceSink();
    const buf = new Uint8Array([1, 2]);
    s.write({ data: buf, position: 0 });
    buf[0] = 99;
    expect([...(await bytes(s.blob('x')))]).toEqual([1, 2]);
  });

  it('moves a big result to disk, keeps patching it there, and hands back the disk file', async () => {
    let disk: Uint8Array = new Uint8Array(0);
    let opened = 0;
    const openDisk = async (): Promise<DiskFile> => {
      opened++;
      return {
        write: async (position, data) => {
          if (position + data.length > disk.length) {
            const grown = new Uint8Array(position + data.length);
            grown.set(disk);
            disk = grown;
          }
          disk.set(data, position);
        },
        close: async () => new Blob([disk.slice()]),
      };
    };
    const s = new PieceSink({ spillAt: 4, openDisk });
    const w = s.stream().getWriter();
    await w.write({ data: new Uint8Array([0, 0, 0, 0]), position: 0 }); // at the threshold: memory
    expect(s.onDisk).toBe(false);
    await w.write({ data: new Uint8Array([5, 6]), position: 4 }); // past it: to disk
    expect(s.onDisk).toBe(true);
    await w.write({ data: new Uint8Array([9]), position: 1 }); // a patch over spilled bytes
    await w.write({ data: new Uint8Array([7]), position: 8 }); // a gap
    expect(s.size).toBe(9);
    await w.close();
    expect(opened).toBe(1);
    const out = s.blob('video/mp4');
    expect(out.type).toBe('video/mp4');
    expect([...(await bytes(out))]).toEqual([0, 9, 0, 0, 5, 6, 0, 0, 7]);
  });

  it('stays in memory where the browser has no disk to write to', async () => {
    const s = new PieceSink({ spillAt: 1, openDisk: async () => null });
    const w = s.stream().getWriter();
    await w.write({ data: new Uint8Array([1, 2, 3]), position: 0 });
    await w.write({ data: new Uint8Array([4]), position: 3 });
    await w.close();
    expect(s.onDisk).toBe(false);
    expect([...(await bytes(s.blob('x')))]).toEqual([1, 2, 3, 4]);
  });
});
