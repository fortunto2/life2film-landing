// Motion lab: six directions for "the rings are the years of a life; a calendar is one year, or many".
// Every direction is draw(ctx, t) with t in [0, L): a pure function of time (the flock is integrated
// once from t=0 with a fixed step and seeded noise), so any of them drops into a HyperFrames film as is.
const L = 10, FPS = 30, W = 360, H = 640, CX = 180, CY = 300;
const RINGS = window.RINGS, SC = 330 / RINGS.size;            // the kit's wheel, 330 px wide
const YEARS = RINGS.rings.length, Y0 = 2013;                    // one ring = one year: 2013…2026
const TAU = Math.PI * 2;
// ---- tiny math ----
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const STOPS = RINGS.paints.p1.stops.map(([o, c]) => [o, hex(c)]);
function sweep(u) { u = clamp(u); for (let i = 1; i < STOPS.length; i++) if (u <= STOPS[i][0]) { const [o0, c0] = STOPS[i - 1], [o1, c1] = STOPS[i], k = (u - o0) / (o1 - o0 || 1); return c0.map((v, j) => Math.round(lerp(v, c1[j], k))); } return STOPS[STOPS.length - 1][1]; }
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// colour of a point on ring i by the spec's own linear paint (endpoints in units of the radius)
function paintAt(ring, x, y) { const p = RINGS.paints[ring.paint], fx = p.from[0], fy = p.from[1], dx = p.to[0] - fx, dy = p.to[1] - fy; const u = ((x / ring.r - fx) * dx + (y / ring.r - fy) * dy) / (dx * dx + dy * dy); return sweep(u); }
// camera: spin about Z, tilt about X, perspective f
function camera(tilt, spin, f = 900, cx = CX, cy = CY) {
  const cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
  return (x, y, z) => { const x1 = x * cs - y * ss, y1 = x * ss + y * cs; const y2 = y1 * ct - z * st, d = y1 * st + z * ct; const k = f / (f - d); return [cx + x1 * k, cy + y2 * k, k, d]; };
}
// ---- one life: 14 years of days, trips (days with clips) seeded ----
const LIFE = (() => {
  const r = rng(7), days = [], trips = [];
  for (let y = 0; y < YEARS; y++) {
    const n = 2 + Math.floor(r() * 3) + (y > 9 ? 2 : 0);         // more filmed lately
    const ys = [];
    for (let k = 0; k < n; k++) { const d0 = Math.floor(r() * 350), len = 3 + Math.floor(r() * 10); ys.push([d0, d0 + len]); trips.push({ y, d0, d1: d0 + len, tile: trips.length % 20 }); }
    for (let d = 0; d < 365; d++) days.push({ y, d, mem: ys.some(([a, b]) => d >= a && d <= b), n: days.length });
  }
  return { days, trips };
})();
// the June trip of the last year: the one every direction ends on
const HERO = (() => { const t = { y: YEARS - 1, d0: 160, d1: 172, tile: 12 }; LIFE.trips.push(t); LIFE.days.filter((d) => d.y === t.y && d.d >= t.d0 && d.d <= t.d1).forEach((d) => (d.mem = true)); return t; })();
// ---- real frames: tiles cut from the app's gallery screenshot (5 x 4 clips) ----
const GALLERY = new Image(); GALLERY.src = '../assets/screens/shot-03.jpg';
function tile(ctx, i, x, y, w, h, a = 1, radius = 6) {
  if (!GALLERY.complete || a <= 0) return;
  const c = i % 5, r = Math.floor(i / 5) % 4, sx = 3 + c * 123.5, sy = 257 + r * 216, sw = 119, sh = 165;
  const k = Math.max(w / sw, h / sh), cw = w / k, ch = h / k;
  ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, radius); ctx.clip();
  ctx.drawImage(GALLERY, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, x - w / 2, y - h / 2, w, h); ctx.restore();
  ctx.save(); ctx.globalAlpha = a * 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, radius); ctx.stroke(); ctx.restore();
}
function ground(ctx, glow = 0.2) {
  ctx.fillStyle = '#000023'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, 330); g.addColorStop(0, `rgba(0,122,255,${glow})`); g.addColorStop(1, 'rgba(0,122,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function label(ctx, text, a, y = 560, size = 22) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#f2f2f4'; ctx.font = `500 ${size}px 'Space Grotesk'`; ctx.textAlign = 'center'; ctx.fillText(text, CX, y); ctx.restore(); }
// a ring of the spec in 3D: dashes from rings.json, its paint, drawn in short segments
function ring3(ctx, P, ring, { z = 0, rot = 0, a = 1, grow = 1, width = 1, wobble = null } = {}) {
  const r = ring.r * SC, N = 160, per = ring.dash ? (ring.dash[0] + ring.dash[1]) * SC : 0;
  let prev = null;
  for (let i = 0; i <= N * grow; i++) {
    const th = (i / N) * TAU, s = ring.r * SC * th;
    const on = !ring.dash || ((s + ring.dashOffset * SC) % per) < ring.dash[0] * SC;
    const rr = wobble ? r + wobble(th) : r;
    const x = rr * Math.cos(th + rot), y = rr * Math.sin(th + rot), p = P(x, y, z);
    if (prev && on) { ctx.strokeStyle = rgba(paintAt(ring, x / SC, y / SC), a); ctx.lineWidth = RINGS.stroke * SC * p[2] * width; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); }
    prev = on ? p : null;
  }
}
const spinOf = (ring, t, speed = 3) => (ring.turns * TAU * ring.direction * t * speed) / RINGS.loopSeconds;

// ===== A. Tree rings: a year a ring, grown from the centre, then the years part into a cone =====
function A(ctx, t) {
  ground(ctx);
  const tilt = io(seg(t, 3.6, 6)) * 1.0, P = camera(tilt, -0.3 * io(seg(t, 3.6, 6)));
  RINGS.rings.forEach((ring, i) => {
    const grow = out(seg(t, 0.2 + i * 0.22, 0.9 + i * 0.22));
    const z = io(seg(t, 4 + i * 0.04, 6.4 + i * 0.04)) * (i - 6) * 14 + (i === YEARS - 1 ? io(seg(t, 6.6, 7.6)) * 60 : 0);
    ring3(ctx, P, ring, { z, rot: spinOf(ring, t), grow, a: 0.95 });
  });
  const yr = Math.min(YEARS - 1, Math.floor(seg(t, 0.2, 0.2 + YEARS * 0.22) * YEARS));
  label(ctx, `${Y0 + yr}`, seg(t, 0.2, 0.6) * (1 - seg(t, 3.4, 3.8)), 120, 40);
  // the last year lifts; on some of its dashes, frames stand up (open), the rest stay closed
  const ring = RINGS.rings[YEARS - 1], z = 60;
  [0.1, 0.27, 0.45, 0.62, 0.8].forEach((u, k) => {
    const th = u * TAU + spinOf(ring, t), p = P(ring.r * SC * Math.cos(th), ring.r * SC * Math.sin(th), z + 10);
    const o = out(seg(t, 7.2 + k * 0.25, 8 + k * 0.25)) * (1 - seg(t, 9.4, 9.9));
    tile(ctx, LIFE.trips[k * 7].tile, p[0], p[1] - 34 * p[2] * o, 40 * p[2] * o, 58 * p[2] * o, o);
  });
  label(ctx, 'Every ring, a year.', seg(t, 6.8, 7.4) * (1 - seg(t, 9.4, 9.9)));
}
// ===== B. A flock of days: every day of a life flies as one murmuration, then settles into its ring =====
// A murmuration as a pure function of time: each day has a home in a 3D cloud; the cloud folds in
// travelling waves and turns, and perspective makes the dense/thin bands that read as a flock.
const HOME = (() => { const r = rng(11); return LIFE.days.map(() => { let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1); return [x, y, z]; }); })();
function flockAt(i, t) {
  let [x, y, z] = HOME[i]; x *= 1.9; y *= 0.85; z *= 0.7;
  y += 0.55 * Math.sin(1.6 * x + 1.3 * t) + 0.25 * Math.sin(3.1 * z - 0.9 * t);
  z += 0.45 * Math.cos(1.9 * x - 0.8 * t);
  x += 0.3 * Math.sin(2.3 * y + 0.7 * t);
  const a = t * 0.45, b = 0.5 * Math.sin(t * 0.35), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb;
  const k = 3.2 / (3.2 + z2), S = 66;
  return [x1 * S * k + 30 * Math.sin(t * 0.5), y1 * S * k - 20 + 25 * Math.sin(t * 0.37), k];
}
function B(ctx, t) {
  ground(ctx, 0.15);
  const settle = (d) => io(seg(t, 4.6 + d.y * 0.08, 6.6 + d.y * 0.08));
  for (const d of LIFE.days) {
    const i = d.n, [fx, fy, fk] = flockAt(i, t), ring = RINGS.rings[d.y];
    const th = (d.d / 365) * TAU - Math.PI / 2 + spinOf(ring, Math.max(0, t - 6), 4);
    const k = settle(d), x = lerp(fx, ring.r * SC * Math.cos(th), k), y = lerp(fy, ring.r * SC * Math.sin(th), k);
    const c = paintAt(ring, x / SC, y / SC);
    if (k < 1) { const [qx, qy] = flockAt(i, t - 0.12), px = lerp(qx, x, k), py = lerp(qy, y, k); ctx.strokeStyle = rgba(c, d.mem ? 0.55 : 0.18); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(CX + px, CY + py); ctx.lineTo(CX + x, CY + y); ctx.stroke(); }
    ctx.fillStyle = rgba(d.mem ? c : [200, 205, 230], d.mem ? 0.95 : 0.3); const s = (d.mem ? 2 : 1.2) * lerp(fk, 1, k); ctx.fillRect(CX + x - s / 2, CY + y - s / 2, s, s);
  }
  // trips open into frames; the rest of the life stays dots
  LIFE.trips.filter((tr) => tr.y >= YEARS - 4).slice(0, 6).forEach((tr, k) => {
    const ring = RINGS.rings[tr.y], th = ((tr.d0 + tr.d1) / 730) * TAU - Math.PI / 2 + spinOf(ring, t - 6, 4);
    const o = out(seg(t, 7.2 + k * 0.2, 8 + k * 0.2)) * (1 - seg(t, 9.5, 9.95));
    tile(ctx, tr.tile, CX + ring.r * SC * Math.cos(th), CY + ring.r * SC * Math.sin(th), 34 * o, 50 * o, o, 4);
  });
  label(ctx, '5,110 days. One life.', seg(t, 0.6, 1.4) * (1 - seg(t, 4, 4.6)));
  label(ctx, 'Some of them, filmed.', seg(t, 7.2, 7.8) * (1 - seg(t, 9.4, 9.9)));
}
// ===== C. Sunflower: days placed at the golden angle (phyllotaxis), growing out; zoom into one day =====
const GOLD = Math.PI * (3 - Math.sqrt(5));
function C(ctx, t) {
  ground(ctx, 0.12);
  const n = LIFE.days.length, shown = n * out(seg(t, 0.2, 4.2)), c = 2.05;
  const hero = LIFE.days.find((d) => d.y === HERO.y && d.d === 166), hp = [c * Math.sqrt(hero.n) * Math.cos(hero.n * GOLD), c * Math.sqrt(hero.n) * Math.sin(hero.n * GOLD)];
  const rot = t * 0.05, zk = io(seg(t, 5.4, 8.4)), zoom = Math.exp(lerp(0, Math.log(26), zk));
  const fx = lerp(0, hp[0], zk), fy = lerp(0, hp[1], zk);
  const dotsA = 1 - seg(t, 8.0, 8.8);
  ctx.save(); ctx.globalAlpha = dotsA; ctx.translate(CX, CY); ctx.scale(zoom, zoom); ctx.rotate(-rot * (1 - zk)); ctx.translate(-fx, -fy);
  for (let i = 0; i < shown; i++) {
    const d = LIFE.days[i], r = c * Math.sqrt(i), th = i * GOLD, breathe = 1 + 0.04 * Math.sin(t * 2 - r * 0.05);
    const x = r * Math.cos(th) * breathe, y = r * Math.sin(th) * breathe, col = sweep(d.y / (YEARS - 1));
    const s = (d.mem ? 1.7 : 0.9) * Math.min(1, (shown - i) / 60 + 0.3);
    ctx.fillStyle = rgba(d.mem ? col : [190, 195, 225], d.mem ? 0.95 : 0.3); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // the seed we zoom into becomes a frame, the frame fills the screen
  const o = seg(t, 7.6, 8.6), grow = io(seg(t, 8.2, 9.4));
  tile(ctx, HERO.tile, CX, CY, lerp(40, 300, grow), lerp(40, 460, grow), o * (1 - seg(t, 9.6, 9.95)), lerp(20, 28, grow));
  label(ctx, 'A life grows like a sunflower.', seg(t, 1, 1.8) * (1 - seg(t, 4.8, 5.4)));
  label(ctx, 'June 15, 2026', seg(t, 8.6, 9) * (1 - seg(t, 9.6, 9.95)), 600, 20);
}
// ===== D. Twelve month pages fold into the app's wheel; some cells open into frames =====
function D(ctx, t) {
  ground(ctx, 0.18);
  const k0 = (m) => io(seg(t, 1.6 + m * 0.1, 4 + m * 0.1)), spin = -io(seg(t, 5, 7)) * (166 / 365) * TAU;
  const mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; let n0 = 0;
  const yearDays = LIFE.days.filter((d) => d.y === YEARS - 1);
  for (let m = 0; m < 12; m++) {
    const gx = 30 + (m % 3) * 108, gy = 110 + Math.floor(m / 3) * 92, k = k0(m);
    for (let d = 0; d < mdays[m]; d++) {
      const day = yearDays[n0 + d], col = d % 7, row = Math.floor(d / 7);
      const x0 = gx + col * 12, y0 = gy + row * 12;
      const a = ((m + (col + 0.5) / 7) / 12) * TAU - Math.PI / 2 + spin * k, r = 92 + row * 13;
      const x = lerp(x0, CX + r * Math.cos(a), k), y = lerp(y0, CY + r * Math.sin(a), k), s = lerp(9, 11, k);
      const open = day.mem ? out(seg(t, 5.6 + (d % 5) * 0.15, 6.6 + (d % 5) * 0.15)) : 0;
      ctx.save(); ctx.translate(x, y); ctx.rotate((a + Math.PI / 2) * k);
      ctx.fillStyle = day.mem ? rgba(sweep(m / 11), 0.9 * (1 - open)) : 'rgba(140,145,190,0.22)'; ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 2); ctx.fill();
      if (open > 0) tile(ctx, (m * 3 + d) % 20, 0, 0, s, s, open, 2);
      ctx.restore();
    }
    n0 += mdays[m];
  }
  // month names on the pages, then the centre opens on the trip
  ctx.save(); ctx.font = "500 11px 'Space Grotesk'"; ctx.fillStyle = `rgba(207,207,214,${1 - seg(t, 1.4, 2)})`;
  'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').forEach((s, m) => ctx.fillText(s, 30 + (m % 3) * 108, 102 + Math.floor(m / 3) * 92)); ctx.restore();
  const o = io(seg(t, 6.8, 8)) * (1 - seg(t, 9.4, 9.9));
  if (o > 0) { ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, 78 * o, 0, TAU); ctx.clip(); tile(ctx, HERO.tile, CX, CY, 170, 170, 1, 0); ctx.restore(); }
  label(ctx, 'One year. Twelve pages.', seg(t, 0.3, 1) * (1 - seg(t, 1.6, 2.2)), 70);
  label(ctx, 'Spin to a trip.', seg(t, 5.4, 6) * (1 - seg(t, 9.4, 9.9)));
}
// ===== E. The years as a helix: a day a step, a year a turn; the camera climbs through a life =====
function E(ctx, t) {
  ground(ctx, 0.1);
  const climb = io(seg(t, 0.5, 8)), tilt = 1.15 - 0.25 * climb, gap = 22;
  const zc = lerp(-(YEARS / 2) * gap, (YEARS / 2) * gap, climb);
  const P = camera(tilt, t * 0.25, 700, CX, CY + 40);
  const pts = [];
  for (const d of LIFE.days) {
    const th = (d.d / 365) * TAU, z = (d.y - YEARS / 2 + d.d / 365) * gap - zc, r = 120;
    const p = P(r * Math.cos(th), r * Math.sin(th), -z);
    pts.push([p, d]);
  }
  pts.sort((a, b) => a[0][3] - b[0][3]);
  for (const [p, d] of pts) {
    const fog = clamp(1 - Math.abs(p[3]) / 420), c = sweep(d.y / (YEARS - 1));
    ctx.fillStyle = rgba(d.mem ? c : [190, 195, 230], (d.mem ? 0.95 : 0.25) * fog); const s = (d.mem ? 2.2 : 1.1) * p[2]; ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
  }
  // frames stand up on trips that are near the camera; far ones stay closed
  LIFE.trips.forEach((tr) => {
    const th = ((tr.d0 + tr.d1) / 730) * TAU, z = (tr.y - YEARS / 2 + tr.d0 / 365) * gap - zc;
    const p = P(120 * Math.cos(th), 120 * Math.sin(th), -z), near = clamp(1 - Math.abs(z) / 50);
    if (near > 0.05 && p[3] > -60) tile(ctx, tr.tile, p[0], p[1] - 30 * p[2] * near, 30 * p[2] * near, 44 * p[2] * near, near, 4);
  });
  label(ctx, `${Y0 + Math.min(YEARS - 1, Math.floor(climb * YEARS))}`, 1 - seg(t, 9.3, 9.9), 120, 40);
}
// ===== F. A living organism: the rings breathe and ripple like a cell; frames drift inside it =====
function F(ctx, t) {
  ground(ctx, 0.2 + 0.05 * Math.sin(t * 1.3));
  const P = camera(0.35 * Math.sin(t * 0.4), 0, 900), pulse = 1 + 0.03 * Math.sin(t * 1.6);
  RINGS.rings.forEach((ring, i) => {
    const ph = i * 0.7, amp = 2 + i * 0.45;
    const wob = (th) => amp * (Math.sin(3 * th + t * 1.4 + ph) + 0.6 * Math.sin(5 * th - t * 1.1 + ph * 2) + 0.4 * Math.sin(8 * th + t * 2.1)) + ring.r * SC * (pulse - 1) * (1 + i / 14);
    ring3(ctx, P, ring, { z: Math.sin(t * 0.8 + i * 0.4) * 10, rot: spinOf(ring, t, 2), wobble: wob, a: 0.9 });
  });
  // frames drift between the rings like organelles: each opens, lives a while, closes
  for (let k = 0; k < 9; k++) {
    const life = (t * 0.5 + k / 9) % 1, o = Math.sin(life * Math.PI) ** 2;
    const i = 4 + (k * 5) % 9, th = k * 2.4 + t * 0.15 * (k % 2 ? 1 : -1), r = (RINGS.rings[i].r + 4) * SC;
    const p = P(r * Math.cos(th), r * Math.sin(th), 12);
    tile(ctx, (k * 3) % 20, p[0], p[1], 30 * (0.6 + o * 0.6), 44 * (0.6 + o * 0.6), o, 5);
  }
  label(ctx, 'It breathes with you.', seg(t, 0.8, 1.6) * (1 - seg(t, 9.2, 9.9)));
}
window.LAB = { L, W, H, FPS, directions: { A, B, C, D, E, F } };
