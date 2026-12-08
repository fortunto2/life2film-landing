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
 * `close` hands back the finished file as a Blob backed by the disk, not by memory.
 */
export interface DiskFile {
  write(position: number, data: Uint8Array): Promise<void>;
  close(): Promise<Blob>;
}

export interface SinkOptions {
  /** Past this many bytes the result moves to disk. */
  spillAt?: number;
  /** Opens the disk file; null when this browser has none. Injected in tests. */
  openDisk?: () => Promise<DiskFile | null>;
}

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
    for (const p of this.pieces) await disk.write(p.start, p.bytes);
    this.diskEnd = this.pieces.reduce((n, p) => Math.max(n, p.start + p.bytes.length), 0);
    this.pieces = [];
    this.disk = disk;
  }

  private async writeAsync(chunk: PositionedWrite): Promise<void> {
    if (this.disk) {
      await this.disk.write(chunk.position, chunk.data);
      this.diskEnd = Math.max(this.diskEnd, chunk.position + chunk.data.length);
      return;
    }
    this.write(chunk);
    if (!this.diskTried && this.size > this.spillAt) await this.spill();
  }

  /** Called when the muxer is done: the disk file is closed and kept as the result. */
  private async finish(): Promise<void> {
    if (!this.disk) return;
    this.finished = await this.disk.close();
    this.disk = null;
  }

  /** The file, in order; a gap (never written) is zeros, as it would be in a buffer. */
  blob(type: string): Blob {
    if (this.finished) return this.finished.slice(0, this.diskEnd, type);
    if (this.disk) throw new Error('The result is still being written.');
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
/** Files this page made: the only ones a later clean-up must not delete (a result may still be saved). */
const ownFiles = new Set<string>();

/** Deletes results left by earlier visits; a file in use elsewhere refuses and stays. */
async function sweep(dir: FileSystemDirectoryHandle): Promise<void> {
  const names: string[] = [];
  for await (const name of (dir as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
  for (const name of names) if (!ownFiles.has(name)) await dir.removeEntry(name).catch(() => undefined);
}

/** A file in the site's private folder on disk (OPFS), or null where the browser has none. */
export async function openOpfsFile(): Promise<DiskFile | null> {
  const storage = globalThis.navigator?.storage;
  if (!storage?.getDirectory || typeof FileSystemFileHandle === 'undefined') return null;
  if (!('createWritable' in FileSystemFileHandle.prototype)) return null;
  const root = await storage.getDirectory();
  const dir = await root.getDirectoryHandle(OPFS_DIR, { create: true });
  if (ownFiles.size === 0) await sweep(dir).catch(() => undefined);
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.bin`;
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  ownFiles.add(name);
  return {
    write: (position, data) => writable.write({ type: 'write', position, data: data as Uint8Array<ArrayBuffer> }),
    close: async () => {
      await writable.close();
      return handle.getFile();
    },
  };
}
