/**
 * Canvas filters where the browser has none. Safari does not implement `ctx.filter` (WebKit 27.2: the
 * property is undefined, setting it does nothing), so Video Filters saved the unchanged video there and
 * the blurred backdrops came out sharp and bright. Every filtered draw goes through `drawFiltered`:
 * `ctx.filter` where it works, the same arithmetic on the pixels where it does not.
 */
type Ctx = OffscreenCanvasRenderingContext2D;
type Matrix = readonly number[];

/** One CSS filter function: `brightness`, `contrast`, `saturate`, `sepia` take a factor, `hue-rotate` degrees, `blur` pixels. */
export type Step = readonly ['blur' | 'brightness' | 'contrast' | 'saturate' | 'sepia' | 'hue-rotate', number];

const UNIT: Partial<Record<Step[0], string>> = { blur: 'px', 'hue-rotate': 'deg' };
export const cssFilter = (steps: readonly Step[]): string => steps.map(([name, v]) => `${name}(${v}${UNIT[name] ?? ''})`).join(' ');

let works: boolean | undefined;
/** Whether a filter changes what is drawn: the property must exist, and a white pixel must come out dark. */
export function canFilter(): boolean {
  if (works !== undefined) return works;
  const ctx = new OffscreenCanvas(1, 1).getContext('2d');
  if (!ctx) return false;
  if (typeof ctx.filter !== 'string') return (works = false);
  ctx.filter = 'brightness(0)';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1, 1);
  return (works = ctx.getImageData(0, 0, 1, 1).data[0] < 128);
}

/** The colour matrix of a step, row by row (Filter Effects, section 13); null for the per-channel ones. */
function matrixOf([name, v]: Step): Matrix | null {
  const mix = (full: Matrix, keep: number) => full.map((x, i) => x * (1 - keep) + (i % 4 === 0 ? keep : 0));
  if (name === 'saturate') return mix([0.213, 0.715, 0.072, 0.213, 0.715, 0.072, 0.213, 0.715, 0.072], v);
  if (name === 'sepia') return mix([0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131], 1 - Math.min(1, v));
  if (name !== 'hue-rotate') return null;
  const c = Math.cos((v * Math.PI) / 180), s = Math.sin((v * Math.PI) / 180);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
}

/** The colour steps applied in order to opaque RGBA pixels, each rounded and clamped as the browser does. */
export function filterPixels(data: Uint8ClampedArray, steps: readonly Step[]): void {
  const table = Uint8ClampedArray.from({ length: 256 }, (_, i) => i);
  let pending = false;
  const flush = () => {
    if (pending) for (let i = 0; i < data.length; i += 4) { data[i] = table[data[i]]; data[i + 1] = table[data[i + 1]]; data[i + 2] = table[data[i + 2]]; }
    table.forEach((_, i) => { table[i] = i; });
    pending = false;
  };
  for (const step of steps) {
    const [name, v] = step;
    if (name === 'blur' || v === (name === 'sepia' || name === 'hue-rotate' ? 0 : 1)) continue;
    const m = matrixOf(step);
    if (!m) {
      const add = name === 'contrast' ? 127.5 * (1 - v) : 0;
      table.forEach((x, i) => { table[i] = x * v + add; });
      pending = true;
      continue;
    }
    flush();
    const [a, b, c, d, e, f, g, h, k] = m;
    for (let i = 0; i < data.length; i += 4) {
      const R = data[i], G = data[i + 1], B = data[i + 2];
      data[i] = a * R + b * G + c * B;
      data[i + 1] = d * R + e * G + f * B;
      data[i + 2] = g * R + h * G + k * B;
    }
  }
  flush();
}

/** Three running averages, which together are close to a Gaussian of `sigma`. The edge pixel repeats past the edge. */
export function blurPixels(data: Uint8ClampedArray, width: number, height: number, sigma: number): void {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const line = new Float32Array(Math.max(width, height));
  const pass = (count: number, stride: number, start: number) => {
    const last = count - 1;
    let sum = 0;
    for (let i = 0; i < count; i++) line[i] = data[start + i * stride];
    for (let i = -r; i <= r; i++) sum += line[Math.min(last, Math.max(0, i))];
    for (let i = 0; i < count; i++) {
      data[start + i * stride] = sum / (2 * r + 1);
      sum += line[Math.min(last, i + r + 1)] - line[Math.max(0, i - r)];
    }
  };
  for (let n = 0; n < 3; n++) for (let c = 0; c < 3; c++) {
    for (let y = 0; y < height; y++) pass(width, 4, y * width * 4 + c);
    for (let x = 0; x < width; x++) pass(height, width * 4, x * 4 + c);
  }
}

let scratch: OffscreenCanvas | undefined;

/**
 * Draw `image` into the box of an opaque canvas through `steps`. Set for every picture: a graphics card
 * that restarts gives the canvas back with no filter on it. Without `ctx.filter` the picture is made on a
 * scratch canvas, for a blur one so small that sigma is 2 there: the blur hides the difference and a
 * 1280x720 backdrop costs a few milliseconds. The box must cover the canvas.
 */
export function drawFiltered(ctx: Ctx, image: CanvasImageSource, x: number, y: number, w: number, h: number, steps: readonly Step[]): void {
  if (canFilter()) {
    ctx.filter = cssFilter(steps);
    ctx.drawImage(image, x, y, w, h);
    ctx.filter = 'none';
    return;
  }
  const { width, height } = ctx.canvas;
  const blur = steps.find(([name]) => name === 'blur')?.[1] ?? 0;
  const shrink = Math.max(1, blur / 2);
  const sw = Math.max(1, Math.round(width / shrink)), sh = Math.max(1, Math.round(height / shrink));
  scratch ??= new OffscreenCanvas(sw, sh);
  if (scratch.width !== sw || scratch.height !== sh) { scratch.width = sw; scratch.height = sh; }
  const small = scratch.getContext('2d', { willReadFrequently: true });
  if (!small) throw new Error('Canvas is unavailable in this browser.');
  small.clearRect(0, 0, sw, sh);
  small.imageSmoothingQuality = 'high';
  small.drawImage(image, (x * sw) / width, (y * sh) / height, (w * sw) / width, (h * sh) / height);
  const pixels = small.getImageData(0, 0, sw, sh);
  if (blur) blurPixels(pixels.data, sw, sh, blur / shrink);
  filterPixels(pixels.data, steps);
  small.putImageData(pixels, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scratch, 0, 0, width, height);
}
