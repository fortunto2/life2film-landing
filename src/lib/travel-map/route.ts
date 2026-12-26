/**
 * The route as a film: where the camera is and how far the traveller has got at any second. Pure maths,
 * so the preview and the saved MP4 are the same film (draw.ts paints what this says).
 */
import { distance, type Point } from './places';

/** The world is WORLD units wide in Web Mercator, x to the right, y down. */
export const WORLD = 4096;
export type XY = [number, number];

export const project = ({ lat, lon }: Point): XY => {
  const s = Math.sin((Math.max(-84, Math.min(84, lat)) * Math.PI) / 180);
  return [(lon / 360 + 0.5) * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
};

/** Mercator stretches the map away from the equator: world units one km takes at world height `y`. */
export const unitsPerKm = (y: number): number => (WORLD / 40_075) * Math.cosh(Math.PI * (1 - (2 * y) / WORLD));

export interface Stop extends Point { label: string; picture?: CanvasImageSource & { width: number; height: number } }
export type Travel = 'auto' | 'plane' | 'line';
/** A leg longer than this flies when the page decides. */
export const FLIGHT_KM = 400;
export const MAX_STOPS = 15;

export interface Leg { from: XY; bend: XY; to: XY; km: number; plane: boolean; start: number; end: number }
export interface View { x: number; y: number; scale: number }
export interface Route { points: XY[]; legs: Leg[]; km: number; arrive: number[]; duration: number; keys: { t: number; view: View }[] }

const INTRO = 2, OUTRO = 3.2, HOLD = 0.9, HOLD_PICTURE = 2;
/** The camera never comes closer than this across the frame's short side: the coastline is drawn to about 1 km. */
const CLOSEST_KM = 260;

export const along = (l: Pick<Leg, 'from' | 'bend' | 'to'>, p: number): XY =>
  [0, 1].map((k) => (1 - p) ** 2 * l.from[k] + 2 * p * (1 - p) * l.bend[k] + p * p * l.to[k]) as XY;

export const ease = (p: number): number => { const q = Math.min(1, Math.max(0, p)); return q * q * (3 - 2 * q); };

/** The view that holds all `points` with room around them for the labels. */
export function fit(points: XY[], W: number, H: number): View {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const wide = Math.max(...xs) - Math.min(...xs), high = Math.max(...ys) - Math.min(...ys);
  const closest = Math.min(W, H) / (CLOSEST_KM * unitsPerKm(y));
  // the map ends inside the frame only when a trip round the world would not fit across it otherwise
  const farthest = Math.min(H / WORLD, (W * 0.84) / Math.max(wide, 1e-6));
  const scale = Math.max(farthest, Math.min(closest, (W * 0.66) / Math.max(wide, 1e-6), (H * 0.56) / Math.max(high, 1e-6)));
  const half = H / scale / 2;
  return { x, y: half * 2 > WORLD ? WORLD / 2 : Math.max(half, Math.min(WORLD - half, y)), scale };
}

/** Seconds a leg takes on screen: a long flight is slower than a hop, not a hundred times slower. */
const legSeconds = (km: number): number => Math.min(3.4, Math.max(1.5, 1.5 + 0.45 * Math.log2(Math.max(1, km / 200))));

export function planRoute(stops: Stop[], travel: Travel, W: number, H: number): Route {
  // each stop is reached the shorter way round: Tokyo to Los Angeles crosses the Pacific, not Europe
  const points: XY[] = [];
  for (const s of stops) {
    const [x, y] = project(s), last = points.at(-1);
    points.push([last ? x + Math.round((last[0] - x) / WORLD) * WORLD : x, y]);
  }
  const hold = (i: number) => (stops[i].picture ? HOLD_PICTURE : HOLD);
  const arrive = [INTRO * 0.6];
  let t = INTRO + (stops[0]?.picture ? HOLD_PICTURE - HOLD : 0);
  const legs = points.slice(1).map((to, i): Leg => {
    const from = points[i], km = distance(stops[i], stops[i + 1]);
    const plane = travel === 'plane' || (travel === 'auto' && km > FLIGHT_KM);
    const dx = to[0] - from[0], dy = to[1] - from[1];
    // the arc goes up the map whichever way the leg runs
    const lift = (plane ? 0.22 : 0.07) * (dx >= 0 ? 1 : -1);
    const bend: XY = [(from[0] + to[0]) / 2 + dy * lift, (from[1] + to[1]) / 2 - dx * lift];
    const start = t, end = start + legSeconds(km);
    arrive.push(end);
    t = end + hold(i + 1);
    return { from, bend, to, km, plane, start, end };
  });
  const duration = t + OUTRO;

  const whole = points.length ? fit(legs.length ? legs.flatMap((l) => [l.from, along(l, 0.5), l.to]) : points, W, H) : { x: WORLD / 2, y: WORLD / 2, scale: H / WORLD };
  const keys = [{ t: 0, view: whole }, { t: 0.5, view: whole }];
  for (const l of legs) {
    const v = fit([l.from, along(l, 0.5), l.to], W, H);
    keys.push({ t: l.start, view: v }, { t: l.end, view: v });
  }
  if (legs.length) keys.push({ t: t + 0.9, view: whole });
  return { points, legs, km: legs.reduce((a, l) => a + l.km, 0), arrive, duration, keys };
}

/** The camera at `t`: eased between the views, the zoom in equal ratios so it never lurches. */
export function viewAt(r: Route, t: number): View {
  const i = r.keys.findIndex((k) => k.t > t);
  if (i < 0) return r.keys[r.keys.length - 1].view;
  if (i === 0) return r.keys[0].view;
  const a = r.keys[i - 1], b = r.keys[i];
  const p = ease((t - a.t) / (b.t - a.t));
  const scale = a.view.scale * (b.view.scale / a.view.scale) ** p;
  // the centre moves with the zoom, not with the clock: what both views show stays in the frame between them
  const q = Math.abs(1 / b.view.scale - 1 / a.view.scale) < 1e-9 ? p : (1 / scale - 1 / a.view.scale) / (1 / b.view.scale - 1 / a.view.scale);
  return { x: a.view.x + (b.view.x - a.view.x) * q, y: a.view.y + (b.view.y - a.view.y) * q, scale };
}

/** How much of leg `l` is behind the traveller at `t`, 0..1. */
export const progress = (l: Leg, t: number): number => ease((t - l.start) / (l.end - l.start));
