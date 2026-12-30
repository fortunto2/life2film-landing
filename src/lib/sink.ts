/**
 * Where an encoded file goes while it is being written: a list of pieces, not one ArrayBuffer.
 *
 * mediabunny's `BufferTarget` grows a single ArrayBuffer for the whole output. Chrome refuses one
 * past ~2 GB («Failed to construct 'Blob': The ArrayBuffer/ArrayBufferView size exceeds the
 * supported range», «Array buffer allocation failed»), and that was the commonest way the splitter
 * failed at the very last step, 19 Nov 2026: 25 failures from 7 people in 14 days. A Blob built
 * from many parts has no such ceiling, so the pieces are handed to `new Blob(parts)` as they are.
 *
 * Writes are positioned: a muxer goes back to patch a size or an index it wrote earlier. A write
 * over bytes already held is copied into those pieces; anything past them becomes a new piece.
 */

export interface PositionedWrite {
  data: Uint8Array;
  position: number;
}

interface Piece {
  start: number;
  bytes: Uint8Array<ArrayBuffer>;
}

/**
 * A file on disk the result goes to once it is too big to hold in the tab.
 * `close` hands back the finished file as a Blob backed by the disk, not by memory; `remove` deletes
 * the file, finished or not, and never throws.
 */
export interface DiskFile {
  write(position: number, data: Uint8Array): Promise<void>;
  close(): Promise<Blob>;
  remove(): Promise<void>;
}

export interface SinkOptions {
  /** Past this many bytes the result moves to disk. */
  spillAt?: number;
  /** Opens the disk file; null when this browser has none. Injected in tests. */
  openDisk?: () => Promise<DiskFile | null>;
}

/** A result this page holds on disk, the run it came from, and whether that run finished it. */
interface DiskResult {
  disk: DiskFile;
  run: number;
  claimed: boolean;
  /** Being checked (`peek`): neither taken nor abandoned yet. */
  checked?: boolean;
}
const onDisk = new Set<DiskResult>();
/** Which file on disk a handed-out result reads from. */
const fileOf = new WeakMap<Blob, DiskResult>();

/**
 * Runs of this page. One starts at a press of the run button (`tool:started`, sent by ToolPage) and
 * after a save (`tool:saved`, sent by `track`): the trimmer, the splitter and the scene detector have
 * no run button and hand each result over at once. The splitter reports one save for all the clips
 * of a press, so those are one run.
 */
let runs = 0;
globalThis.addEventListener?.('tool:started', (e) => {
  if ((e as CustomEvent).detail === 'tool_run') runs++;
});
globalThis.addEventListener?.('tool:saved', () => { runs++; });

/**
 * A run that threw closes nothing: most writers drive mediabunny's Output themselves, and it keeps the
 * half-written file open. The page reports the failure, and a page runs one such job at a time. Other
 * stages say nothing about the job: a pick can fail to open during it, and the scene detector ('save')
 * writes several shots at once.
 */
globalThis.addEventListener?.('tool:failed', (e) => {
  if ((e as CustomEvent).detail !== 'run') return;
  for (const h of onDisk) if (!h.claimed) void drop(h);
});

function drop(h: DiskResult): Promise<void> {
  onDisk.delete(h);
  return h.disk.remove();
}

/** Deletes a result nobody will save (the losing pass of a size fit, a film that lost its sound). One held in memory needs nothing. */
export async function discardResult(blob: Blob): Promise<void> {
  const h = fileOf.get(blob);
  if (h) await drop(h);
}

/**
 * mediabunny closes the stream of a cancelled output just as it does a finished one; only the finished
 * one is then asked for its `blob`, at once. A closed file not asked for within this long was aborted.
 */
const UNCLAIMED_MS = 10_000;

/** 128 MB: small results stay in memory (fast, no disk), big ones go to disk. */
export const SPILL_AT = 128 * 1024 * 1024;

/**
 * 8 Dec 2026: pieces lifted the 2 GB single-buffer ceiling, but the whole result still sat in the
 * tab's memory: halving a 7 GB recording meant ~7 GB of RAM, and the tab dies first. Past
 * `SPILL_AT` the result is written to the site's private folder on disk (OPFS, Chrome/Edge/Firefox,
 * Safari 26+), so the limit is free disk space, not memory. A browser without OPFS writes keeps
 * the old in-memory pieces. mediabunny awaits the stream's close in `finalize()`, which is where the
 * disk file is closed, so `blob()` stays synchronous for every caller.
 */
export class PieceSink {
  private pieces: Piece[] = [];
  private disk: DiskFile | null = null;
  private kept: DiskResult | null = null;
  private readonly run = runs;
  private diskTried = false;
  private diskEnd = 0;
  private finished: Blob | null = null;
  private readonly spillAt: number;
  private readonly openDisk: () => Promise<DiskFile | null>;

  constructor(options: SinkOptions = {}) {
    this.spillAt = options.spillAt ?? spillThreshold();
    this.openDisk = options.openDisk ?? openOpfsFile;
  }

  /** True once the result lives on disk. */
  get onDisk(): boolean {
    return this.disk !== null || this.finished !== null;
  }

  write({ data, position }: PositionedWrite): void {
    const end = position + data.length;
    // Patch whatever already exists under this write.
    for (const piece of this.pieces) {
      const pieceEnd = piece.start + piece.bytes.length;
      const from = Math.max(position, piece.start);
      const to = Math.min(end, pieceEnd);
      if (from < to) piece.bytes.set(data.subarray(from - position, to - position), from - piece.start);
    }
    // Keep the parts nothing covered yet, as copies: the muxer may reuse its buffer.
    const covered = this.pieces
      .map((p) => [p.start, p.start + p.bytes.length] as const)
      .filter(([s, e]) => s < end && e > position)
      .sort((a, b) => a[0] - b[0]);
    let cursor = position;
    for (const [s, e] of covered) {
      if (s > cursor) this.add(cursor, data.subarray(cursor - position, s - position));
      cursor = Math.max(cursor, e);
    }
    if (cursor < end) this.add(cursor, data.subarray(cursor - position));
  }

  private add(start: number, bytes: Uint8Array) {
    this.pieces.push({ start, bytes: new Uint8Array(bytes) });
  }

  get size(): number {
    if (this.onDisk) return this.diskEnd;
    return this.pieces.reduce((n, p) => Math.max(n, p.start + p.bytes.length), 0);
  }

  /** Moves what is held so far onto disk, if this browser has one. Tried once. */
  private async spill(): Promise<void> {
    this.diskTried = true;
    const disk = await this.openDisk().catch(() => null);
    if (!disk) return;
    onDisk.add((this.kept = { disk, run: this.run, claimed: false }));
    for (const p of this.pieces) await this.orDrop(disk.write(p.start, p.bytes));
    this.diskEnd = this.pieces.reduce((n, p) => Math.max(n, p.start + p.bytes.length), 0);
    this.pieces = [];
    this.disk = disk;
  }

  /** A write that failed (a full disk) ends the job: the part already written goes too. */
  private async orDrop<T>(step: Promise<T>): Promise<T> {
    try {
      return await step;
    } catch (error) {
      if (this.kept) await drop(this.kept);
      throw error;
    }
  }

  private async writeAsync(chunk: PositionedWrite): Promise<void> {
    if (this.disk) {
      await this.orDrop(this.disk.write(chunk.position, chunk.data));
      this.diskEnd = Math.max(this.diskEnd, chunk.position + chunk.data.length);
      return;
    }
    this.write(chunk);
    if (!this.diskTried && this.size > this.spillAt) await this.spill();
  }

  /** Called when the muxer is done: the disk file is closed and kept as the result. */
  private async finish(): Promise<void> {
    if (!this.disk) return;
    this.finished = await this.orDrop(this.disk.close());
    this.disk = null;
    setTimeout(() => { if (this.kept && !this.kept.claimed && !this.kept.checked) void drop(this.kept); }, UNCLAIMED_MS);
  }

  /**
   * The file, in order; a gap (never written) is zeros, as it would be in a buffer. Asking for it is
   * what tells a finished run from a failed one, so the results of earlier runs go now.
   */
  blob(type: string): Blob {
    const out = this.peek(type);
    if (this.kept) this.kept.claimed = true;
    // Unclaimed ones may still be written: the scene detector saves shots side by side.
    for (const h of onDisk) if (h.claimed && h.run < this.run) void drop(h);
    return out;
  }

  /** The same file to look at before it is handed out: a later run must not take it for one already saved. */
  peek(type: string): Blob {
    if (this.disk) throw new Error('The result is still being written.');
    if (this.kept) this.kept.checked = true;
    if (this.finished) {
      const out = this.finished.slice(0, this.diskEnd, type);
      if (this.kept) fileOf.set(out, this.kept);
      return out;
    }
    const ordered = [...this.pieces].sort((a, b) => a.start - b.start);
    const parts: BlobPart[] = [];
    let at = 0;
    for (const p of ordered) {
      if (p.start > at) parts.push(new Uint8Array(p.start - at));
      parts.push(p.bytes);
      at = p.start + p.bytes.length;
    }
    return new Blob(parts, { type });
  }

  /** A `WritableStream` for mediabunny's `StreamTarget`. */
  stream(): WritableStream<PositionedWrite> {
    return new WritableStream({ write: (chunk) => this.writeAsync(chunk), close: () => this.finish() });
  }
}

/** `localStorage.sink_spill_mb` overrides the threshold, to test the disk path with small files. */
function spillThreshold(): number {
  try {
    const mb = Number(globalThis.localStorage?.getItem('sink_spill_mb'));
    if (mb > 0) return mb * 1024 * 1024;
  } catch {
    // Storage blocked: the default.
  }
  return SPILL_AT;
}

const OPFS_DIR = 'tool-results';
/** This tab: its files are named `<TAB>-<n>.bin`, and it holds the Web Lock of the same name. */
const TAB = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const lockOf = (tab: string) => `${OPFS_DIR}/${tab}`;
let files = 0;

/** Takes this tab's lock and keeps it until the tab is gone; rejects where there are no Web Locks. */
const holdTab = () =>
  new Promise<void>((granted, refused) => {
    navigator.locks.request(lockOf(TAB), () => { granted(); return new Promise<never>(() => {}); }).catch(refused);
  });

/**
 * Deletes results whose tab is gone. A second tab used to delete the first one's finished, unsaved
 * film. Names are read before locks: a file exists only under a lock already granted, so a tab that
 * starts in between is not taken for a closed one.
 */
async function sweep(dir: FileSystemDirectoryHandle): Promise<void> {
  const names: string[] = [];
  for await (const name of (dir as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
  const open = new Set((await navigator.locks.query()).held?.map((l) => l.name));
  for (const name of names) if (!open.has(lockOf(name.split('-')[0]))) await dir.removeEntry(name).catch(() => undefined);
}

/** Deletes, when a tool page opens, the results closed tabs left: without this they waited for the next big one. */
export async function dropOldResults(): Promise<void> {
  try {
    await sweep(await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_DIR));
  } catch {
    // no OPFS, no Web Locks, or nothing was ever written
  }
}

/** The lock, then one sweep, before this tab's first file. Without the lock the result stays in memory. */
let ready: Promise<void> | undefined;

/** A file in the site's private folder on disk (OPFS), or null where the browser has none. */
export async function openOpfsFile(): Promise<DiskFile | null> {
  const storage = globalThis.navigator?.storage;
  if (!storage?.getDirectory || typeof FileSystemFileHandle === 'undefined') return null;
  if (!('createWritable' in FileSystemFileHandle.prototype)) return null;
  const root = await storage.getDirectory();
  const dir = await root.getDirectoryHandle(OPFS_DIR, { create: true });
  await (ready ??= holdTab().then(() => sweep(dir).catch(() => undefined)));
  const name = `${TAB}-${++files}.bin`;
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  return {
    write: (position, data) => writable.write({ type: 'write', position, data: data as Uint8Array<ArrayBuffer> }),
    close: async () => {
      await writable.close();
      return handle.getFile();
    },
    remove: async () => {
      await writable.abort().catch(() => undefined); // already closed: nothing to abort
      await dir.removeEntry(name).catch(() => undefined);
    },
  };
}
