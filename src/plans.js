// Grundrisspläne UG, EG, OG (1:100) und Situationsplan (1:200) als SVG, aus denselben Daten wie das 3D-Modell.
import {
  R, P, dirP, NORTH_L, PARCEL_POLY, PLAN, roads, neighbours, neighboursL, HOUSE, INNER, CORE, STAIR, Y_UG, Y_OG, levels, site, ZONE,
} from './data.js?v=5';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const txt = (parent, x, y, s, attrs = {}) => { const t = el('text', { x, y, ...attrs }, parent); t.textContent = s; return t; };
const f2 = (n) => n.toFixed(2);
const areaOf = (rects) => rects.reduce((s, q) => s + (q.x1 - q.x0) * (q.z1 - q.z0), 0);
const inRect = (x, z, q) => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1;
const inAny = (x, z, list) => list.some((q) => inRect(x, z, q));
const centerOf = (rects) => {
  let a = 0, cx = 0, cz = 0;
  for (const q of rects) { const s = (q.x1 - q.x0) * (q.z1 - q.z0); a += s; cx += s * (q.x0 + q.x1) / 2; cz += s * (q.z0 + q.z1) / 2; }
  return { x: cx / a, z: cz / a };
};

// Lokale Meter (x entlang Strasse nach Süden, z nach Westen) -> Plan: Norden oben, Strasse rechts, Garten links
function mapper(S, Xr, Zr) {
  const p = (x, z) => [(Zr - z) * S, (x - Xr) * S];
  const rect = (q) => ({ x: (Zr - q.z1) * S, y: (q.x0 - Xr) * S, width: (q.z1 - q.z0) * S, height: (q.x1 - q.x0) * S });
  return { p, rect, S };
}
const pts = (m, list) => list.map((q) => m.p(q.x, q.z).map((v) => v.toFixed(2)).join(',')).join(' ');

// ---------- Möblierung (lokale Rechtecke) ----------
const F = (x0, x1, z0, z1, t = 'rect') => ({ ...R(x0, x1, z0, z1), t });
const furniture = {
  ug: [F(4.35, 4.85, 5.5, 8.2, 'shelf'), F(4.9, 6.6, 5.35, 5.85, 'shelf'), F(12.65, 13.25, 5.45, 6.05, 'wm'), F(12.7, 13.25, 7.7, 8.3, 'sink'),
    F(4.4, 5.1, 10.5, 12.6), F(5.29, 5.71, 11.39, 11.81, 'chair'), F(7.5, 8.0, 10.1, 12.4, 'shelf'),
    F(8.25, 10.2, 12.85, 13.6, 'sofaS'), F(12.25, 13.15, 12.5, 13.5, 'wp'), F(11.17, 11.83, 12.87, 13.53, 'tank'),
    F(11.05, 11.2, 10.4, 11.4), F(11.6, 12.6, 9.9, 10.2)],
  eg: [F(9.45, 10.05, 5.5, 7.3, 'wardrobe'), F(9.45, 9.9, 7.35, 8.25), F(12.7, 13.25, 5.96, 6.34, 'wcW'), F(12.3, 12.75, 5.35, 5.7, 'sink'),
    F(12.85, 13.25, 7.15, 8.3, 'shelf'), F(4.35, 4.8, 5.5, 6.9, 'shelf'), F(6.3, 6.75, 5.5, 6.9, 'shelf'),
    F(4.35, 4.95, 7.1, 8.5, 'tall'), F(6.15, 6.75, 7.1, 8.35, 'tall'), F(4.35, 4.95, 8.5, 11.5, 'kitchenN'), F(6.05, 7.15, 9.5, 11.7, 'island'),
    F(7.95, 10.35, 10.9, 11.9, 'table8'), F(10.9, 13.2, 9.9, 10.85, 'sofaS0'), F(11.5, 12.6, 11.3, 12.0), F(11.0, 11.8, 12.5, 13.3, 'chairS'), F(12.3, 13.1, 12.5, 13.3, 'chairS')],
  og: [F(4.35, 5.35, 5.35, 7.05, 'shower'), F(6.25, 6.75, 6.3, 7.7, 'sink2'), F(5.76, 6.14, 5.35, 5.9, 'wcN'),
    F(6.15, 6.75, 8.5, 9.7, 'wardrobe'), F(6.5, 8.6, 10.85, 12.65, 'bedE'), F(8.15, 8.6, 10.35, 10.77), F(8.15, 8.6, 12.75, 13.17), F(4.4, 4.85, 10.6, 12.4),
    F(12.25, 13.25, 6.25, 8.25, 'bedN'), F(10.2, 11.6, 5.35, 5.95), F(9.45, 10.05, 5.9, 8.2, 'wardrobe'),
    F(8.75, 9.5, 11.95, 13.65, 'tub'), F(8.75, 9.2, 10.4, 11.1, 'sink'), F(9.85, 10.4, 11.41, 11.79, 'wcW'),
    F(12.25, 13.25, 10.95, 12.95, 'bedN'), F(10.7, 12.1, 13.05, 13.65), F(10.55, 11.15, 10.0, 11.8, 'wardrobe')],
};

function drawFurniture(g, m, list) {
  const st = { fill: '#fff', stroke: '#8f857c', 'stroke-width': 0.18 };
  const ln = (a, b) => { const [x1, y1] = m.p(a.x, a.z), [x2, y2] = m.p(b.x, b.z); el('line', { x1, y1, x2, y2, stroke: '#8f857c', 'stroke-width': 0.15 }, g); };
  for (const q of list) {
    const r = m.rect(q);
    if (q.t === 'tank') { el('circle', { cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.width / 2, ...st }, g); continue; }
    if (q.t === 'wcW' || q.t === 'wcN') { el('ellipse', { cx: r.x + r.width / 2, cy: r.y + r.height / 2, rx: r.width / 2, ry: r.height / 2, ...st }, g); continue; }
    el('rect', { ...r, ...st, rx: q.t === 'tub' ? 1.2 : 0.3 }, g);
    if (q.t === 'shower') { ln({ x: q.x0, z: q.z0 }, { x: q.x1, z: q.z1 }); ln({ x: q.x0, z: q.z1 }, { x: q.x1, z: q.z0 }); }
    if (q.t === 'tub') el('rect', { x: r.x + 0.8, y: r.y + 0.8, width: r.width - 1.6, height: r.height - 1.6, rx: 2, ...st }, g);
    if (q.t === 'sink' || q.t === 'sink2') {
      const n = q.t === 'sink2' ? 2 : 1;
      for (let i = 0; i < n; i++) el('ellipse', { cx: r.x + r.width / 2, cy: r.y + r.height * (i + 0.5) / n, rx: r.width * 0.3, ry: Math.min(r.height / n * 0.3, 2), ...st }, g);
    }
    if (q.t === 'wardrobe' || q.t === 'shelf') ln({ x: q.x0, z: (q.z0 + q.z1) / 2 }, { x: q.x1, z: (q.z0 + q.z1) / 2 });
    if (q.t === 'wardrobe' && q.x1 - q.x0 > q.z1 - q.z0) ln({ x: (q.x0 + q.x1) / 2, z: q.z0 }, { x: (q.x0 + q.x1) / 2, z: q.z1 });
    if (q.t === 'kitchen') {
      const [cx, cy] = m.p((q.x0 + q.x1) / 2, 11.2); el('ellipse', { cx, cy, rx: 2.2, ry: 2.6, ...st }, g);
      el('rect', { ...m.rect(R(q.x0, q.x1, 9.0, 10.2)), fill: '#f1ede7', stroke: '#8f857c', 'stroke-width': 0.18 }, g);
    }
    if (q.t === 'island') {
      for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) {
        const [cx, cy] = m.p((q.x0 + q.x1) / 2 + dx, (q.z0 + q.z1) / 2 + dz); el('circle', { cx, cy, r: 0.9, ...st }, g);
      }
    }
    if (q.t === 'table6') {
      for (const z of [11.85, 12.45, 13.05]) for (const x of [q.x0 - 0.22, q.x1 + 0.22]) el('rect', { ...m.rect(R(x - 0.21, x + 0.21, z - 0.21, z + 0.21)), ...st }, g);
    }
    if (q.t === 'sofaW') el('rect', { ...m.rect(R(q.x0, q.x1, q.z0, q.z0 + 0.2)), ...st }, g);
    if (q.t === 'tall') { ln({ x: q.x0, z: q.z0 }, { x: q.x1, z: q.z1 }); }
    if (q.t === 'kitchenN') { const [cx, cy] = m.p((q.x0 + q.x1) / 2, 10.0); el('ellipse', { cx, cy, rx: 2.6, ry: 2.2, ...st }, g); }
    if (q.t === 'table8') { for (const x of [8.25, 8.85, 9.45, 10.05]) for (const z of [10.66, 12.14]) el('rect', { ...m.rect(R(x - 0.21, x + 0.21, z - 0.21, z + 0.21)), ...st }, g); }
    if (q.t === 'sofaS0') el('rect', { ...m.rect(R(q.x0, q.x1, q.z0, q.z0 + 0.2)), ...st }, g);
    if (q.t === 'chairS') el('rect', { ...m.rect(R(q.x0, q.x1, q.z1 - 0.2, q.z1)), ...st }, g);
    if (q.t === 'sofaL1') el('rect', { ...m.rect(R(q.x0, q.x1, q.z0, q.z0 + 0.2)), ...st }, g);
    if (q.t === 'sofaL2') el('rect', { ...m.rect(R(q.x0, q.x0 + 0.2, q.z0, q.z1)), ...st }, g);
    if (q.t === 'chairE') el('rect', { ...m.rect(R(q.x1 - 0.2, q.x1, q.z0, q.z1)), ...st }, g);
    if (q.t === 'sofaS') el('rect', { ...m.rect(R(q.x0, q.x1, q.z1 - 0.2, q.z1)), ...st }, g);
    if (q.t === 'bedE' || q.t === 'bedN') {
      // Kissen am Kopfende, Decke
      if (q.t === 'bedE') { for (const z0 of [q.z0 + 0.1, (q.z0 + q.z1) / 2 + 0.05]) el('rect', { ...m.rect(R(q.x1 - 0.5, q.x1 - 0.1, z0, z0 + 0.75)), ...st, rx: 0.6 }, g); ln({ x: q.x1 - 0.65, z: q.z0 }, { x: q.x1 - 0.65, z: q.z1 }); }
      else { el('rect', { ...m.rect(R(q.x0 + 0.1, q.x1 - 0.1, q.z0 + 0.1, q.z0 + 0.5)), ...st, rx: 0.6 }, g); ln({ x: q.x0, z: q.z0 + 0.65 }, { x: q.x1, z: q.z0 + 0.65 }); }
    }
    if (q.t === 'wp') txt(g, r.x + r.width / 2, r.y + r.height / 2 + 0.8, 'WP', { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#8f857c' });
    if (q.t === 'wm') txt(g, r.x + r.width / 2, r.y + r.height / 2 + 0.8, 'WM', { 'font-size': 2, 'text-anchor': 'middle', fill: '#8f857c' });
  }
}

// ---------- Wände aus dem 5-cm-Raster (gleiche Logik wie das 3D-Modell) ----------
const CELL = 0.05;
function winRect(face, a0, a1) {
  if (face === 's') return R(a0, a1, INNER.z1, HOUSE.z1);
  if (face === 'n') return R(a0, a1, HOUSE.z0, INNER.z0);
  if (face === 'w') return R(HOUSE.x0, INNER.x0, a0, a1);
  return R(INNER.x1, HOUSE.x1, a0, a1);
}
function wallRuns(L) {
  const allRooms = L.rooms.flatMap((q) => q.rects);
  const wins = L.windows.map(([f, a0, a1]) => winRect(f, a0, a1));
  const door = L.door ? winRect(L.door[0], L.door[1], L.door[2]) : null;
  const typeAt = (x, z) => {
    if (!inRect(x, z, HOUSE)) return 0;
    if (inAny(x, z, allRooms) || inAny(x, z, L.openings)) return 0;
    if (inAny(x, z, wins) || (door && inRect(x, z, door))) return 3;
    return inRect(x, z, INNER) ? 2 : 1;
  };
  const nx = Math.round((HOUSE.x1 - HOUSE.x0) / CELL), nz = Math.round((HOUSE.z1 - HOUSE.z0) / CELL);
  const runs = [];
  for (let i = 0; i < nx; i++) {
    let j = 0;
    while (j < nz) {
      const t = typeAt(HOUSE.x0 + (i + 0.5) * CELL, HOUSE.z0 + (j + 0.5) * CELL);
      if (t !== 1 && t !== 2) { j++; continue; }
      let k = j; while (k < nz && typeAt(HOUSE.x0 + (i + 0.5) * CELL, HOUSE.z0 + (k + 0.5) * CELL) === t) k++;
      runs.push({ q: R(HOUSE.x0 + i * CELL, HOUSE.x0 + (i + 1) * CELL, HOUSE.z0 + j * CELL, HOUSE.z0 + k * CELL), t });
      j = k;
    }
  }
  // Zeilen zusammenfassen (gleiche z-Spanne in benachbarten x-Zeilen)
  const merged = [];
  const key = (r) => `${r.t}:${r.q.z0.toFixed(3)}:${r.q.z1.toFixed(3)}`;
  const open = new Map();
  runs.sort((a, b) => a.q.x0 - b.q.x0);
  for (const r of runs) {
    const k = key(r), prev = open.get(k);
    if (prev && Math.abs(prev.q.x1 - r.q.x0) < 1e-6) prev.q.x1 = r.q.x1; else { const n = { q: { ...r.q }, t: r.t }; merged.push(n); open.set(k, n); }
  }
  return { merged, wins: L.windows.map(([f, a0, a1]) => ({ f, q: winRect(f, a0, a1) })), door: L.door ? { f: L.door[0], q: door } : null };
}

// ---------- Massketten ----------
function dimChain(g, m, axis, at, stops, off, label = true) {
  // axis 'z': Kette entlang z (im Plan horizontal) bei x = at; axis 'x': entlang x (im Plan vertikal) bei z = at
  const line = (a, b) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#2e2629', 'stroke-width': 0.18 }, g);
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const p = axis === 'z' ? m.p(at, s) : m.p(s, at);
    const q = axis === 'z' ? [p[0], p[1] + off] : [p[0] + off, p[1]];
    line(axis === 'z' ? [p[0], q[1] - 1.5] : [q[0] - 1.5, p[1]], axis === 'z' ? [p[0], q[1] + 1.5] : [q[0] + 1.5, p[1]]);
    // Schrägstrich als Massbegrenzung
    line(axis === 'z' ? [q[0] - 0.9, q[1] + 0.9] : [q[0] - 0.9, q[1] + 0.9], axis === 'z' ? [q[0] + 0.9, q[1] - 0.9] : [q[0] + 0.9, q[1] - 0.9]);
    if (i < stops.length - 1) {
      const s2 = stops[i + 1], p2 = axis === 'z' ? m.p(at, s2) : m.p(s2, at);
      const q2 = axis === 'z' ? [p2[0], p2[1] + off] : [p2[0] + off, p2[1]];
      line(q, q2);
      if (label) {
        const len = Math.abs(s2 - s), cx = (q[0] + q2[0]) / 2, cy = (q[1] + q2[1]) / 2, small = len < 0.5;
        const t = txt(g, axis === 'z' ? cx : cx - 0.8, axis === 'z' ? cy - 0.8 : cy, f2(len), { 'font-size': small ? 1.7 : 2.3, 'text-anchor': 'middle', fill: '#2e2629' });
        if (axis === 'x') t.setAttribute('transform', `rotate(-90 ${cx - 0.8} ${cy})`);
      }
    }
  }
}

// ---------- Nordpfeil ----------
function northArrow(g, x, y, size = 8) {
  const ang = Math.atan2(-NORTH_L.z, -NORTH_L.x) * 180 / Math.PI;   // Plan: px = -z, py = x
  const a = el('g', { transform: `translate(${x} ${y}) rotate(${ang})` }, g);
  el('circle', { cx: 0, cy: 0, r: size * 0.62, fill: 'none', stroke: '#2e2629', 'stroke-width': 0.25 }, a);
  el('path', { d: `M0 ${-size * 0.6} L${size * 0.22} ${size * 0.35} L0 ${size * 0.18} L${-size * 0.22} ${size * 0.35} Z`, fill: '#2e2629' }, a);
  txt(a, 0, -size * 0.75, 'N', { 'font-size': 3, 'text-anchor': 'middle', 'font-weight': 700, fill: '#2e2629' });
}

// ---------- Ein Geschoss ----------
const SUITE_FILL = { eltern: '#f4e6da', kinder: '#e0ecf3' };
const FLOOR_NAME = { parkett: 'Parkett', platten: 'Platten', nass: 'Platten', beton: 'Beton' };
const CIRC = ['korridor', 'vorraum', 'entree', 'wohnen', 'ankleide'];

function drawLevel(svg, L) {
  const m = mapper(10, HOUSE.x0, HOUSE.z1);   // 1:100 -> 10 mm pro m
  const g = el('g', { transform: 'translate(34 40)' }, svg);
  // Räume (Flächen), Treppe, Möblierung
  for (const room of L.rooms) {
    const fill = room.void ? '#fff' : SUITE_FILL[room.suite] || (room.floor === 'nass' ? '#eef1f2' : room.floor === 'beton' ? '#f2f1ee' : '#fff');
    for (const q of room.rects) el('rect', { ...m.rect(q), fill }, g);
  }
  drawStair(g, m, L);
  drawFurniture(el('g', {}, g), m, furniture[L.key]);
  // Wände
  const { merged, wins, door } = wallRuns(L);
  for (const r of merged) el('rect', { ...m.rect(r.q), fill: r.t === 1 ? (L.key === 'ug' ? '#4a4440' : '#2e2629') : '#6b625c', stroke: r.t === 1 ? (L.key === 'ug' ? '#4a4440' : '#2e2629') : '#6b625c', 'stroke-width': 0.05 }, g);
  // Fenster
  for (const w of wins) {
    const r = m.rect(w.q);
    el('rect', { ...r, fill: '#fff', stroke: '#2e2629', 'stroke-width': 0.18 }, g);
    const along = w.f === 'n' || w.f === 's';   // Wand entlang x -> im Plan vertikal
    for (const k of [0.4, 0.6]) {
      if (along) el('line', { x1: r.x + r.width * k, y1: r.y, x2: r.x + r.width * k, y2: r.y + r.height, stroke: '#2e2629', 'stroke-width': 0.15 }, g);
      else el('line', { x1: r.x, y1: r.y + r.height * k, x2: r.x + r.width, y2: r.y + r.height * k, stroke: '#2e2629', 'stroke-width': 0.15 }, g);
    }
    if (L.key === 'ug') txt(g, r.x + r.width / 2 + (along ? (w.f === 's' ? -5 : 5) : 0), r.y + r.height / 2 + (along ? 0 : (w.f === 'w' ? -4.5 : 5.5)), 'LS', { 'font-size': 1.8, 'text-anchor': 'middle', fill: '#6b625c' });
  }
  // Türen: Öffnungen bis 1.0 m Breite bekommen Türblatt und Aufschlag
  const roomAt = (x, z) => L.rooms.find((q) => inAny(x, z, q.rects));
  const doors = L.openings.map((q) => ({ q, ext: false }));
  if (door) doors.push({ q: door.q, ext: true });
  for (const { q, ext } of doors) {
    const alongX = (q.x1 - q.x0) > (q.z1 - q.z0), w = alongX ? q.x1 - q.x0 : q.z1 - q.z0;
    if (w > 1.21) continue;
    let s;
    if (ext) s = 1;
    else {
      const c = { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 };
      const ra = alongX ? roomAt(c.x, q.z1 + 0.3) : roomAt(q.x1 + 0.3, c.z), rb = alongX ? roomAt(c.x, q.z0 - 0.3) : roomAt(q.x0 - 0.3, c.z);
      const circA = !ra || CIRC.includes(ra.id), circB = !rb || CIRC.includes(rb.id);
      s = circA && !circB ? -1 : 1;
      if (rb && rb.id === 'ankleide' && ra && ra.id === 'eltern') s = 1;
    }
    const hinge = alongX ? { x: q.x0, z: s > 0 ? q.z1 : q.z0 } : { x: s > 0 ? q.x1 : q.x0, z: q.z0 };
    const along = alongX ? { x: 1, z: 0 } : { x: 0, z: 1 }, perp = alongX ? { x: 0, z: s } : { x: s, z: 0 };
    const leafEnd = { x: hinge.x + perp.x * w, z: hinge.z + perp.z * w };
    const [hx, hy] = m.p(hinge.x, hinge.z), [lx, ly] = m.p(leafEnd.x, leafEnd.z);
    el('line', { x1: hx, y1: hy, x2: lx, y2: ly, stroke: '#2e2629', 'stroke-width': 0.3 }, g);
    const arc = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16 * Math.PI / 2;
      arc.push({ x: hinge.x + w * (Math.cos(t) * perp.x + Math.sin(t) * along.x), z: hinge.z + w * (Math.cos(t) * perp.z + Math.sin(t) * along.z) });
    }
    el('polyline', { points: pts(m, arc), fill: 'none', stroke: '#2e2629', 'stroke-width': 0.15, 'stroke-dasharray': '0.8 0.6' }, g);
  }
  // Raumbeschriftung
  for (const room of L.rooms) {
    if (room.stair || room.void) continue;
    const c = centerOf(room.rects);
    let [x, y] = m.p(c.x, c.z);
    if (room.id === 'wohnen') [x, y] = m.p(10.5, 9.0);
    if (room.id === 'eltern') [x, y] = m.p(5.6, 11.6);
    if (room.id === 'entree') [x, y] = m.p(11.0, 6.9);
    if (room.id === 'korridor') [x, y] = m.p(11.8, 9.1);
    if (room.id === 'vorraum') [x, y] = m.p(11.8, 9.1);
    const a = areaOf(room.rects);
    const big = a > 6;
    if (room.suite) txt(g, x, y - (big ? 4.4 : 3.6), room.suite === 'eltern' ? 'ELTERN-SUITE' : 'KINDER', { 'font-size': 1.7, 'text-anchor': 'middle', fill: room.suite === 'eltern' ? '#8a5a3c' : '#3f6f8a', 'font-weight': 700, 'letter-spacing': 0.2 });
    txt(g, x, y - 1, room.name, { 'font-size': room.name.length > 16 ? 2.5 : big ? 2.9 : 2.3, 'text-anchor': 'middle', 'font-weight': 700, fill: '#2e2629' });
    txt(g, x, y + 2.4, `${a.toFixed(1)} m²`, { 'font-size': big ? 2.4 : 2.0, 'text-anchor': 'middle', fill: '#2e2629' });
    txt(g, x, y + 4.8, FLOOR_NAME[room.floor] || '', { 'font-size': 1.7, 'text-anchor': 'middle', fill: '#8f857c' });
  }
  // Massketten: Strassenseite rechts (z-Werte als Plan-x), Nordseite oben (x-Werte als Plan-y)
  const zStops = [HOUSE.z0, INNER.z0, 8.35, 8.5, 9.7, 9.85, INNER.z1, HOUSE.z1];
  const xStops = [HOUSE.x0, INNER.x0, 6.75, 6.9, 9.3, 9.45, INNER.x1, HOUSE.x1];
  dimChain(g, m, 'z', HOUSE.x0, zStops, -8);
  dimChain(g, m, 'z', HOUSE.x0, [HOUSE.z0, HOUSE.z1], -15);
  dimChain(g, m, 'x', HOUSE.z0, xStops, 8);
  dimChain(g, m, 'x', HOUSE.z0, [HOUSE.x0, HOUSE.x1], 15);
  // Seitenbezeichnungen
  const [sx] = m.p(9, HOUSE.z0), [gx] = m.p(9, HOUSE.z1);
  txt(g, sx + 24, m.p(8.8, 0)[1], 'Winikerstrasse (Osten)', { 'font-size': 2.4, 'text-anchor': 'middle', fill: '#8f857c', transform: `rotate(90 ${sx + 24} ${m.p(8.8, 0)[1]})` });
  txt(g, gx - 8, m.p(8.8, 0)[1], 'Garten (Westen)', { 'font-size': 2.4, 'text-anchor': 'middle', fill: '#8f857c', transform: `rotate(-90 ${gx - 8} ${m.p(8.8, 0)[1]})` });
  northArrow(g, -14, -18, 9);
  // Schnitthöhe / Kote
  const kote = L.key === 'ug' ? '−2.70' : L.key === 'eg' ? '±0.00' : '+2.85';
  txt(g, 0, 104, `OK fertig Boden ${kote} · lichte Raumhöhe ${L.key === 'ug' ? '2.40' : '2.55'} m`, { 'font-size': 2.3, fill: '#2e2629' });
  return m;
}

function drawStair(g, m, L) {
  const room = L.rooms.find((q) => q.stair || q.void);
  if (!room) return;
  const fw = STAIR.flightW, fe = STAIR.flightE, ld = STAIR.landing, run = 0.25;
  const H = L.key === 'ug' ? -Y_UG : Y_OG, rise = H / 16 * 1000;
  const dashed = !!room.void;
  const lineA = { stroke: '#2e2629', 'stroke-width': 0.18, ...(dashed ? { 'stroke-dasharray': '1 0.8' } : {}) };
  el('rect', { ...m.rect(CORE), fill: '#fff' }, g);
  for (const f of [fw, fe]) el('rect', { ...m.rect(f), fill: 'none', ...lineA }, g);
  el('rect', { ...m.rect(ld), fill: 'none', ...lineA }, g);
  for (let i = 1; i < 7; i++) {
    for (const [f, z] of [[fw, fw.z1 - i * run], [fe, fe.z0 + i * run]]) {
      const [x1, y1] = m.p(f.x0, z), [x2, y2] = m.p(f.x1, z);
      el('line', { x1, y1, x2, y2, ...lineA }, g);
    }
  }
  el('rect', { ...m.rect(STAIR.wall), fill: dashed ? 'none' : '#6b625c', ...(dashed ? lineA : {}) }, g);
  // Laufpfeil: Antritt westlicher Lauf -> Podest -> östlicher Lauf (Austritt)
  const cxW = (fw.x0 + fw.x1) / 2, cxE = (fe.x0 + fe.x1) / 2, zt = (ld.z0 + ld.z1) / 2;
  const path = [{ x: cxW, z: fw.z1 - 0.12 }, { x: cxW, z: zt }, { x: cxE, z: zt }, { x: cxE, z: fe.z1 - 0.15 }];
  el('polyline', { points: pts(m, path), fill: 'none', stroke: '#8a5a3c', 'stroke-width': 0.35 }, g);
  el('circle', { cx: m.p(path[0].x, path[0].z)[0], cy: m.p(path[0].x, path[0].z)[1], r: 0.8, fill: '#8a5a3c' }, g);
  const [ax, ay] = m.p(path[3].x, path[3].z);
  el('path', { d: `M${ax} ${ay - 1.4} L${ax - 2.2} ${ay} L${ax} ${ay + 1.4} Z`, fill: '#8a5a3c' }, g);
  const label = L.key === 'ug' ? 'rauf ins EG' : L.key === 'eg' ? 'rauf ins OG · vom UG' : 'Luftraum';
  const [tx, ty] = m.p(8.1, 5.55);
  txt(g, tx, ty, label, { 'font-size': 1.9, 'text-anchor': 'middle', fill: '#8a5a3c', 'font-weight': 700, transform: `rotate(-90 ${tx} ${ty})` });
  if (L.key !== 'og') { const [ux, uy] = m.p(8.1, 6.4); txt(g, ux, uy, `16 Stg. ${Math.round(rise)}/250`, { 'font-size': 1.6, 'text-anchor': 'middle', fill: '#6b625c', transform: `rotate(-90 ${ux} ${uy})` }); }
}

// ---------- Situationsplan 1:200 ----------
function extend(line, a, b) {
  const p = line.map((q) => P(q[0], q[1])), n = p.length;
  const d0 = { x: p[0].x - p[1].x, z: p[0].z - p[1].z }, l0 = Math.hypot(d0.x, d0.z);
  const d1 = { x: p[n - 1].x - p[n - 2].x, z: p[n - 1].z - p[n - 2].z }, l1 = Math.hypot(d1.x, d1.z);
  return [{ x: p[0].x + d0.x / l0 * a, z: p[0].z + d0.z / l0 * a }, ...p, { x: p[n - 1].x + d1.x / l1 * b, z: p[n - 1].z + d1.z / l1 * b }];
}
const footOn = (pt, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / (dx * dx + dz * dz);
  const f = { x: a.x + dx * t, z: a.z + dz * t };
  return { d: Math.hypot(pt.x - f.x, pt.z - f.z), f };
};
function drawSituation(svg) {
  const m = mapper(5, -9, 29);   // 1:200 -> 5 mm pro m; Ausschnitt x -9..27, z -10..29
  const clip = el('clipPath', { id: 'sitclip' }, el('defs', {}, svg));
  el('rect', { x: 0, y: 0, width: 195, height: 180 }, clip);
  const g0 = el('g', { transform: 'translate(10 12)' }, svg);
  el('rect', { x: 0, y: 0, width: 195, height: 180, fill: '#f6f7f2', stroke: '#c9c3ba', 'stroke-width': 0.2 }, g0);
  const g = el('g', { 'clip-path': 'url(#sitclip)' }, g0);
  const eW = extend(roads.edgeW, 80, 50), cb = extend(roads.curb, 80, 50), eE = extend(roads.edgeE, 80, 50);
  el('polygon', { points: pts(m, [...cb, ...eE.slice().reverse()]), fill: '#d9d9d6' }, g);
  el('polygon', { points: pts(m, [...eW, ...cb.slice().reverse()]), fill: '#ecebe6', stroke: '#b9b5ad', 'stroke-width': 0.15 }, g);
  el('polygon', { points: pts(m, roads.lane.map((q) => P(q[0], q[1]))), fill: '#ecebe6', stroke: '#b9b5ad', 'stroke-width': 0.15 }, g);
  // Nachbarhäuser
  const nb = [];
  for (const n of neighbours) {
    const p0 = P(n.p0[0], n.p0[1]), p1 = P(n.p1[0], n.p1[1]), d = dirP(n.dirPx[0], n.dirPx[1]);
    nb.push({ c: [p0, p1, { x: p1.x + d.x * n.d, z: p1.z + d.z * n.d }, { x: p0.x + d.x * n.d, z: p0.z + d.z * n.d }], name: n.name });
  }
  for (const n of neighboursL) nb.push({ c: [{ x: n.q.x0, z: n.q.z0 }, { x: n.q.x1, z: n.q.z0 }, { x: n.q.x1, z: n.q.z1 }, { x: n.q.x0, z: n.q.z1 }], name: n.name });
  for (const n of nb) {
    el('polygon', { points: pts(m, n.c), fill: '#d6d1c9', stroke: '#8f857c', 'stroke-width': 0.2 }, g);
    if (n.name) {
      const cx = n.c.reduce((s, p) => s + p.x, 0) / 4, cz = n.c.reduce((s, p) => s + p.z, 0) / 4, [x, y] = m.p(cx, cz);
      txt(g, x, y + 0.8, n.name.replace('Nachbar ', ''), { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#6b625c' });
    }
  }
  // Parzelle, Baubereich, Umgebung
  el('polygon', { points: pts(m, PARCEL_POLY), fill: '#eef3e6', stroke: '#d2402a', 'stroke-width': 0.5 }, g);
  const ba = buildArea();
  el('polygon', { points: pts(m, ba), fill: 'none', stroke: '#7a5a46', 'stroke-width': 0.25, 'stroke-dasharray': '1.5 1' }, g);
  const sq = (q, fill, extra = {}) => el('rect', { ...m.rect(q), fill, stroke: '#8f857c', 'stroke-width': 0.15, ...extra }, g);
  sq(site.parking, '#e3e0da', { 'stroke-dasharray': '1 0.6' }); sq(site.path, '#e3e0da'); sq(R(10.2, 13.6, 4.4, 5.0), '#e3e0da'); sq(site.bins, '#e3e0da');
  sq(site.terrace, '#efe6d6'); sq(site.beet, '#d9c7a8');
  sq(HOUSE, '#2e2629');
  const [hx, hy] = m.p((HOUSE.x0 + HOUSE.x1) / 2, (HOUSE.z0 + HOUSE.z1) / 2);
  txt(g, hx, hy - 1, 'EFH', { 'font-size': 3, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 700 });
  txt(g, hx, hy + 3, '9.60 x 9.00', { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#fff' });
  const lab = (x, z, s, size = 2.2, fill = '#2e2629') => { const [px, py] = m.p(x, z); txt(g, px, py, s, { 'font-size': size, 'text-anchor': 'middle', fill }); };
  lab(2.5, 2.65, 'Carport'); lab(3.4, 2.65, '2 Plätze', 1.8); lab(8.5, 15.6, 'Sitzplatz'); lab(15.8, 1.6, 'Container', 1.8);
  lab(2.8, 19.6, 'Hochbeete', 1.8); lab(15.9, 13.2, 'Parzelle B3568', 2.4, '#d2402a'); lab(16.5, 13.2, '382 m²', 2.4, '#d2402a');
  const rm = P(1530, 400); const [rx, ry] = m.p(rm.x, rm.z);
  txt(g, rx, ry, 'Winikerstrasse', { 'font-size': 2.8, 'text-anchor': 'middle', fill: '#6b625c', transform: `rotate(${Math.atan2(1, 0) * 180 / Math.PI} ${rx} ${ry})` });
  const lp = P(1300, 880); const [fx, fy] = m.p(lp.x, lp.z);
  txt(g, fx, fy, 'Fussweg', { 'font-size': 2, 'text-anchor': 'middle', fill: '#6b625c' });
  // Abstände (Lot auf die Grenzen)
  const [pA, pB, pC, pD] = PARCEL_POLY;
  const dists = [
    [{ x: HOUSE.x0, z: 9.5 }, pA, pB], [{ x: 8.0, z: HOUSE.z0 }, pB, pC], [{ x: HOUSE.x1, z: 9.5 }, pC, pD], [{ x: HOUSE.x1, z: HOUSE.z1 }, pD, pA],
  ];
  for (const [p, a, b] of dists) {
    const r = footOn(p, a, b), [x1, y1] = m.p(p.x, p.z), [x2, y2] = m.p(r.f.x, r.f.z);
    el('line', { x1, y1, x2, y2, stroke: '#2e2629', 'stroke-width': 0.25 }, g);
    for (const [x, y] of [[x1, y1], [x2, y2]]) el('circle', { cx: x, cy: y, r: 0.5, fill: '#2e2629' }, g);
    const t = txt(g, (x1 + x2) / 2, (y1 + y2) / 2 - 0.8, `${r.d.toFixed(2)} m`, { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#2e2629', 'font-weight': 700 });
    t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 0.8);
  }
  // Parzellenseiten
  for (let i = 0; i < 4; i++) {
    const a = PARCEL_POLY[i], b = PARCEL_POLY[(i + 1) % 4], L = Math.hypot(b.x - a.x, b.z - a.z);
    const [x1, y1] = m.p(a.x, a.z), [x2, y2] = m.p(b.x, b.z);
    let ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const t = txt(g, cx, cy - 1.2, `${L.toFixed(2)} m`, { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#d2402a', transform: `rotate(${ang} ${cx} ${cy})` });
    t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 0.8);
  }
  northArrow(g0, 182, 14, 10);
  // Massstabsleiste 10 m
  const sb = el('g', { transform: 'translate(12 172)' }, g0);
  for (let i = 0; i < 5; i++) el('rect', { x: i * 10, y: 0, width: 10, height: 1.5, fill: i % 2 ? '#fff' : '#2e2629', stroke: '#2e2629', 'stroke-width': 0.2 }, sb);
  txt(sb, 0, -1, '0', { 'font-size': 2 }); txt(sb, 50, -1, '10 m', { 'font-size': 2, 'text-anchor': 'middle' });
}
function buildArea() {
  const pts0 = PARCEL_POLY, n = pts0.length, a = ZONE.abstand;
  let sgn = 0; for (let i = 0; i < n; i++) { const p = pts0[i], q = pts0[(i + 1) % n]; sgn += p.x * q.z - q.x * p.z; }
  const lines = pts0.map((p, i) => {
    const q = pts0[(i + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const nx = (sgn > 0 ? -dz : dz) / l, nz = (sgn > 0 ? dx : -dx) / l;
    return { p: { x: p.x + nx * a, z: p.z + nz * a }, d: { x: dx / l, z: dz / l } };
  });
  return lines.map((L1, i) => {
    const L0 = lines[(i + n - 1) % n], den = L0.d.x * L1.d.z - L0.d.z * L1.d.x;
    const t = ((L1.p.x - L0.p.x) * L1.d.z - (L1.p.z - L0.p.z) * L1.d.x) / den;
    return { x: L0.p.x + L0.d.x * t, z: L0.p.z + L0.d.z * t };
  });
}

// ---------- Blätter ----------
const roomArea = (r) => (r.void ? 0 : areaOf(r.rects));
const net = (L) => L.rooms.reduce((s, r) => s + roomArea(r), 0);
const SHEETS = [
  { key: 'sit', title: 'Situation', scale: '1:200' },
  { key: 'ug', title: 'Grundriss Untergeschoss', scale: '1:100' },
  { key: 'eg', title: 'Grundriss Erdgeschoss', scale: '1:100' },
  { key: 'og', title: 'Grundriss Obergeschoss', scale: '1:100' },
];
const root = document.getElementById('sheets');
SHEETS.forEach((sh, idx) => {
  const sec = document.createElement('section'); sec.className = 'sheet'; sec.id = sh.key; root.appendChild(sec);
  const svg = el('svg', { viewBox: '0 0 277 190', width: '277mm', height: '190mm', 'font-family': 'Avenir Next, Segoe UI, Helvetica, Arial, sans-serif' }, sec);
  if (sh.key === 'sit') drawSituation(svg); else drawLevel(svg, levels.find((l) => l.key === sh.key));
  // Planköpfe rechts
  const tb = el('g', { transform: 'translate(214 12)' }, svg);
  el('rect', { x: 0, y: 0, width: 63, height: 178, fill: '#fff', stroke: '#2e2629', 'stroke-width': 0.3 }, tb);
  txt(tb, 4, 8, 'EINFAMILIENHAUS', { 'font-size': 2.4, 'font-weight': 700, fill: '#7a5a46', 'letter-spacing': 0.3 });
  txt(tb, 4, 13, 'Winikerstrasse, 8610 Uster', { 'font-size': 2.6, fill: '#2e2629' });
  txt(tb, 4, 17.5, 'Parzelle B3568 · 382 m²', { 'font-size': 2.3, fill: '#6b625c' });
  el('line', { x1: 0, y1: 21, x2: 63, y2: 21, stroke: '#2e2629', 'stroke-width': 0.2 }, tb);
  txt(tb, 4, 29, sh.title, { 'font-size': 3.6, 'font-weight': 700, fill: '#2e2629' });
  txt(tb, 4, 34.5, `Massstab ${sh.scale} (A4 quer) · Plan ${idx + 1}/4`, { 'font-size': 2.2, fill: '#6b625c' });
  el('line', { x1: 0, y1: 38, x2: 63, y2: 38, stroke: '#2e2629', 'stroke-width': 0.2 }, tb);
  let y = 45;
  const row = (a, b, bold = false, color = '#2e2629') => {
    txt(tb, 4, y, a, { 'font-size': 2.3, fill: color, 'font-weight': bold ? 700 : 400 });
    txt(tb, 59, y, b, { 'font-size': 2.3, fill: color, 'text-anchor': 'end', 'font-weight': bold ? 700 : 400 });
    y += 4.2;
  };
  if (sh.key === 'sit') {
    row('Grundstück', '382 m²', true); row('Hausgrundfläche', '86.4 m²'); row('Zone (angenommen)', 'W2/40');
    row('Grenzabstand (angenommen)', '4.00 m'); row('Anrechenbar EG + OG', '147.7 m²'); row('Ausnützung', '38.7 %', true);
    y += 2; row('Abstände Haus', '', true);
    const [pA, pB, pC, pD] = PARCEL_POLY;
    const D = [['Nord', { x: HOUSE.x0, z: 9.5 }, pA, pB], ['Strasse (Ost)', { x: 8.0, z: HOUSE.z0 }, pB, pC], ['Süd (Fussweg)', { x: HOUSE.x1, z: 9.5 }, pC, pD], ['Südwest', { x: HOUSE.x1, z: HOUSE.z1 }, pD, pA]];
    for (const [n, p, a, b] of D) row(n, `${footOn(p, a, b).d.toFixed(2)} m`);
    y += 2;
    const legend = [['#d2402a', 'Parzellengrenze'], ['#7a5a46', 'Baubereich (4 m)'], ['#2e2629', 'Neubau EFH'], ['#d6d1c9', 'Nachbargebäude']];
    for (const [c, s] of legend) { el('rect', { x: 4, y: y - 2.2, width: 4, height: 2.6, fill: c }, tb); txt(tb, 10, y, s, { 'font-size': 2.2, fill: '#2e2629' }); y += 4; }
  } else {
    const L = levels.find((l) => l.key === sh.key);
    row('Raum', 'Fläche', true);
    for (const r of L.rooms) {
      if (r.void) continue;
      row(r.name, `${roomArea(r).toFixed(1)} m²`, false, r.suite === 'eltern' ? '#8a5a3c' : r.suite === 'kinder' ? '#3f6f8a' : '#2e2629');
    }
    el('line', { x1: 4, y1: y - 2.6, x2: 59, y2: y - 2.6, stroke: '#2e2629', 'stroke-width': 0.15 }, tb);
    row('Total netto', `${net(L).toFixed(1)} m²`, true);
    if (sh.key === 'og') {
      y += 2;
      for (const [c, s] of [['#f4e6da', 'Eltern-Suite'], ['#e0ecf3', 'Kinder']]) { el('rect', { x: 4, y: y - 2.2, width: 4, height: 2.6, fill: c, stroke: '#8f857c', 'stroke-width': 0.15 }, tb); txt(tb, 10, y, s, { 'font-size': 2.2, fill: '#2e2629' }); y += 4; }
    }
    y += 2;
    for (const [c, s] of [['#2e2629', 'Aussenwand 35 cm'], ['#6b625c', 'Innenwand 15 cm']]) { el('rect', { x: 4, y: y - 2.2, width: 4, height: 2.6, fill: c }, tb); txt(tb, 10, y, s, { 'font-size': 2.2, fill: '#2e2629' }); y += 4; }
    if (sh.key === 'ug') { txt(tb, 4, y, 'LS = Lichtschacht', { 'font-size': 2.2, fill: '#2e2629' }); y += 4; }
  }
  const notes = ['Machbarkeitsstudie, Masse ca.', 'Nicht für die Ausführung.', 'Parzelle gemäss Katasterplan,', 'Zone und Abstände angenommen.', 'Stand 15.12.2026'];
  notes.forEach((s, i) => txt(tb, 4, 158 + i * 3.8, s, { 'font-size': 2.1, fill: '#6b625c' }));
});
