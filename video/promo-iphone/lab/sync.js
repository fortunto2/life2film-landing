// Time machine, on the music's clock. Three centred directions; each is draw(ctx, k) where k is the
// music clock read from an OpenSoundtrack grid.json (bars, sections, energy), so a new track re-times
// the picture without touching it. Native 1080x1920, centre fixed: every move is about the centre.
export const FW = 1080, FH = 1920, CX = 540, CY = 900;
const TAU = Math.PI * 2;
const RINGS = window.RINGS, SC = 470 / RINGS.size * 2 / 2.07;   // outer ring ≈ 375 px radius
const N = RINGS.rings.length, Y1 = 2026;                         // ring i = year 2013 + i
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PAINTS = Object.fromEntries(Object.entries(RINGS.paints).map(([k, p]) => [k, { ...p, stops: p.stops.map(([o, c]) => [o, hex(c)]) }]));
function paint(ring, x, y) {
  const p = PAINTS[ring.paint], dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1];
  const u = clamp(((x - p.from[0]) * dx + (y - p.from[1]) * dy) / (dx * dx + dy * dy));
  for (let i = 1; i < p.stops.length; i++) if (u <= p.stops[i][0]) {
    const [o0, c0] = p.stops[i - 1], [o1, c1] = p.stops[i], f = (u - o0) / (o1 - o0 || 1);
    return c0.map((v, j) => Math.round(lerp(v, c1[j], f)));
  }
  return p.stops.at(-1)[1];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// ---------- the music clock ----------
export function clock(grid) {
  const bars = grid.bars.map((b) => b.t), L = grid.length_s, secs = grid.sections;
  const peak = secs.reduce((m, s) => (s.energy > m.energy ? s : m), secs[0]);
  return (t) => {
    t = clamp(t, 0, L - 1e-3);
    let i = 0; while (i + 1 < bars.length && bars[i + 1] <= t) i++;
    const b0 = bars[i], b1 = bars[i + 1] ?? L, barP = (t - b0) / (b1 - b0);
    const s = secs.find((x) => t >= x.t0 && t < x.t1) ?? secs.at(-1);
    return { t, L, bar: i + barP, barI: i, barP, beatP: (barP * 4) % 1, beatI: Math.floor(barP * 4),
      sec: s, secP: (t - s.t0) / (s.t1 - s.t0), energy: s.energy, peakT: peak.t0, peakBar: peak.bar, bars: bars.length };
  };
}

// ---------- life: clips by year ----------
export function life(clips) {
  const byYear = {};
  for (const c of clips) (byYear[+c.date.slice(0, 4)] ??= []).push(c);
  const years = Object.keys(byYear).map(Number).sort();
  const near = (y) => years.reduce((m, x) => (Math.abs(x - y) < Math.abs(m - y) ? x : m), years[0]);
  return { clip: (y, i = 0) => { const a = byYear[near(y)]; return a[i % a.length]; }, has: (y) => !!byYear[y], years };
}
function frame(ctx, c, t, x, y, w, h, a = 1) {           // one frame of a clip, cover-fit
  if (!c || a <= 0) return;
  const tw = c.size, th = c.size;                        // build.mjs: square 640 tiles, always 6x4
  const f = Math.floor(t * 12) % c.n, sx = (f % c.cols) * tw, sy = Math.floor(f / c.cols) * th;
  const k = Math.max(w / tw, h / th), cw = w / k, ch = h / k;
  ctx.globalAlpha = a; ctx.drawImage(c.sheet, sx + (tw - cw) / 2, sy + (th - ch) / 2, cw, ch, x - w / 2, y - h / 2, w, h); ctx.globalAlpha = 1;
}

// ---------- shared marks ----------
function ground(ctx, glow) {
  ctx.fillStyle = '#000023'; ctx.fillRect(0, 0, FW, FH);
  const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, 900);
  g.addColorStop(0, `rgba(0,122,255,${glow})`); g.addColorStop(1, 'rgba(0,122,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, FW, FH);
}
// one ring of the spec, centred, radius scaled by s, rotated by rot; dashes from rings.json
function ring(ctx, i, s, rot, a = 1, width = 1, grow = 1) {
  const R = RINGS.rings[i], r = R.r * s, steps = 220;
  if (a <= 0 || r < 0.5 || r > 4000) return;
  const per = R.dash ? R.dash[0] + R.dash[1] : 0;
  ctx.lineWidth = Math.max(0.6, RINGS.stroke * s * width); ctx.lineCap = 'round';
  for (let k = 0; k < steps * grow; k++) {
    const th0 = (k / steps) * TAU, th1 = ((k + 1) / steps) * TAU, sArc = R.r * th0;
    if (R.dash && (sArc + R.dashOffset) % per > R.dash[0]) continue;
    const cx = Math.cos(th0 + rot), cy = Math.sin(th0 + rot);
    ctx.strokeStyle = rgba(paint(R, cx, cy), a);
    ctx.beginPath(); ctx.arc(CX, CY, r, th0 + rot, th1 + rot); ctx.stroke();
  }
}
const spin = (i, t, speed = 1) => (RINGS.rings[i].turns * TAU * RINGS.rings[i].direction * t * speed) / RINGS.loopSeconds * 6;
function text(ctx, s, y, size, a, weight = 500, color = '#f2f2f4') {
  if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = color; ctx.font = `${weight} ${size}px 'Space Grotesk'`;
  ctx.textAlign = 'center'; ctx.fillText(s, CX, y); ctx.globalAlpha = 1;
}
function wordmark(ctx, a) { text(ctx, 'LIFE2FILM', CY + 560, 64, a, 600); text(ctx, 'Every life is a film', CY + 630, 34, a * 0.8, 400, '#9aa3c7'); }
function iris(ctx, r, draw) { ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.clip(); draw(); ctx.restore(); }
// the calendar of one year as the app draws it: 12 month arcs and 365 day ticks; filmed days lit
function calendar(ctx, R, year, L, a) {
  if (a <= 0 || R < 2) return;
  ctx.lineCap = 'butt';
  for (let m = 0; m < 12; m++) {
    const a0 = -Math.PI / 2 + (m / 12) * TAU + 0.02, a1 = a0 + TAU / 12 - 0.04;
    ctx.strokeStyle = rgba(paint(RINGS.rings[11], Math.cos(a0), Math.sin(a0)), a * 0.9);
    ctx.lineWidth = R * 0.06; ctx.beginPath(); ctx.arc(CX, CY, R * 0.93, a0, a1); ctx.stroke();
  }
  for (let d = 0; d < 365; d += 1) {
    const th = -Math.PI / 2 + (d / 365) * TAU, lit = L.has(year) && (d * 7 + year) % 23 < 3;
    const r0 = R * 0.78, r1 = R * (lit ? 0.62 : 0.72);
    ctx.strokeStyle = lit ? `rgba(255,166,29,${a})` : `rgba(242,242,244,${a * 0.25})`; ctx.lineWidth = Math.max(0.5, R * 0.006);
    ctx.beginPath(); ctx.moveTo(CX + Math.cos(th) * r0, CY + Math.sin(th) * r0); ctx.lineTo(CX + Math.cos(th) * r1, CY + Math.sin(th) * r1); ctx.stroke();
  }
  if (R > 120) text(ctx, String(year), CY + R * 0.06, R * 0.16, a * clamp((R - 120) / 200));
}

// ===== H. Powers of ten: rings → the year's calendar → a frame of that year → the rings a year earlier =====
const RATIO = 7;                                        // each level fits in the centre of the last
function zoomH(k) {
  const pre = Math.max(1, k.peakBar), Zp = 3 * 3 + 2 - 0.4;   // land close on a frame, 3 turns (years) back by the drop
  if (k.bar < pre) { const b = Math.floor(k.bar), f = (b + io(k.barP)) / pre; return Zp * Math.pow(f, 1.25); }
  const after = k.bars - pre, u = (k.bar - pre) / Math.max(1, after - 1);
  return Zp * (1 - io(seg(u, 0.25, 1)));                // hold the memory, then fly back to now
}
export function H(ctx, k, L) {
  ground(ctx, 0.12 + 0.12 * k.energy);
  const z = zoomH(k), base = 1.0, years = 14 - 3;       // 3 turns from 2026 land on 2015
  const yearOf = (n) => Math.round(Y1 - (Math.floor(n / 3) * years) / 3);
  for (let n = Math.floor(z) - 1; n <= Math.floor(z) + 3; n++) {
    if (n < 0) continue;
    const s = base * Math.pow(RATIO, z - n), kind = n % 3, y = yearOf(n);
    const px = [375, 330, 300][kind] * s;               // the level's outer radius on screen
    const born = kind === 0 ? seg(px, 140, 320) : seg(px, 18, 70);   // rings wait until the frame around them is passing
    const out = clamp(1 - (s - 2.2) / 2) * (n === 0 ? 1 : born);   // born in the centre, gone past the edge
    if (kind === 0) {
      const grow = n === 0 ? io(seg(k.t, 0, 2.5)) : 1;
      for (let i = 0; i < N; i++) ring(ctx, i, s * SC * 2, spin(i, k.t), out * (n === 0 ? clamp(grow * N - i) : 1), 1);
    } else if (kind === 1) calendar(ctx, 330 * s, y, L, out);
    else {
      const r = 300 * s, a = clamp(out * 1.2);
      iris(ctx, r, () => frame(ctx, L.clip(y, n), k.t, CX, CY, r * 2, r * 2, a));
      ctx.strokeStyle = `rgba(242,242,244,${0.5 * a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.stroke();
      if (r > 200 && r < 900) text(ctx, String(y), CY - r - 40, 56, a * clamp((900 - r) / 300));
    }
  }
  text(ctx, 'What if memories were a time machine?', 300, 46, clamp(1 - Math.abs(k.t - 3) / 2.2), 500);
  wordmark(ctx, seg(k.t, k.L - 3, k.L - 1.5));
}

// ===== I. The dial: the logo stays; a beat lights a year, its ring opens into a strip of frames =====
export function I(ctx, k, L) {
  ground(ctx, 0.1 + 0.15 * k.energy);
  const pre = k.t < k.peakT, rew = pre ? seg(k.t, k.peakT * 0.45, k.peakT) : 0;
  const beats = Math.floor(k.bar * 4), cur = pre ? (N - 1 - (beats % N)) : -1;
  const drop = pre ? 0 : io(seg(k.t, k.peakT, k.peakT + 1.6)), back = seg(k.t, k.L - 4, k.L - 1.6);
  const s = SC * 2 * (1 + 0.04 * Math.exp(-k.beatP * 6) * k.energy) * lerp(1, 1.12, drop) * lerp(1, 0.95, back);
  for (let i = 0; i < N; i++) {
    const rot = spin(i, k.t) - rew * rew * 18 * RINGS.rings[i].direction;  // the time machine winds back
    const lit = i === cur ? 1 : 0, open = Math.max(lit * (1 - k.beatP * 0.6), drop * (1 - back));
    ring(ctx, i, s, rot, pre ? 0.35 + 0.65 * lit : 1 - open * 0.7, 1 + lit);
    if (open > 0.02 && RINGS.rings[i].r > 34) {        // the ring becomes a strip: frames on its circle
      const r = RINGS.rings[i].r * s, n = Math.max(6, Math.round(r / 40)), fw = Math.min(64, (TAU * r) / n - 6) * open;
      const year = 2013 + i;
      for (let j = 0; j < n; j++) {
        const th = rot + (j / n) * TAU, x = CX + Math.cos(th) * r, y = CY + Math.sin(th) * r;
        ctx.save(); ctx.translate(x, y); ctx.rotate(th + Math.PI / 2);
        ctx.translate(-x, -y); frame(ctx, L.clip(year, j), k.t + j * 0.3, x, y, fw, fw * 0.75, open); ctx.restore();
      }
    }
  }
  const year = pre ? 2013 + cur : lerp(2015, Y1, back);
  const r0 = RINGS.rings[0].r * s * 0.86;
  iris(ctx, r0, () => frame(ctx, L.clip(Math.round(year), beats), k.t, CX, CY, r0 * 2, r0 * 2, 1));
  text(ctx, String(Math.round(year)), CY - 470, 96, pre ? 0.9 : 1 - back, 500);
  text(ctx, 'What if memories were a time machine?', 300, 46, clamp(1 - Math.abs(k.t - 2.5) / 2), 500);
  wordmark(ctx, back);
}

// ===== J. Vertigo: one strip from the centre, a spiral of years; on the drop it folds into the rings =====
export function J(ctx, k, L) {
  ground(ctx, 0.1 + 0.15 * k.energy);
  const pre = k.t < k.peakT, fold = pre ? 0 : io(seg(k.t, k.peakT, k.peakT + 3.5));
  const pulse = 1 + 0.06 * Math.exp(-k.barP * 5) * k.energy;
  const dive = pre ? Math.pow(seg(k.t, 0, k.peakT), 2) : 1 - fold;
  const beat = fold * 0.035 * Math.exp(-k.beatP * 7);  // after the drop the rings breathe on the beat
  const push = 1 + fold * 0.18 * seg(k.t, k.peakT + 3.5, k.L - 3);
  const zoom = (pulse + beat) * lerp(1, 2.6, dive * (1 - fold)) * push, rot = -k.t * (0.25 + 0.9 * dive);
  const turns = N, a0 = 20 * SC * 2, gap = (RINGS.rings[N - 1].r - RINGS.rings[0].r) * SC * 2 / turns;
  const total = TAU * turns, steps = 1400, fw = gap * 0.78;
  ctx.lineCap = 'butt';
  let last = -1;
  for (let q = 0; q < steps; q++) {
    const u = q / steps, th = u * total, i = Math.min(N - 1, Math.floor(th / TAU));
    const rSpiral = a0 + (gap * th) / TAU, rRing = RINGS.rings[i].r * SC * 2, r = lerp(rSpiral, rRing, fold) * zoom;
    const ang = th + rot + (fold ? spin(i, k.t) * fold : 0);
    if (r > 1400) break;
    const x = CX + Math.cos(ang) * r, y = CY + Math.sin(ang) * r;
    ctx.strokeStyle = rgba(paint(RINGS.rings[i], Math.cos(ang), Math.sin(ang)), lerp(0.55, 1, fold));
    ctx.lineWidth = lerp(fw * zoom, RINGS.stroke * SC * 2 * zoom, fold);
    ctx.globalAlpha = lerp(0.35, 1, fold);
    ctx.beginPath(); ctx.arc(CX, CY, r, ang - total / steps, ang); ctx.stroke(); ctx.globalAlpha = 1;
    const slot = Math.floor((th * rSpiral) / (fw * 1.45));     // a frame every frame-width along the strip
    if (slot !== last && fold < 0.95 && r > 30) {
      last = slot; const w = fw * zoom * 0.9 * (1 - fold);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2); ctx.translate(-x, -y);
      frame(ctx, L.clip(2013 + i, slot), k.t + slot * 0.21, x, y, w * 1.33, w, 0.95 * (1 - fold)); ctx.restore();
    }
  }
  const yr = Math.round(lerp(Y1, 2015, pre ? dive : 1 - fold));
  text(ctx, String(yr), CY + 8 + 30, 84 * (1 - fold), (1 - fold) * 0.95, 600);
  text(ctx, 'What if memories were a time machine?', 300, 46, clamp(1 - Math.abs(k.t - 2.5) / 2), 500);
  wordmark(ctx, seg(k.t, k.L - 3, k.L - 1.5));
}
export const VARIANTS = { H, I, J };
