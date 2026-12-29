/**
 * The song a visitor already picked, carried from the BPM finder to Auto Montage. It stays in this
 * browser (IndexedDB) and is deleted when it is taken; one never taken is deleted by the next tool page
 * opened a day later (a visitor's file stays on their disk one day at most, Rustam, 2026-12-25).
 */
const DAY_MS = 86_400_000;
/** The address part that says a song is waiting. */
export const SONG_HASH = '#song';

interface Kept { file: File; at: number }

function store<T>(work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('song-handoff', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('song');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('song', 'readwrite');
      const request = work(tx.objectStore('song'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export const isFresh = (kept: Kept | undefined, now: number): kept is Kept => !!kept && now - kept.at < DAY_MS;

export const leaveSong = (file: File): Promise<unknown> => store((s) => s.put({ file, at: Date.now() } satisfies Kept, 'song'));

/** The waiting song, once: it is deleted here. Null when there is none, it is old, or storage is blocked. */
export async function takeSong(): Promise<File | null> {
  try {
    const kept = await store<Kept | undefined>((s) => s.get('song'));
    if (kept) await store((s) => s.delete('song'));
    return isFresh(kept, Date.now()) ? kept.file : null;
  } catch {
    return null;
  }
}

/** Deletes a song nobody came for. */
export async function dropOldSong(): Promise<void> {
  try {
    const known = await indexedDB.databases?.();
    if (known && !known.some((d) => d.name === 'song-handoff')) return;
    const kept = await store<Kept | undefined>((s) => s.get('song'));
    if (kept && !isFresh(kept, Date.now())) await store((s) => s.delete('song'));
  } catch {
    // storage blocked: nothing was kept either
  }
}
