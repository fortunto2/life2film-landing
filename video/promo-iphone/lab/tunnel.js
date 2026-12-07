// G. Time tunnel. The year rings (A) join into ONE film strip wound as a spiral; the cone stretches
// into a tunnel and the camera falls through it, back through the years. Frames lie on the strip,
// bent with it. Pure function of t (render(t)), so it drops into a HyperFrames film as is.
import * as THREE from '../assets/three.module.min.js';

const L = 12, TAU = Math.PI * 2, R = window.RINGS, SC = 330 / R.size, N_RING = R.rings.length, Y0 = 2013;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, k) => a + (b - a) * k;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));   // vertex colours are linear
const STOPS = R.paints.p1.stops.map(([o, c]) => [o, hex(c)]);
function sweep(u) { u = clamp(u); for (let i = 1; i < STOPS.length; i++) if (u <= STOPS[i][0]) { const [o0, c0] = STOPS[i - 1], [o1, c1] = STOPS[i], k = (u - o0) / (o1 - o0 || 1); return c0.map((v, j) => lerp(v, c1[j], k)); } return STOPS.at(-1)[1]; }
function paintAt(ring, x, y) { const p = R.paints[ring.paint], dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1]; return lin(sweep(((x / ring.r - p.from[0]) * dx + (y / ring.r - p.from[1]) * dy) / (dx * dx + dy * dy))); }
const spinOf = (ring, t) => (ring.turns * TAU * ring.direction * t * 3) / R.loopSeconds;

// ---- the timeline as numbers ----
const cone = (t) => io(seg(t, 2.8, 5));                  // rings part into a cone (as A)
const merge = (t) => io(seg(t, 4.6, 6.4));               // rings → one strip
const fall = (t) => io(seg(t, 6, 11.4));                 // the camera falls in
const stretch = (t) => Math.exp(lerp(0, Math.log(14), io(seg(t, 5.6, 11.4))));   // the cone becomes a tunnel
const tube = (t) => io(seg(t, 5.8, 8.5));                // radii even out: funnel → tunnel
const wall = (t) => io(seg(t, 5.6, 8));                  // the strip turns from lying flat to being the wall
const width = (t) => lerp(3, clamp(0.8 * 14 * stretch(t), 10, 150), io(seg(t, 4.8, 8.5)));  // a line → film, as wide as the gap between turns allows
const radiusAt = (k, t) => { const i = Math.floor(clamp(k, 0, N_RING - 1.001)), f = k - i; const r = lerp(R.rings[i].r, R.rings[Math.min(i + 1, N_RING - 1)].r, f) * SC; return lerp(r, 118 + 22 * (k / (N_RING - 1)), tube(t)); };
const zAt = (k, t) => (k - (N_RING - 1)) * 14 * lerp(0.15, 1, cone(t)) * stretch(t) + cone(t) * 60;   // newest ring on top

export function createTunnel(canvas, clips) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const scene = new THREE.Scene(), ground = new THREE.Color('#000023');
  scene.background = ground; scene.fog = new THREE.Fog(ground, 300, 1600);
  const camera = new THREE.PerspectiveCamera(40, 9 / 16, 1, 8000);

  // 1. the rings of the spec: dashed ribbons, the spec's paint as vertex colours
  const ringMeshes = R.rings.map((ring) => {
    const pos = [], col = [], idx = [], N = 220, per = ring.dash ? ring.dash[0] + ring.dash[1] : 0, w = R.stroke / 2;
    for (let j = 0; j < N; j++) {
      const a0 = (j / N) * TAU, a1 = ((j + 1) / N) * TAU, s = ring.r * a0;
      if (ring.dash && (s + ring.dashOffset) % per > ring.dash[0]) continue;
      const v = pos.length / 3;
      for (const a of [a0, a1]) for (const d of [-w, w]) { const r = (ring.r + d) * SC; pos.push(r * Math.cos(a), r * Math.sin(a), 0); col.push(...paintAt(ring, ring.r * Math.cos(a), ring.r * Math.sin(a))); }
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    scene.add(m); return m;
  });

  // 2. the film strip: an atlas of the life clips (one slot per clip, playing), sprocket holes cut out,
  // edge print with the clip's date, wound as one spiral. Redrawn at 12 fps from the frame sequences.
  const FR = clips.length, SLOT = 512, atlas = document.createElement('canvas'); atlas.width = SLOT * FR; atlas.height = SLOT;
  const a = atlas.getContext('2d');
  let atlasFrame = -1;
  function drawAtlas(fi) {
    if (fi === atlasFrame) return false; atlasFrame = fi;
    a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, atlas.width, SLOT);
    a.fillStyle = '#05060a'; a.fillRect(0, 0, atlas.width, SLOT);
    clips.forEach((clip, f) => {
      const x0 = f * SLOT, i = fi % clip.n, ww = 472, wh = 384, wx = x0 + 20, wy = 64, S = clip.size;
      const sx = (i % clip.cols) * S, sy = Math.floor(i / clip.cols) * S, k = Math.max(ww / S, wh / S), sw = ww / k, sh = wh / k;
      a.save(); a.beginPath(); a.roundRect(wx, wy, ww, wh, 14); a.clip(); a.drawImage(clip.sheet, sx + (S - sw) / 2, sy + (S - sh) / 2, sw, sh, wx, wy, ww, wh); a.restore();
      a.fillStyle = 'rgba(255,183,0,0.75)'; a.font = "500 17px 'Space Grotesk', sans-serif"; a.fillText(`LIFE2FILM  ${clip.date.replace(/-/g, ' · ')}`, x0 + 24, SLOT - 20);
    });
    a.globalCompositeOperation = 'destination-out';
    for (let f = 0; f < FR; f++) for (let h = 0; h < 8; h++) for (const y of [16, SLOT - 46]) { a.beginPath(); a.roundRect(f * SLOT + 14 + h * 62, y, 30, 30, 7); a.fill(); }
    a.globalCompositeOperation = 'source-over';
    return true;
  }
  drawAtlas(0);
  const tex = new THREE.CanvasTexture(atlas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const NS = N_RING * 150, TURNS = N_RING;
  const mkStrip = (mat) => { const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NS + 1) * 2 * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((NS + 1) * 2 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((NS + 1) * 2 * 3), 3)); for (let j = 0; j < NS; j++) { const v = j * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m; };
  const film = mkStrip(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  const rails = [0, 1].map(() => mkStrip(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })));

  // 3. dust: the space we fall through
  const DN = 2600, dp = new Float32Array(DN * 3), dc = new Float32Array(DN * 3);
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < DN; i++) { const ang = rnd() * TAU, r = 30 + Math.pow(rnd(), 0.6) * 520; dp.set([r * Math.cos(ang), r * Math.sin(ang), 400 - rnd() * 7000], i * 3); dc.set(lin(sweep(rnd())).map((v) => v * 0.8), i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 2.2, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(dust);

  // 4. the light at the far end: 2013, where it started
  const lc = document.createElement('canvas'); lc.width = lc.height = 256; const lx = lc.getContext('2d'), lg = lx.createRadialGradient(128, 128, 0, 128, 128, 128);
  lg.addColorStop(0, 'rgba(255,255,255,1)'); lg.addColorStop(0.15, 'rgba(0,240,224,0.8)'); lg.addColorStop(0.45, 'rgba(0,122,255,0.25)'); lg.addColorStop(1, 'rgba(0,122,255,0)');
  lx.fillStyle = lg; lx.fillRect(0, 0, 256, 256);
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  scene.add(light);
  const C = new THREE.Vector3(), W = new THREE.Vector3();
  function render(t) {
    if (drawAtlas(Math.floor(t * 12))) tex.needsUpdate = true;
    // rings: grow from the centre, a year at a time, spin by the spec, part into a cone, then hand over to the strip
    ringMeshes.forEach((m, i) => {
      const n = m.geometry.index.count, grow = out(seg(t, 0.15 + i * 0.16, 0.75 + i * 0.16));
      m.geometry.setDrawRange(0, Math.floor((n * grow) / 6) * 6);
      m.rotation.z = spinOf(R.rings[i], t); m.position.z = zAt(i, t); m.scale.setScalar(radiusAt(i, t) / (R.rings[i].r * SC));
      m.material.opacity = 1 - merge(t);
    });
    // the strip: k runs over the years (0 = 2013 … 13 = 2026), one turn a year
    const wk = wall(t), wd = width(t), spin = t * 0.25 * fall(t);
    const fp = film.geometry.attributes.position.array, fu = film.geometry.attributes.uv.array, fc = film.geometry.attributes.color.array;
    let arc = 0, px = 0, py = 0, pz = 0;
    for (let j = 0; j <= NS; j++) {
      const k = (j / NS) * (N_RING - 1), th = (j / NS) * TURNS * TAU + spin, r = radiusAt(k, t);
      C.set(r * Math.cos(th), r * Math.sin(th), zAt(k, t));
      W.set(Math.cos(th) * (1 - wk), Math.sin(th) * (1 - wk), wk).normalize();
      if (j) arc += Math.hypot(C.x - px, C.y - py, C.z - pz); px = C.x; py = C.y; pz = C.z;
      const u = -arc / Math.max(wd, 1) / FR,   // negative: seen from inside the tunnel, the film reads the right way round
         bright = lerp(0.55, 1, k / (N_RING - 1)), ring = R.rings[Math.round(k)], col = paintAt(ring, C.x / SC, C.y / SC);
      for (let s = 0; s < 2; s++) {
        const o = (s ? 0.5 : -0.5) * wd, b = (j * 2 + s);
        fp.set([C.x + W.x * o, C.y + W.y * o, C.z + W.z * o], b * 3); fu.set([u, s], b * 2); fc.set([bright, bright, bright], b * 3);
        rails.forEach((rm, side) => {
          const ro = (side ? 0.5 : -0.5) * wd + (s ? 1 : -1) * 1.0 + (side ? 1.0 : -1.0);
          rm.geometry.attributes.position.array.set([C.x + W.x * ro, C.y + W.y * ro, C.z + W.z * ro], b * 3);
          rm.geometry.attributes.color.array.set(col, b * 3);
        });
      }
    }
    for (const m of [film, ...rails]) { for (const k of ['position', 'uv', 'color']) if (m.geometry.attributes[k]) m.geometry.attributes[k].needsUpdate = true; }
    film.material.opacity = merge(t); film.visible = merge(t) > 0.01; rails.forEach((m) => { m.material.opacity = merge(t); m.visible = film.visible; });
    dust.material.opacity = 0.9 * seg(t, 5.5, 7) * (1 - seg(t, 11.5, 12));
    // camera: face-on, tilts to see the cone, then turns down the axis and falls in, back through the years
    // the camera rides the tunnel itself: it sits at year kc and looks two years ahead
    const kc = lerp(N_RING + 0.5, 0.6, fall(t)), tilt = 0.95 * cone(t) * (1 - io(seg(t, 6.2, 8.4))), D = lerp(880, 260, io(seg(t, 5.4, 8))), zc = lerp(0, zAt(kc, t) - zAt(N_RING - 1, t), io(seg(t, 6, 7.5)));
    camera.position.set(0, -Math.sin(tilt) * D, Math.cos(tilt) * D + zc + cone(t) * 30);
    camera.up.set(0, 1, 0); camera.lookAt(0, 0, lerp(0, zAt(kc - 2, t) - zAt(N_RING - 1, t), io(seg(t, 6, 7.5))) + (1 - seg(t, 6, 7.5)) * 0);
    camera.rotation.z += t * 0.08 * fall(t);
    scene.fog.near = lerp(900, 380, seg(t, 6, 9)); scene.fog.far = lerp(2400, 3200, seg(t, 6, 9));   // far turns stay visible: the tunnel recedes to the light
    light.position.set(0, 0, zAt(-0.6, t)); const lo = seg(t, 7, 9); light.material.opacity = lo; light.scale.setScalar(lerp(90, 700, io(seg(t, 10.6, 11.9))) * (0.3 + 0.7 * lo));
    renderer.toneMappingExposure = 1;
    renderer.render(scene, camera);
    // the year we are passing (for the type layer)
    let k = N_RING - 1; for (let i = 0; i < N_RING; i++) if (zAt(i, t) > camera.position.z - 60) { k = i; break; }
    return { year: Y0 + (fall(t) > 0.02 ? k : N_RING - 1), fall: fall(t) };
  }
  return { render, L };
}
