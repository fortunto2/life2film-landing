/**
 * One frame of the travel map, drawn the same way for the live preview and for the saved MP4: the land,
 * the route so far with its plane, the pins and their names, the picture taken at a stop, the kilometres.
 */
import { drawLine, lineAlpha } from '../holiday-video-maker';
import { WORLD, along, ease, progress, project, viewAt, type Route, type Stop, type View, type XY } from './route';

export type Look = 'night' | 'day' | 'paper';
interface Ink { sea: string; land: string; coast: string; border: string; route: string; pin: string; text: string; halo: string }
const LOOKS: Record<Look, Ink> = {
  night: { sea: '#0b1324', land: '#1d2b45', coast: '#3a4f78', border: '#34466b', route: '#ffb454', pin: '#ffffff', text: '#ffffff', halo: 'rgba(5,10,22,0.85)' }, // design-gate: allow: ink of the saved film, not of the page
  day: { sea: '#a9d5ea', land: '#f6f1e4', coast: '#87b4c9', border: '#cfc5ae', route: '#e5484d', pin: '#1c2433', text: '#1c2433', halo: 'rgba(255,255,255,0.9)' }, // design-gate: allow: ink of the saved film, not of the page
  paper: { sea: '#e4d3ae', land: '#f5ead0', coast: '#a98d5c', border: '#cbb488', route: '#a4372b', pin: '#4a3418', text: '#3d2a12', halo: 'rgba(245,234,208,0.92)' }, // design-gate: allow: ink of the saved film, not of the page
};

// --- the map ---

interface Shape { points: Float32Array; box: [number, number, number, number]; closed: boolean }
export interface World { land: Shape[]; lakes: Shape[]; borders: Shape[] }

/** Delta-coded hundredths of a degree (scripts/build-map.py) into Mercator units. */
export function decode(line: number[], closed: boolean): Shape {
  const points = new Float32Array(line.length);
  const box: Shape['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  let lon = 0, lat = 0;
  for (let i = 0; i < line.length; i += 2) {
    lon += line[i]; lat += line[i + 1];
    const [x, y] = project({ lon: lon / 100, lat: lat / 100 });
    points[i] = x; points[i + 1] = y;
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  }
  return { points, box, closed };
}

export async function loadWorld(): Promise<World> {
  const r = await fetch('/maps/world.json');
  if (!r.ok) throw new Error(`The map did not load (${r.status}). Check the connection and try again.`);
  const raw = (await r.json()) as Record<'land' | 'lakes' | 'borders', number[][]>;
  return { land: raw.land.map((l) => decode(l, true)), lakes: raw.lakes.map((l) => decode(l, true)), borders: raw.borders.map((l) => decode(l, false)) };
}

/** Where the map stops: `project` holds every latitude inside 84 degrees. */
const FOOT = project({ lat: -90, lon: 0 })[1];

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * The shapes in view as one path, in pixels. A point closer than a pixel to the one before is skipped, and
 * what lies outside the frame is thinned hard: Eurasia is 30,000 points and a street-level frame needs 200.
 */
function trace(ctx: Ctx, shapes: Shape[], v: View, W: number, H: number): void {
  const left = v.x - W / 2 / v.scale, top = v.y - H / 2 / v.scale, right = left + W / v.scale, bottom = top + H / v.scale;
  ctx.beginPath();
  for (let shift = Math.floor(left / WORLD) * WORLD; shift < right; shift += WORLD) {
    for (const { points, box, closed } of shapes) {
      if (box[2] + shift < left || box[0] + shift > right || box[3] < top || box[1] > bottom) continue;
      if (Math.max(box[2] - box[0], box[3] - box[1]) * v.scale < 1.2) continue;
      let px = NaN, py = NaN, out = false;
      const last = points.length - 2;
      for (let i = 0; i <= last; i += 2) {
        const x = (points[i] + shift - left) * v.scale, y = (points[i + 1] - top) * v.scale;
        const away = x < -W || x > 2 * W || y < -H || y > 2 * H;
        const step = away && out ? W / 3 : 0.9;
        if (i && i !== last && Math.abs(x - px) < step && Math.abs(y - py) < step) continue;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        px = x; py = y; out = away;
      }
      if (closed) ctx.closePath();
    }
  }
}

function drawWorld(ctx: Ctx, world: World, ink: Ink, v: View, W: number, H: number, u: number): void {
  ctx.fillStyle = ink.sea;
  ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = 'round';
  trace(ctx, world.land, v, W, H);
  ctx.fillStyle = ink.land; ctx.fill('evenodd');
  ctx.strokeStyle = ink.coast; ctx.lineWidth = 1.6 * u; ctx.stroke();
  // below the map's last parallel Antarctica goes on (over the coastline drawn along its cut)
  const foot = (FOOT - v.y) * v.scale + H / 2 - 2 * u;
  if (foot < H) ctx.fillRect(0, foot, W, H - foot);
  trace(ctx, world.lakes, v, W, H);
  ctx.fillStyle = ink.sea; ctx.fill('evenodd');
  trace(ctx, world.borders, v, W, H);
  ctx.strokeStyle = ink.border; ctx.lineWidth = 1.8 * u; ctx.stroke();
}

// --- the trip on it ---

export interface Scene { world: World; route: Route; stops: Stop[]; look: Look; title: string; end: string; distance: (km: number) => string }

const font = (px: number, weight = 700) => `${weight} ${Math.round(px)}px "Space Grotesk Variable", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;

function plane(ctx: Ctx, x: number, y: number, angle: number, size: number, ink: Ink): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  // seen from above, the nose to the right
  for (const [i, [px, py]] of ([[1, 0], [0.8, 0.1], [0.3, 0.12], [-0.2, 0.85], [-0.42, 0.85], [-0.18, 0.12], [-0.62, 0.09], [-0.82, 0.34], [-0.96, 0.34], [-0.85, 0]] as XY[]).entries()) {
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  for (const [px, py] of [[-0.96, -0.34], [-0.82, -0.34], [-0.62, -0.09], [-0.18, -0.12], [-0.42, -0.85], [-0.2, -0.85], [0.3, -0.12], [0.8, -0.1]] as XY[]) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink.halo; ctx.lineWidth = 0.28; ctx.stroke();
  ctx.fillStyle = ink.pin; ctx.fill();
  ctx.restore();
}

interface Box { x: number; y: number; w: number; h: number }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function drawFrame(ctx: Ctx, scene: Scene, t: number, W: number, H: number): void {
  const { route, stops } = scene, ink = LOOKS[scene.look], u = Math.min(W, H) / 1080;
  const v = viewAt(route, t);
  const at = ([x, y]: XY): XY => [(x - v.x) * v.scale + W / 2, (y - v.y) * v.scale + H / 2];
  drawWorld(ctx, scene.world, ink, v, W, H, u);

  // the route: a halo under it so it reads over any coast
  let head: { at: XY; angle: number } | null = null;
  let km = 0;
  ctx.lineCap = 'round';
  for (const leg of route.legs) {
    const p = progress(leg, t);
    if (p <= 0) break;
    km += leg.km * p;
    const n = Math.max(2, Math.ceil(48 * p));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(along(leg, (p * i) / n));
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = ink.halo; ctx.lineWidth = 13 * u; ctx.stroke();
    if (leg.plane) ctx.setLineDash([22 * u, 16 * u]);
    ctx.strokeStyle = ink.route; ctx.lineWidth = 7 * u; ctx.stroke();
    ctx.setLineDash([]);
    if (p < 1) {
      const a = at(along(leg, Math.max(0, p - 0.01))), b = at(along(leg, Math.min(1, p + 0.01)));
      head = { at: at(along(leg, p)), angle: leg.plane ? Math.atan2(b[1] - a[1], b[0] - a[0]) : NaN };
    }
  }

  // pins and names; a name moves to the other side of its pin rather than cover another one
  const placed: Box[] = [];
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const now = stops.map((_, i) => i).filter((i) => t >= route.arrive[i] - 0.05);
  for (const i of [...now].reverse()) {
    const [x, y] = at(route.points[i]);
    const pop = ease((t - route.arrive[i]) / 0.35);
    ctx.beginPath(); ctx.arc(x, y, 17 * u * pop, 0, 7); ctx.fillStyle = ink.pin; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 9 * u * pop, 0, 7); ctx.fillStyle = ink.route; ctx.fill();
    const text = stops[i].label.trim();
    if (!text || stops.findIndex((s) => s.label === stops[i].label && s.lat === stops[i].lat) !== i) continue;
    const px = 46 * u;
    ctx.font = font(px);
    const w = ctx.measureText(text).width, gap = 28 * u, edge = 18 * u;
    // the side no leg leaves by comes first; above comes last, the arcs go up
    const near = [route.points[i - 1], route.points[i + 1]].filter(Boolean).map((q) => q[0] - route.points[i][0]);
    const spots = ([
      [near.filter((d) => d > 0).length, { x: x + gap, y: y - px / 2, w, h: px }], [near.filter((d) => d < 0).length, { x: x - gap - w, y: y - px / 2, w, h: px }],
      [0.5, { x: x - w / 2, y: y + gap, w, h: px }], [0.75, { x: x - w / 2, y: y - gap - px, w, h: px }],
    ] as [number, Box][]).sort((a, b) => a[0] - b[0]).map(([, box]) => box);
    const inside = (b: Box) => b.x > edge && b.x + b.w < W - edge && b.y > edge && b.y + b.h < H - edge;
    const spot = spots.find((b) => inside(b) && !placed.some((q) => overlaps(b, q)));
    if (!spot) continue; // no room: the pin alone; the name was on screen when the traveller arrived
    placed.push(spot);
    ctx.globalAlpha = pop;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink.halo; ctx.lineWidth = 11 * u; ctx.strokeText(text, spot.x, spot.y + px / 2);
    ctx.fillStyle = ink.text; ctx.fillText(text, spot.x, spot.y + px / 2);
    ctx.globalAlpha = 1;
  }

  if (head && Number.isFinite(head.angle)) plane(ctx, head.at[0], head.at[1], head.angle, 44 * u, ink);
  else if (head) { ctx.beginPath(); ctx.arc(head.at[0], head.at[1], 15 * u, 0, 7); ctx.fillStyle = ink.pin; ctx.fill(); ctx.strokeStyle = ink.route; ctx.lineWidth = 6 * u; ctx.stroke(); }

  drawPicture(ctx, scene, t, at, W, H, u);

  // the distance counts up at the foot of the frame, and the whole trip's line takes its place there
  const last = route.legs.at(-1), closing = route.duration - 2.6;
  if (last && t > route.legs[0].start) {
    const ends = t >= closing, text = ends ? scene.end : scene.distance(t >= last.end ? route.km : km);
    ctx.font = font((ends ? 66 : 50) * u);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.strokeStyle = ink.halo; ctx.lineWidth = 11 * u;
    ctx.strokeText(text, W / 2, H * 0.92, W * 0.92); ctx.fillStyle = ink.text; ctx.fillText(text, W / 2, H * 0.92, W * 0.92);
  }
  const opens = route.legs[0]?.start ?? route.duration;
  drawLine(ctx, scene.title, W, H, 'title', lineAlpha(t, 0.1, opens));
  const fade = Math.min(1, Math.max(0, (route.duration - t) / 0.5));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); }
}

/** The picture taken at a stop stands over its pin like a print while the traveller is there. */
function drawPicture(ctx: Ctx, { route, stops }: Scene, t: number, at: (p: XY) => XY, W: number, H: number, u: number): void {
  const i = stops.findIndex((s, k) => s.picture && t >= route.arrive[k] && t < (route.legs[k]?.start ?? route.arrive[k] + 2));
  const pic = stops[i]?.picture;
  if (!pic) return;
  const from = route.arrive[i], to = route.legs[i]?.start ?? from + 2;
  const p = Math.min(ease((t - from) / 0.35), ease((to - t) / 0.3));
  if (p <= 0) return;
  const side = 430 * u, k = side / Math.max(pic.width, pic.height), w = pic.width * k, h = pic.height * k, rim = 16 * u;
  const [x, y] = at(route.points[i]);
  const above = y - h - 90 * u > 20 * u;
  const cx = Math.min(W - w / 2 - 40 * u, Math.max(w / 2 + 40 * u, x)), cy = above ? y - h / 2 - 90 * u : Math.min(H - h / 2 - 40 * u, y + h / 2 + 90 * u);
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate(cx, cy);
  ctx.rotate(((i % 2 ? 1 : -1) * Math.PI) / 60);
  ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 12 * u;
  ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2 - rim, -h / 2 - rim, w + rim * 2, h + rim * 2);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(pic, -w / 2, -h / 2, w, h);
  ctx.restore();
}
