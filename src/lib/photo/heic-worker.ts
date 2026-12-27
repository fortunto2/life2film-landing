/// <reference lib="webworker" />
/**
 * One HEIC photo in, one JPEG out, off the main thread. libheif (LGPL-3.0, github.com/strukturag/libheif) is
 * loaded from its own unmodified files, whose addresses arrive with the job, so this worker has no imports.
 */
interface HeifImage { get_width(): number; get_height(): number; is_primary(): boolean; free(): void; display(out: ImageData, done: (d: ImageData | null) => void): void }
interface Heif { ready: Promise<unknown>; HeifDecoder: new () => { decode(b: ArrayBuffer): HeifImage[] } }
declare const libheif: (o: { locateFile: () => string }) => Heif;

const scope = self as unknown as DedicatedWorkerGlobalScope;
/** Longest side of the JPEG: enough to fill a 1080x1920 frame from a landscape photo, a quarter of the memory of 48 MP. */
const LONG_SIDE = 3072;
let heif: Promise<Heif> | null = null;

async function load(js: string, wasm: string): Promise<Heif> {
  scope.importScripts(js);
  const lib = libheif({ locateFile: () => wasm });
  await lib.ready;
  return lib;
}

/** An iPhone writes Display P3; read as sRGB its colours come out pale. The profile's name is UTF-16. */
const isP3 = (b: ArrayBuffer) => new TextDecoder('latin1').decode(b.slice(0, 64 * 1024)).replaceAll('\0', '').includes('Display P3');

/**
 * Display P3 to sRGB in place: both share one tone curve, so it is undone, the primaries are changed, and it is
 * applied again. By hand because Firefox has no ImageData in P3; the films are sRGB anyway.
 */
function toSrgb(d: Uint8ClampedArray) {
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  const coded = Uint8ClampedArray.from({ length: 4096 }, (_, i) => 255 * (i / 4095 <= 0.0031308 ? (i / 4095) * 12.92 : 1.055 * (i / 4095) ** (1 / 2.4) - 0.055));
  const code = (v: number) => coded[v <= 0 ? 0 : v >= 1 ? 4095 : (v * 4095 + 0.5) | 0];
  for (let i = 0; i < d.length; i += 4) {
    const r = linear[d[i]], g = linear[d[i + 1]], b = linear[d[i + 2]];
    d[i] = code(1.22494 * r - 0.22494 * g);
    d[i + 1] = code(-0.042057 * r + 1.042057 * g);
    d[i + 2] = code(-0.019638 * r - 0.078636 * g + 1.098274 * b);
  }
}

scope.onmessage = async (e: MessageEvent<{ file: Blob; js: string; wasm: string }>) => {
  try {
    const lib = await (heif ??= load(e.data.js, e.data.wasm).catch((error) => {
      heif = null; // the worker outlives a failed download, and the next photo may get through
      throw error;
    }));
    const bytes = await e.data.file.arrayBuffer();
    const images = new lib.HeifDecoder().decode(bytes);
    const image = images.find((i) => i.is_primary()) ?? images[0];
    if (!image) throw new Error('no picture inside');
    const w = image.get_width(), h = image.get_height();
    const pixels = new ImageData(w, h);
    await new Promise<void>((ok, no) => image.display(pixels, (d) => (d ? ok() : no(new Error('it does not decode')))));
    for (const i of images) i.free();
    const full = new OffscreenCanvas(w, h);
    full.getContext('2d')!.putImageData(pixels, 0, 0);
    const s = Math.min(1, LONG_SIDE / Math.max(w, h));
    const out = new OffscreenCanvas(Math.round(w * s), Math.round(h * s));
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full, 0, 0, out.width, out.height);
    if (isP3(bytes)) {
      const small = ctx.getImageData(0, 0, out.width, out.height);
      toSrgb(small.data);
      ctx.putImageData(small, 0, 0);
    }
    scope.postMessage({ blob: await out.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) });
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
