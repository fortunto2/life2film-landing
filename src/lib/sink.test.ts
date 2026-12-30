import { afterEach, describe, expect, it, vi } from 'vitest';
import { PieceSink, type DiskFile } from './sink';
import { toolFailed, track } from './track';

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
        remove: async () => {},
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

/** The site's private folder (OPFS), Web Locks and the page's `tool:*` events, as every tab of one browser sees them. */
function browser() {
  const files = new Set<string>(), locks = new Set<string>();
  const events = new EventTarget();
  const dir = {
    async *keys() { yield* [...files]; },
    getFileHandle: async (name: string) => {
      files.add(name);
      return { createWritable: async () => ({ write: async () => {}, close: async () => {}, abort: async () => {} }), getFile: async () => new Blob([name]) };
    },
    removeEntry: async (name: string) => { files.delete(name); },
  };
  vi.stubGlobal('FileSystemFileHandle', class { createWritable() {} });
  vi.stubGlobal('addEventListener', events.addEventListener.bind(events));
  vi.stubGlobal('navigator', {
    storage: { getDirectory: async () => ({ getDirectoryHandle: async () => dir }) },
    locks: {
      request: async (name: string, hold: () => Promise<void>) => { locks.add(name); await hold(); },
      query: async () => ({ held: [...locks].map((name) => ({ name })) }),
    },
  });
  /** A tab: its own copy of the module. `save` writes a result past the threshold and asks for it. */
  const tab = async () => {
    vi.resetModules();
    const sink = await import('./sink');
    const write = async () => {
      const s = new sink.PieceSink({ spillAt: 1 });
      const w = s.stream().getWriter();
      await w.write({ data: new Uint8Array([1, 2]), position: 0 });
      return { s, w };
    };
    const save = async () => { const { s, w } = await write(); await w.close(); return s.blob('video/mp4'); };
    return { ...sink, write, save };
  };
  const press = () => events.dispatchEvent(new CustomEvent('tool:started', { detail: 'tool_run' }));
  // What the tools call, so the events are the ones the page really sends.
  vi.stubGlobal('window', { sda: () => {}, dispatchEvent: events.dispatchEvent.bind(events) });
  return { files, locks, tab, press };
}

describe('results on disk', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('a second tab leaves the first tab\u2019s unsaved result alone, and clears it once that tab is gone', async () => {
    const b = browser();
    await (await b.tab()).save();
    const [first] = b.files;
    await (await b.tab()).save();
    expect(b.files.size).toBe(2);
    expect(b.files).toContain(first);
    b.locks.clear(); // both tabs closed
    await (await b.tab()).save();
    expect(b.files.size).toBe(1);
    expect(b.files).not.toContain(first);
  });

  it('opening a page clears what closed tabs left and spares an open tab', async () => {
    const b = browser();
    await (await b.tab()).save();
    const [closed] = b.files;
    b.locks.clear();
    await (await b.tab()).save();
    b.files.add(closed); // that save swept it too: put it back, as if nobody had saved since
    await (await b.tab()).dropOldResults();
    expect(b.files.size).toBe(1);
    expect(b.files).not.toContain(closed);
  });

  it('without a Web Lock the result stays in memory, where no other tab can delete it', async () => {
    const b = browser();
    vi.stubGlobal('navigator', { storage: navigator.storage, locks: { request: async () => { throw new Error('denied'); } } });
    expect((await (await b.tab()).save()).size).toBe(2);
    expect(b.files.size).toBe(0);
  });

  it('the next run\u2019s finished result replaces the previous one; files of one run all stay', async () => {
    const b = browser(), t = await b.tab();
    b.press();
    await t.save();
    await t.save(); // a second file of the same run
    expect(b.files.size).toBe(2);
    b.press();
    const { s, w } = await t.write();
    expect(b.files.size).toBe(3); // the new run may still fail
    await w.close();
    s.blob('video/mp4');
    await vi.waitFor(() => expect(b.files.size).toBe(1));
  });

  it('a page without a run button (trimmer, splitter): a save ends the run, so the next finished one replaces it', async () => {
    const b = browser(), t = await b.tab();
    await t.save();
    await t.save(); // two clips of one press of the splitter, reported as one save
    expect(b.files.size).toBe(2);
    track('result_saved');
    await t.save();
    await vi.waitFor(() => expect(b.files.size).toBe(1));
  });

  it('shots written side by side: the one that finishes leaves the one still being written', async () => {
    const b = browser(), t = await b.tab();
    const slow = await t.write();
    const [open] = b.files;
    track('result_saved');
    await t.save();
    await new Promise((done) => setTimeout(done));
    expect(b.files).toContain(open);
    await slow.w.close();
    expect(slow.s.blob('video/mp4').size).toBe(2);
  });

  it('a result still being checked is not deleted: not by another shot saved meanwhile, not after ten seconds', async () => {
    const b = browser(), t = await b.tab();
    vi.useFakeTimers();
    const big = await t.write();
    const [file] = b.files;
    await big.w.close();
    expect(big.s.peek('video/mp4').size).toBe(2);
    track('result_saved');
    await t.save();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(b.files).toContain(file);
    await t.discardResult(big.s.peek('video/mp4')); // found bad
    expect(b.files).not.toContain(file);
  });

  it('a run that throws and closes nothing leaves no half-written file; the finished result stays', async () => {
    const b = browser(), t = await b.tab();
    await t.save();
    const [finished] = b.files;
    await t.write();
    expect(b.files.size).toBe(2);
    toolFailed('open', new Error('another pick')); // not this job
    toolFailed('save', new Error('another shot'));
    await new Promise((done) => setTimeout(done));
    expect(b.files.size).toBe(2);
    toolFailed('run', new Error('Decoding error.'));
    await vi.waitFor(() => expect([...b.files]).toEqual([finished]));
  });

  it('a cancelled output, closed and never asked for, is deleted; a finished one is not', async () => {
    const b = browser(), t = await b.tab();
    vi.useFakeTimers();
    await t.save();
    const { w } = await t.write();
    await w.close();
    expect(b.files.size).toBe(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(b.files.size).toBe(1);
  });

  it('a write the disk refuses takes the half-written file with it', async () => {
    let removed = 0;
    const full = async (): Promise<DiskFile> => ({
      write: async (position) => { if (position > 0) throw new DOMException('full', 'QuotaExceededError'); },
      close: async () => new Blob([]),
      remove: async () => { removed++; },
    });
    const w = new PieceSink({ spillAt: 1, openDisk: full }).stream().getWriter();
    await w.write({ data: new Uint8Array([1, 2]), position: 0 });
    await expect(w.write({ data: new Uint8Array([3]), position: 2 })).rejects.toThrow('full');
    expect(removed).toBe(1);
  });
});
