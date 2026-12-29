import { openVideo } from '../canvas-out';
import type { Shot } from '../dated-film';
import { canvasesAt } from '../decode/frames-at';
import { isPhoto } from '../holiday-video-maker';
import { openPhoto } from '../photo';
import { namingFiles } from '../split-screen';

type StillLook = 'wall' | 'turn';
export const printAspect = (w: number, h: number) => Math.min(1.27, Math.max(0.78, h / w));

export function printSize(index: number, w: number, h: number, look: StillLook = 'wall') {
  if (look === 'turn') {
    // Even 31 square RGBA canvases fit in 70 MB. Keep the backdrop uncropped for auto.
    const side = index ? 676 : 1920;
    const aspect = index ? printAspect(w, h) : h / w;
    return { width: Math.max(1, Math.round(side / Math.max(1, aspect))),
      height: Math.max(1, Math.round(side * Math.min(1, aspect))) };
  }
  const width = [1080, 900, 720][index] ?? 480;
  const height = Math.round(width * printAspect(w, h));
  return { width, height };
}

async function still(file: File, index: number, look: StillLook) {
  function copy(image: ImageBitmap | HTMLCanvasElement | OffscreenCanvas | null, w: number, h: number) {
    const { width, height } = printSize(index, w, h, look);
    const source = image && new OffscreenCanvas(width, height);
    if (source && image) {
      const ratio = Math.max(width / image.width, height / image.height);
      const dw = image.width * ratio, dh = image.height * ratio;
      source.getContext('2d')!.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
    }
    return { source, width, height, original: { width: w, height: h } };
  }
  if (isPhoto(file)) {
    const image = await openPhoto(file);
    try { return copy(image, image.width, image.height); }
    finally { image.close(); }
  }
  const clip = await openVideo(file, true);
  try {
    for await (const p of canvasesAt(clip, [clip.duration / 2])) {
      return copy(p?.canvas ?? null, clip.width, clip.height);
    }
    return copy(null, clip.width, clip.height);
  } finally { clip.input.dispose(); }
}

export async function prints(film: Shot[], look: StillLook) {
  const pictures: Awaited<ReturnType<typeof still>>[] = [];
  function release() {
    for (const { source } of pictures) if (source) source.width = source.height = 0;
  }
  try {
    for (const { file } of film) pictures.push(await namingFiles([file], still(file, pictures.length, look)));
    return { pictures, release };
  } catch (e) {
    release();
    throw e;
  }
}
