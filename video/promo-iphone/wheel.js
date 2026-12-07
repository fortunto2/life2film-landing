// Builds the Life2Film ring wheel as 14 separate 3D layers, one per ring of the kit's rings.json.
// Each layer is a div (moves in 3D) holding an SVG (spins in its own plane). No numbers retyped here.
window.buildWheel = function (host, px) {
  const R = window.RINGS, s = R.size, [cx, cy] = R.centre, ns = 'http://www.w3.org/2000/svg';
  return R.rings.map((ring, i) => {
    const layer = document.createElement('div');
    layer.className = 'ring-layer';
    layer.style.cssText = `position:absolute;left:50%;top:50%;width:${px}px;height:${px}px;margin:${-px / 2}px 0 0 ${-px / 2}px;`;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${s} ${s}`);
    svg.setAttribute('width', px); svg.setAttribute('height', px);
    const p = R.paints[ring.paint], g = document.createElementNS(ns, 'linearGradient');
    g.id = `ring-paint-${i}`; g.setAttribute('gradientUnits', 'userSpaceOnUse');
    g.setAttribute('x1', cx + p.from[0] * ring.r); g.setAttribute('y1', cy + p.from[1] * ring.r);
    g.setAttribute('x2', cx + p.to[0] * ring.r); g.setAttribute('y2', cy + p.to[1] * ring.r);
    for (const [o, c] of p.stops) { const st = document.createElementNS(ns, 'stop'); st.setAttribute('offset', o); st.setAttribute('stop-color', c); g.appendChild(st); }
    const defs = document.createElementNS(ns, 'defs'); defs.appendChild(g); svg.appendChild(defs);
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', ring.r);
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', `url(#ring-paint-${i})`);
    c.setAttribute('stroke-width', R.stroke); c.setAttribute('stroke-linecap', 'round');
    if (ring.dash) { c.setAttribute('stroke-dasharray', ring.dash.join(' ')); c.setAttribute('stroke-dashoffset', ring.dashOffset); }
    svg.appendChild(c); layer.appendChild(svg); host.appendChild(layer);
    return { layer, svg, ring };
  });
};
// Degrees a ring turns in `sec` seconds of film. `speed` is an integer multiple of the spec's loop,
// so every ring still makes whole turns per (loopSeconds / speed) and the loop keeps no seam.
window.ringDegrees = (ring, sec, speed) => (ring.turns * 360 * ring.direction * sec * speed) / window.RINGS.loopSeconds;
