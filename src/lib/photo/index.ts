/**
 * Any photo a phone makes, opened in any browser. Only Safari reads HEIC, the iPhone's own format; elsewhere the
 * file is turned into a JPEG by libheif in a worker, on the person's device. The decoder (about 1.5 MB) is fetched
 * with the first HEIC, never before.
 */
import js from 'libheif-js/libheif-wasm/libheif.js?url';
import wasm from 'libheif-js/libheif-wasm/libheif.wasm?url';

export const isHeic = (f: { type: string; name: string }) => /^image\/hei[cf]/.test(f.type) || /\.hei[cf]$/i.test(f.name);

interface Job { file: File; done: (b: Blob) => void; failed: (e: Error) => void }
type Convert = (file: File) => Promise<Blob>;

/** Jobs over `size` converters at once; `first` puts a job ahead of the thumbnails still waiting. */
export function pool(size: number, make: () => Convert) {
  const waiting: Job[] = [];
  const idle: Convert[] = [];
  let made = 0;
  const next = () => {
    while (waiting.length && (idle.length || made < size)) {
      const convert = idle.pop() ?? (made++, make());
      const job = waiting.shift()!;
      void convert(job.file).then(job.done, job.failed).finally(() => { idle.push(convert); next(); });
    }
  };
  return {
    add: (file: File) => new Promise<Blob>((done, failed) => { waiting.push({ file, done, failed }); next(); }),
    first: (file: File) => {
      const i = waiting.findIndex((j) => j.file === file);
      if (i > 0) waiting.unshift(...waiting.splice(i, 1));
    },
  };
}

function inWorker(): Convert {
  const worker = new Worker(new URL('./heic-worker.ts', import.meta.url));
  return (file) => new Promise((done, failed) => {
    worker.onmessage = (e: MessageEvent<{ blob?: Blob; error?: string }>) => (e.data.blob ? done(e.data.blob) : failed(new Error(e.data.error)));
    worker.onerror = (e) => failed(new Error(e.message || 'the HEIC reader did not load'));
    worker.postMessage({ file, js: new URL(js, location.href).href, wasm: new URL(wasm, location.href).href });
  });
}

const heics = pool(2, inWorker);
const ready = new WeakMap<File, Promise<Blob>>();

/** The file itself when the browser can show it, else its JPEG. Converted once, however often it is asked for. */
export function showable(file: File): Promise<Blob> {
  if (!isHeic(file)) return Promise.resolve(file);
  let known = ready.get(file);
  if (!known) {
    known = createImageBitmap(file).then((b) => { b.close(); return file; }, () => heics.add(file));
    ready.set(file, known);
    known.catch(() => ready.delete(file)); // a failed download of the reader may work on the next try
  }
  return known;
}

/** The photo's pixels, for a render that is waiting for them. */
export async function openPhoto(file: File): Promise<ImageBitmap> {
  try {
    const shown = showable(file);
    heics.first(file);
    return await createImageBitmap(await shown);
  } catch {
    throw new Error(`${file.name}: this photo does not open. JPG, PNG, WebP and HEIC work.`);
  }
}
