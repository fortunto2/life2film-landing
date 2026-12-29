/**
 * The looks playing on the page before anything is rendered: a small canvas on each look's card and the large one
 * by the settings. Until the person picks files they play twelve pictures of ours (public/img/looks/year.webp, no
 * people); after that, the person's own. Drawn by the code of the films, so what plays is what is saved.
 */
import { frameFor, isPhoto, type Shape } from '../holiday-video-maker';
import type { Shot } from '../dated-film';
import { openPhoto } from '../photo';
import { makePreview, type Preview, type PreviewOptions, type PreviewPicture } from './preview';
import type { LookId } from './words';

/** Wide enough for the canvases, small enough that sixty of them stay under 25 MB on a phone. */
const SMALL = 270;

function small(source: CanvasImageSource, width: number, height: number): PreviewPicture {
  const c = document.createElement('canvas'), s = Math.min(1, SMALL / Math.min(width, height), Math.sqrt((SMALL * SMALL * 16) / 9 / (width * height)));
  c.width = Math.round(width * s); c.height = Math.round(height * s);
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  return { source: c, width: c.width, height: c.height };
}

/** The middle frame of a clip, through a <video>: the page has not loaded a decoder yet. */
async function clipFrame(file: File): Promise<PreviewPicture | null> {
  const v = document.createElement('video'), url = URL.createObjectURL(file);
  const event = (name: string) => new Promise<boolean>((done) => {
    v.addEventListener(name, () => done(true), { once: true });
    v.addEventListener('error', () => done(false), { once: true });
    setTimeout(() => done(false), 4000);
  });
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    const loaded = event('loadeddata');
    v.src = `${url}#t=0.1`; // iPhone loads a frame only when a time is asked for
    if (!(await loaded) || !v.videoWidth) return null;
    const sought = event('seeked');
    v.currentTime = Number.isFinite(v.duration) ? v.duration / 2 : 0;
    await sought;
    return small(v, v.videoWidth, v.videoHeight);
  } finally {
    v.removeAttribute('src'); v.load();
    URL.revokeObjectURL(url);
  }
}

async function photoSmall(file: File): Promise<PreviewPicture> {
  const b = await openPhoto(file);
  try { return small(b, b.width, b.height); } finally { b.close(); }
}

/** Twelve pictures of ours, one a month of `year`, cut from one sheet of 4 by 3. */
async function ourYear(src: string, year: number): Promise<Map<File, { shot: Shot; picture: PreviewPicture }>> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = img.naturalWidth / 4, h = img.naturalHeight / 3;
  return new Map(Array.from({ length: 12 }, (_, m) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img, -(m % 4) * w, -Math.floor(m / 4) * h);
    const file = new File([], `${m}.jpg`, { type: 'image/jpeg' });
    return [file, { shot: { file, at: new Date(year, m, 14) }, picture: { source: c, width: w, height: h } }];
  }));
}

/** Plays films on canvases that are on screen, 25 frames a second; one still each for people who ask for less motion. */
function player() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const films = new Map<HTMLCanvasElement, { film: Preview; from: number; still: number }>();
  const visible = new Set<Element>();
  let held = false, timer = 0, last = 0;
  const paint = (canvas: HTMLCanvasElement, now: number) => {
    const { film, from, still: moment } = films.get(canvas)!;
    film.draw(canvas.getContext('2d')!, still ? moment : Math.max(0, now - from) / 1000);
  };
  const tick = (now: number) => {
    timer = 0;
    if (now - last >= 39) { last = now; for (const c of films.keys()) if (visible.has(c)) paint(c, now); }
    wake();
  };
  const wake = () => { if (!timer && !held && !still && visible.size) timer = requestAnimationFrame(tick); };
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target);
    wake();
  });
  return {
    /** `at`: the second to go on from; without it the film goes on from where the canvas was. */
    play(canvas: HTMLCanvasElement, film: Preview, at?: number) {
      const before = films.get(canvas);
      films.set(canvas, { film, still: at ?? (canvas.dataset.look ? film.poster : film.lineAt), from: at === undefined ? before?.from ?? performance.now() : performance.now() - at * 1000 });
      if (!before) seen.observe(canvas);
      paint(canvas, performance.now());
      wake();
    },
    /** Let go of the canvas's film, and of the pictures it holds. */
    stop(canvas: HTMLCanvasElement) {
      films.delete(canvas); visible.delete(canvas); seen.unobserve(canvas);
      canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    },
    /** Pictures arrived: a player that stands still has to be painted again. */
    refresh() { for (const c of films.keys()) paint(c, performance.now()); },
    hold(on: boolean) { held = on; wake(); },
  };
}

export interface Lines { line: string; end: string }
export interface LiveState {
  shots: Shot[];
  shape: Shape;
  chosen: LookId;
  names: boolean;
  most: number;
  /** The lines of a look: what the person typed, or the page's own for that look. */
  lines: (look: LookId) => Lines;
  year: PreviewOptions['year'];
}

export function liveLooks(cards: Map<LookId, HTMLCanvasElement>, stage: HTMLCanvasElement, lang: PreviewOptions['lang'], sheet: string) {
  const films = player();
  const pictures = new Map<File, PreviewPicture>();
  const ready = new Set<File>(); // tried once, whether or not it opened
  let ours: Awaited<ReturnType<typeof ourYear>> | null = null;
  let state: LiveState | null = null;
  let held = false, loading = false;
  const started = new Set<HTMLCanvasElement>();

  const picture = (file: File): PreviewPicture => {
    const mine = ours?.get(file)?.picture ?? pictures.get(file);
    if (mine) return mine;
    const empty: PreviewPicture = { source: null, width: 3, height: 4 };
    pictures.set(file, empty);
    return empty;
  };

  /** Rebuild every film from the state; `at` moves the large one to that second. Returns the files they draw. */
  function draw(at?: 'line' | 'end'): File[] {
    if (!state) return [];
    const own = state.shots.length > 0, shots = own ? state.shots : [...(ours?.values() ?? [])].map((x) => x.shot);
    if (!shots.length) { [stage, ...cards.values()].forEach(films.stop); return []; }
    const film = (look: LookId, shape: Shape) => makePreview(shots, picture, { look, ...state!.lines(look), names: state!.names, most: state!.most, lang, year: state!.year, shape });
    const large = film(state.chosen, state.shape);
    const [w, h] = frameFor(state.shape, large.files.map(picture).filter((p) => p.source));
    const width = 360, height = Math.round((width * h) / w);
    if (stage.width !== width || stage.height !== height) { stage.width = width; stage.height = height; }
    if (own) films.play(stage, large, at === 'line' ? large.lineAt : at === 'end' ? Math.max(0, large.seconds - 1.2) : undefined);
    else films.stop(stage);
    const files = new Set(large.files);
    for (const [look, canvas] of cards) {
      const small = film(look, '9:16');
      films.play(canvas, small, started.has(canvas) ? undefined : small.poster);
      started.add(canvas);
      small.files.forEach((f) => files.add(f));
    }
    return [...files];
  }

  /** Open the pictures the films need, one at a time, the chosen look's first; stops while a film is being made. */
  async function load() {
    if (loading) return;
    loading = true;
    try {
      for (let file; !held && (file = draw().find((f) => !ready.has(f) && !ours?.has(f)));) {
        const got = await (isPhoto(file) ? photoSmall(file) : clipFrame(file)).catch(() => null);
        const place = pictures.get(file);
        if (!place) continue; // taken out of the list meanwhile
        ready.add(file);
        if (got) Object.assign(place, got);
        films.refresh();
      }
    } finally { loading = false; }
    draw();
  }

  return {
    /** `at` moves the large film to the line that was just typed, or back to its start. */
    set(next: LiveState, at?: 'line' | 'end') {
      state = next;
      const there = new Set(next.shots.map((s) => s.file));
      for (const f of pictures.keys()) if (!there.has(f)) { pictures.delete(f); ready.delete(f); }
      draw(at);
      if (!there.size && !ours) {
        void ourYear(sheet, next.year.last).then(async (o) => { await document.fonts.ready; ours = o; draw(); }, () => {});
      } else void load();
    },
    /** Nothing plays or opens while the film is made: the phone's decoder and memory are for the film. */
    hold(on: boolean) { held = on; films.hold(on); if (!on) void load(); },
  };
}
