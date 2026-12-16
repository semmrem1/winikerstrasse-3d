// Grundrisspläne UG, EG (Varianten A und B), OG, DG (1:100) und Situationsplan (1:200) als SVG, aus denselben Daten wie das 3D-Modell.
import {
  R, P, dirP, NORTH_L, PARCEL_POLY, PLAN, roads, neighbours, neighboursL, HOUSE, MAIN, ANNEX, HOUSE_RECTS, INNER_RECTS, DG_INNER, CORE, STAIR,
  Y_UG, Y_OG, Y_DG, ROOF, LUKARNE, dgHeight, levels, egVariants, site, ZONE,
} from './data.js?v=6';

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

// ---------- Möblierung (aus den Daten) ----------
const sideStrip = (q, side, d) => ({ n: R(q.x0, q.x1, q.z0, q.z0 + d), s: R(q.x0, q.x1, q.z1 - d, q.z1), w: R(q.x0, q.x0 + d, q.z0, q.z1), e: R(q.x1 - d, q.x1, q.z0, q.z1) }[side]);
function drawFurniture(g, m, list) {
  const st = { fill: '#fff', stroke: '#8f857c', 'stroke-width': 0.18 };
  const ln = (a, b, extra = {}) => { const [x1, y1] = m.p(a.x, a.z), [x2, y2] = m.p(b.x, b.z); el('line', { x1, y1, x2, y2, stroke: '#8f857c', 'stroke-width': 0.15, ...extra }, g); };
  const rr = (q, extra = {}) => el('rect', { ...m.rect(q), ...st, rx: 0.3, ...extra }, g);
  const ell = (cx, cz, rx, rz) => { const [x, y] = m.p(cx, cz); el('ellipse', { cx: x, cy: y, rx: rz * m.S, ry: rx * m.S, ...st }, g); };
  for (const q of list) {
    const w = q.x1 - q.x0, d = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, alongX = w >= d;
    const r = m.rect(q);
    switch (q.t) {
      case 'tank': el('circle', { cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: Math.min(r.width, r.height) / 2, ...st }, g); break;
      case 'wc': { ell(cx, cz, w / 2, d / 2); const b = sideStrip(q, { w: 'e', e: 'w', n: 's', s: 'n' }[q.dir], 0.15); rr(b); break; }
      case 'rug': rr(q, { fill: 'none', 'stroke-dasharray': '0.8 0.6' }); break;
      case 'shower': rr(q); ln({ x: q.x0, z: q.z0 }, { x: q.x1, z: q.z1 }); ln({ x: q.x0, z: q.z1 }, { x: q.x1, z: q.z0 }); break;
      case 'tub': rr(q, { rx: 1.2 }); el('rect', { x: r.x + 0.8, y: r.y + 0.8, width: r.width - 1.6, height: r.height - 1.6, rx: 2, ...st }, g); break;
      case 'basin': rr(q); ell(cx, cz, w * 0.3, d * 0.3); break;
      case 'basin2': rr(q); for (const k of [0.27, 0.73]) ell(cx, q.z0 + d * k, w * 0.3, Math.min(d * 0.15, 0.2)); break;
      case 'wardrobe': case 'shelf': rr(q); if (alongX) ln({ x: q.x0, z: cz }, { x: q.x1, z: cz }); else ln({ x: cx, z: q.z0 }, { x: cx, z: q.z1 }); break;
      case 'tall': rr(q); ln({ x: q.x0, z: q.z0 }, { x: q.x1, z: q.z1 }); ln({ x: q.x0, z: q.z1 }, { x: q.x1, z: q.z0 }); break;
      case 'counter': case 'island': {
        rr(q, q.t === 'island' ? { fill: '#f1ede7' } : {});
        const at = (a0, a1) => (alongX ? R(a0, a1, q.z0 + 0.1, q.z1 - 0.1) : R(q.x0 + 0.1, q.x1 - 0.1, a0, a1));
        if (q.sink) rr(at(q.sink[0], q.sink[1]), { rx: 0.8 });
        if (q.cook) {
          const c = alongX ? cx : cz;
          for (const da of [-0.18, 0.18]) for (const db of [-0.15, 0.15]) {
            const [px, py] = alongX ? m.p(c + da, cz + db) : m.p(cx + db, c + da); el('circle', { cx: px, cy: py, r: 0.9, ...st }, g);
          }
        }
        break;
      }
      case 'chair': rr(q); rr(sideStrip(q, { n: 's', s: 'n', w: 'e', e: 'w' }[q.dir], 0.06)); break;
      case 'sofa': case 'armchair': case 'bench': rr(q); rr(sideStrip(q, q.back, q.t === 'bench' ? 0.08 : 0.2)); break;
      case 'bed': {
        rr(q);
        const W = q.head === 'w' || q.head === 'e' ? d : w, n = W > 1.4 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const v0 = 0.1 + i * (W - 0.2) / n, v1 = v0 + (W - 0.2) / n - 0.1;
          const pq = { w: R(q.x0 + 0.1, q.x0 + 0.5, q.z0 + v0, q.z0 + v1), e: R(q.x1 - 0.5, q.x1 - 0.1, q.z0 + v0, q.z0 + v1),
            n: R(q.x0 + v0, q.x0 + v1, q.z0 + 0.1, q.z0 + 0.5), s: R(q.x0 + v0, q.x0 + v1, q.z1 - 0.5, q.z1 - 0.1) }[q.head];
          rr(pq, { rx: 0.6 });
        }
        const dl = { w: [{ x: q.x0 + 0.65, z: q.z0 }, { x: q.x0 + 0.65, z: q.z1 }], e: [{ x: q.x1 - 0.65, z: q.z0 }, { x: q.x1 - 0.65, z: q.z1 }],
          n: [{ x: q.x0, z: q.z0 + 0.65 }, { x: q.x1, z: q.z0 + 0.65 }], s: [{ x: q.x0, z: q.z1 - 0.65 }, { x: q.x1, z: q.z1 - 0.65 }] }[q.head];
        ln(dl[0], dl[1]);
        break;
      }
      case 'wp': rr(q); txt(g, r.x + r.width / 2, r.y + r.height / 2 + 0.8, 'WP', { 'font-size': 2.2, 'text-anchor': 'middle', fill: '#8f857c' }); break;
      case 'wm': rr(q); txt(g, r.x + r.width / 2, r.y + r.height / 2 + 0.7, 'WT', { 'font-size': 1.9, 'text-anchor': 'middle', fill: '#8f857c' }); break;
      default: rr(q);
    }
  }
}

// ---------- Wände aus dem 5-cm-Raster (gleiche Logik wie das 3D-Modell) ----------
const CELL = 0.05;
function winRect(face, a0, a1, at) {
  if (face === 's') return R(a0, a1, at - 0.35, at);
  if (face === 'n') return R(a0, a1, at, at + 0.35);
  if (face === 'w') return R(at, at + 0.35, a0, a1);
  return R(at - 0.35, at, a0, a1);
}
function wallRuns(L) {
  const isDG = L.key === 'dg', houseR = isDG ? [MAIN] : HOUSE_RECTS, innerR = isDG ? DG_INNER : INNER_RECTS, bb = isDG ? MAIN : HOUSE;
  const allRooms = L.rooms.flatMap((q) => q.rects);
  const wins = L.windows.map(([f, a0, a1, at]) => winRect(f, a0, a1, at));
  const door = L.door ? winRect(...L.door) : null;
  const typeAt = (x, z) => {
    if (!inAny(x, z, houseR)) return 0;
    if (inAny(x, z, allRooms) || inAny(x, z, L.openings)) return 0;
    if (inAny(x, z, wins) || (door && inRect(x, z, door))) return 3;
    return inAny(x, z, innerR) ? 2 : 1;
  };
  const nx = Math.round((bb.x1 - bb.x0) / CELL), nz = Math.round((bb.z1 - bb.z0) / CELL);
  const runs = [];
  for (let i = 0; i < nx; i++) {
    let j = 0;
    while (j < nz) {
      const t = typeAt(bb.x0 + (i + 0.5) * CELL, bb.z0 + (j + 0.5) * CELL);
      if (t !== 1 && t !== 2) { j++; continue; }
      let k = j; while (k < nz && typeAt(bb.x0 + (i + 0.5) * CELL, bb.z0 + (k + 0.5) * CELL) === t) k++;
      runs.push({ q: R(bb.x0 + i * CELL, bb.x0 + (i + 1) * CELL, bb.z0 + j * CELL, bb.z0 + k * CELL), t });
      j = k;
    }
  }
  const merged = [];
  const key = (r) => `${r.t}:${r.q.z0.toFixed(3)}:${r.q.z1.toFixed(3)}`;
  const open = new Map();
  runs.sort((a, b) => a.q.x0 - b.q.x0);
  for (const r of runs) {
    const k = key(r), prev = open.get(k);
    if (prev && Math.abs(prev.q.x1 - r.q.x0) < 1e-6) prev.q.x1 = r.q.x1; else { const n = { q: { ...r.q }, t: r.t }; merged.push(n); open.set(k, n); }
  }
  return { merged, wins: L.windows.map(([f, a0, a1, at, mode]) => ({ f, mode, q: winRect(f, a0, a1, at) })), door: L.door ? { f: L.door[0], q: door } : null };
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
const CIRC = ['flur', 'flurDG', 'vorraum', 'entree', 'diele', 'galerie', 'wohnzimmer', 'hobby'];
const T40 = Math.tan(ROOF.pitch * Math.PI / 180);
const LABEL_AT = { esskuecheA: [12.15, 8.6], esskuecheB: [12.3, 10.15], zimmer3: [12.1, 10.95], galerie: [6.6, 11.6], wohnzimmer: [7.0, 12.45], eltern: [12.0, 11.0], hobby: [11.0, 10.3], vorraum: [8.4, 10.3] };

function drawLevel(svg, L) {
  const isDG = L.key === 'dg';
  const m = mapper(10, HOUSE.x0, HOUSE.z1);   // 1:100 -> 10 mm pro m
  const g = el('g', { transform: 'translate(40 42)' }, svg);
  if (isDG) {
    // Dachterrasse auf dem Anbau
    el('rect', { ...m.rect(ANNEX), fill: '#f3ece0', stroke: '#8f857c', 'stroke-width': 0.2 }, g);
    for (let x = ANNEX.x0 + 0.3; x < ANNEX.x1; x += 0.3) { const [x1, y1] = m.p(x, ANNEX.z0), [x2, y2] = m.p(x, ANNEX.z1); el('line', { x1, y1, x2, y2, stroke: '#d9cdb8', 'stroke-width': 0.15 }, g); }
    el('polyline', { points: pts(m, [{ x: ANNEX.x0, z: ANNEX.z0 }, { x: ANNEX.x0, z: ANNEX.z1 }, { x: ANNEX.x1, z: ANNEX.z1 }, { x: ANNEX.x1, z: ANNEX.z0 }]), fill: 'none', stroke: '#2e2629', 'stroke-width': 0.35 }, g);
    const [tx, ty] = m.p((ANNEX.x0 + ANNEX.x1) / 2, (ANNEX.z0 + ANNEX.z1) / 2);
    txt(g, tx, ty - 0.5, 'Dachterrasse', { 'font-size': 2.6, 'text-anchor': 'middle', 'font-weight': 700, fill: '#2e2629' });
    txt(g, tx, ty + 2.8, `${((ANNEX.x1 - ANNEX.x0) * (ANNEX.z1 - ANNEX.z0)).toFixed(1)} m² · Glasgeländer`, { 'font-size': 2.0, 'text-anchor': 'middle', fill: '#6b625c' });
  }
  for (const room of L.rooms) {
    const fill = room.void ? '#fff' : SUITE_FILL[room.suite] || (room.floor === 'nass' ? '#eef1f2' : room.floor === 'beton' ? '#f2f1ee' : '#fff');
    for (const q of room.rects) el('rect', { ...m.rect(q), fill }, g);
  }
  for (const q of L.tiles || []) el('rect', { ...m.rect(q), fill: '#eceae6' }, g);
  drawStair(g, m, L);
  drawFurniture(el('g', {}, g), m, L.furn || []);
  const { merged, wins, door } = wallRuns(L);
  for (const r of merged) el('rect', { ...m.rect(r.q), fill: r.t === 1 ? (L.key === 'ug' ? '#4a4440' : '#2e2629') : '#6b625c', stroke: r.t === 1 ? (L.key === 'ug' ? '#4a4440' : '#2e2629') : '#6b625c', 'stroke-width': 0.05 }, g);
  for (const w of wins) {
    const r = m.rect(w.q);
    el('rect', { ...r, fill: '#fff', stroke: '#2e2629', 'stroke-width': 0.18 }, g);
    const along = w.f === 'n' || w.f === 's';
    for (const k of [0.4, 0.6]) {
      if (along) el('line', { x1: r.x + r.width * k, y1: r.y, x2: r.x + r.width * k, y2: r.y + r.height, stroke: '#2e2629', 'stroke-width': 0.15 }, g);
      else el('line', { x1: r.x, y1: r.y + r.height * k, x2: r.x + r.width, y2: r.y + r.height * k, stroke: '#2e2629', 'stroke-width': 0.15 }, g);
    }
    if (w.mode === 'ls') {
      // Lichtschacht 90 cm vor der Fassade
      const q = w.q, d = 0.9;
      const ls = w.f === 'w' ? R(q.x0 - d, q.x0, q.z0, q.z1) : w.f === 'e' ? R(q.x1, q.x1 + d, q.z0, q.z1) : w.f === 'n' ? R(q.x0, q.x1, q.z0 - d, q.z0) : R(q.x0, q.x1, q.z1, q.z1 + d);
      el('rect', { ...m.rect(ls), fill: 'none', stroke: '#6b625c', 'stroke-width': 0.18, 'stroke-dasharray': '1 0.6' }, g);
      const c = m.rect(ls); txt(g, c.x + c.width / 2, c.y + c.height / 2 + 0.7, 'LS', { 'font-size': 1.8, 'text-anchor': 'middle', fill: '#6b625c' });
    }
  }
  // Türen: Öffnungen bis 1.2 m Breite mit Türblatt und Aufschlag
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
  if (isDG) {
    // Linie 1.50 m lichte Höhe, First, Lukarne, Dachfenster
    const z15a = MAIN.z0 + (1.5 - ROOF.knee) / T40, z15b = MAIN.z1 - (1.5 - ROOF.knee) / T40;
    for (const z of [z15a, z15b]) {
      const x1 = z > LUKARNE.z0 ? [[MAIN.x0 + 0.35, LUKARNE.x0], [LUKARNE.x1, MAIN.x1 - 0.35]] : [[MAIN.x0 + 0.35, MAIN.x1 - 0.35]];
      for (const [xa, xb] of x1) el('polyline', { points: pts(m, [{ x: xa, z }, { x: xb, z }]), stroke: '#8a5a3c', 'stroke-width': 0.25, 'stroke-dasharray': '2 1' }, g);
    }
    const [lx, ly] = m.p(MAIN.x1 - 0.55, z15a); txt(g, lx - 0.8, ly - 1, 'h 1.50', { 'font-size': 1.7, fill: '#8a5a3c', 'text-anchor': 'end' });
    el('polyline', { points: pts(m, [{ x: MAIN.x0, z: ROOF.zr }, { x: MAIN.x1, z: ROOF.zr }]), stroke: '#2e2629', 'stroke-width': 0.2, 'stroke-dasharray': '4 1 0.6 1' }, g);
    const [fx, fy] = m.p(MAIN.x1 - 0.5, ROOF.zr); txt(g, fx + 1, fy - 1, 'First', { 'font-size': 1.7, fill: '#2e2629' });
    el('rect', { ...m.rect(R(LUKARNE.x0, LUKARNE.x1, LUKARNE.z0, MAIN.z1)), fill: 'none', stroke: '#2e2629', 'stroke-width': 0.2, 'stroke-dasharray': '1.2 0.8' }, g);
    const [kx, ky] = m.p(LUKARNE.x1 - 0.25, MAIN.z1 - 0.45); txt(g, kx, ky, 'Lukarne', { 'font-size': 1.7, fill: '#2e2629', 'text-anchor': 'end' });
    for (const q of L.roofWindows || []) {
      el('rect', { ...m.rect(q), fill: 'none', stroke: '#2e2629', 'stroke-width': 0.2, 'stroke-dasharray': '1 0.6' }, g);
      const r = m.rect(q); txt(g, r.x + r.width / 2, r.y - 0.8, 'Dachfenster', { 'font-size': 1.6, 'text-anchor': 'middle', fill: '#2e2629' });
    }
  }
  // Raumbeschriftung
  for (const room of L.rooms) {
    if (room.stair || room.void) continue;
    const c = LABEL_AT[room.id] ? { x: LABEL_AT[room.id][0], z: LABEL_AT[room.id][1] } : centerOf(room.rects);
    const [x, y] = m.p(c.x, c.z);
    const a = areaOf(room.rects), big = a > 6;
    if (room.suite && a > 4) txt(g, x, y - (big ? 4.4 : 3.6), room.suite === 'eltern' ? 'ELTERN-SUITE' : 'KINDER', { 'font-size': 1.7, 'text-anchor': 'middle', fill: room.suite === 'eltern' ? '#8a5a3c' : '#3f6f8a', 'font-weight': 700, 'letter-spacing': 0.2 });
    const t1 = txt(g, x, y - 1, room.name, { 'font-size': room.name.length > 14 ? 2.3 : big ? 2.9 : 2.3, 'text-anchor': 'middle', 'font-weight': 700, fill: '#2e2629' });
    const t2 = txt(g, x, y + 2.4, `${a.toFixed(1)} m²`, { 'font-size': big ? 2.4 : 2.0, 'text-anchor': 'middle', fill: '#2e2629' });
    const t3 = txt(g, x, y + 4.8, FLOOR_NAME[room.floor] || '', { 'font-size': 1.7, 'text-anchor': 'middle', fill: '#8f857c' });
    for (const t of [t1, t2, t3]) { t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 0.7); }
  }
  // Massketten: aus den Räumen an der Strassenseite (x) und an der Nordseite (z)
  const top = isDG ? [MAIN] : HOUSE_RECTS, zEnd = isDG ? MAIN.z1 : ANNEX.z1;
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const uniq = (arr) => [...new Set(arr.map((v) => v.toFixed(3)))].map(Number).sort((a, b) => a - b);
  const inner0 = MAIN.z0 + 0.35, innerN = MAIN.x0 + 0.35;
  const rects = L.rooms.flatMap((q) => q.rects);
  const xStops = uniq([MAIN.x0, MAIN.x1, ...rects.filter((q) => near(q.z0, inner0)).flatMap((q) => [q.x0, q.x1])]);
  const zStops = uniq([MAIN.z0, zEnd, ...rects.filter((q) => near(q.x0, innerN)).flatMap((q) => [q.z0, q.z1]).filter((z) => z <= zEnd)]);
  dimChain(g, m, 'z', MAIN.x0, zStops, -8);
  dimChain(g, m, 'z', MAIN.x0, isDG ? [MAIN.z0, MAIN.z1] : [MAIN.z0, MAIN.z1, ANNEX.z1], -15);
  dimChain(g, m, 'x', MAIN.z0, xStops, 8);
  dimChain(g, m, 'x', MAIN.z0, [MAIN.x0, MAIN.x1], 15);
  if (!isDG) dimChain(g, m, 'x', ANNEX.z1, [ANNEX.x0, ANNEX.x1], -8);
  const [sx] = m.p(9, MAIN.z0), [gx] = m.p(9, ANNEX.z1), [, my] = m.p((MAIN.x0 + MAIN.x1) / 2, 0);
  txt(g, sx + 24, my, 'Winikerstrasse (Osten)', { 'font-size': 2.4, 'text-anchor': 'middle', fill: '#8f857c', transform: `rotate(90 ${sx + 24} ${my})` });
  txt(g, gx - 14, my, 'Garten (Westen)', { 'font-size': 2.4, 'text-anchor': 'middle', fill: '#8f857c', transform: `rotate(-90 ${gx - 14} ${my})` });
  northArrow(g, -20, -20, 9);
  const kote = { ug: '−2.70 · lichte Raumhöhe 2.40 m', eg: '±0.00 · lichte Raumhöhe 2.60 m', og: '+2.90 · lichte Raumhöhe 2.50 m',
    dg: `+5.70 · Kniestock 0.90 m, unter dem First ca. ${(ROOF.knee + T40 * (MAIN.z1 - MAIN.z0) / 2).toFixed(2)} m, Dachneigung ${ROOF.pitch}°` }[L.key];
  txt(g, -20, 110, `OK fertig Boden ${kote}`, { 'font-size': 2.3, fill: '#2e2629' });
  return m;
}

function drawStair(g, m, L) {
  const room = L.rooms.find((q) => q.stair || q.void);
  if (!room) return;
  const fw = STAIR.flightW, fe = STAIR.flightE, ld = STAIR.landing, run = 0.25;
  const H = L.key === 'ug' ? -Y_UG : L.key === 'eg' ? Y_OG : Y_DG - Y_OG, rise = H / 16 * 1000;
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
  const cxW = (fw.x0 + fw.x1) / 2, cxE = (fe.x0 + fe.x1) / 2, zt = (ld.z0 + ld.z1) / 2;
  const path = [{ x: cxW, z: fw.z1 - 0.12 }, { x: cxW, z: zt }, { x: cxE, z: zt }, { x: cxE, z: fe.z1 - 0.15 }];
  if (!dashed) {
    el('polyline', { points: pts(m, path), fill: 'none', stroke: '#8a5a3c', 'stroke-width': 0.35 }, g);
    el('circle', { cx: m.p(path[0].x, path[0].z)[0], cy: m.p(path[0].x, path[0].z)[1], r: 0.8, fill: '#8a5a3c' }, g);
    const [ax, ay] = m.p(path[3].x, path[3].z);
    el('path', { d: `M${ax} ${ay - 1.4} L${ax - 2.2} ${ay} L${ax} ${ay + 1.4} Z`, fill: '#8a5a3c' }, g);
  }
  const label = { ug: 'rauf ins EG', eg: 'rauf ins OG · vom UG', og: 'rauf ins DG · vom EG', dg: 'Ankunft vom OG' }[L.key];
  const lx = (ld.x0 + ld.x1) / 2;
  const [tx, ty] = m.p(lx, ld.z0 + 0.3);
  txt(g, tx, ty, label, { 'font-size': 1.9, 'text-anchor': 'middle', fill: '#8a5a3c', 'font-weight': 700, transform: `rotate(-90 ${tx} ${ty})` });
  if (!dashed) { const [ux, uy] = m.p(lx, ld.z0 + 0.95); txt(g, ux, uy, `16 Stg. ${Math.round(rise)}/250`, { 'font-size': 1.6, 'text-anchor': 'middle', fill: '#6b625c', transform: `rotate(-90 ${ux} ${uy})` }); }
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
  {
    // Verkehrsbaulinie parallel zur Strassengrenze B-C, über die Parzelle hinaus
    const [, B, C] = PARCEL_POLY, dx = C.x - B.x, dz = C.z - B.z, l = Math.hypot(dx, dz), u = { x: dx / l, z: dz / l };
    const c = ba.reduce((s, q) => ({ x: s.x + q.x / ba.length, z: s.z + q.z / ba.length }), { x: 0, z: 0 });
    let nrm = { x: -u.z, z: u.x }; if ((c.x - B.x) * nrm.x + (c.z - B.z) * nrm.z < 0) nrm = { x: -nrm.x, z: -nrm.z };
    const o = { x: B.x + nrm.x * ZONE.strasse, z: B.z + nrm.z * ZONE.strasse };
    const bl = [{ x: o.x - u.x * 6, z: o.z - u.z * 6 }, { x: o.x + u.x * (l + 6), z: o.z + u.z * (l + 6) }];
    el('polyline', { points: pts(m, bl), fill: 'none', stroke: '#7fb7dc', 'stroke-width': 0.9, 'stroke-opacity': 0.85 }, g);
  }
  const sq = (q, fill, extra = {}) => el('rect', { ...m.rect(q), fill, stroke: '#8f857c', 'stroke-width': 0.15, ...extra }, g);
  sq(site.parking, '#e3e0da', { 'stroke-dasharray': '1 0.6' }); sq(site.path, '#e3e0da'); sq(site.drive, '#e3e0da');
  for (const q of site.terrace) sq(q, '#efe6d6');
  sq(site.beet, '#d9c7a8');
  for (const q of HOUSE_RECTS) sq(q, '#2e2629', { stroke: '#2e2629' });
  // First und Lukarne
  el('polyline', { points: pts(m, [{ x: MAIN.x0, z: ROOF.zr }, { x: MAIN.x1, z: ROOF.zr }]), stroke: '#fff', 'stroke-width': 0.3, 'stroke-dasharray': '2 0.8 0.5 0.8' }, g);
  const [hx, hy] = m.p((MAIN.x0 + MAIN.x1) / 2, MAIN.z0 + 1.7);
  txt(g, hx, hy - 1, 'EFH', { 'font-size': 3, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 700 });
  txt(g, hx, hy + 2.5, '8.80 x 6.55', { 'font-size': 2.0, 'text-anchor': 'middle', fill: '#fff' });
  const [ex, ey] = m.p(site.probe.x, site.probe.z); el('circle', { cx: ex, cy: ey, r: 1.2, fill: '#2f6f9e' }, g);
  const lab = (x, z, s, size = 2.2, fill = '#2e2629') => { const [px, py] = m.p(x, z); txt(g, px, py, s, { 'font-size': size, 'text-anchor': 'middle', fill }); };
  const pc = { x: (site.parking.x0 + site.parking.x1) / 2, z: (site.parking.z0 + site.parking.z1) / 2 };
  lab(pc.x - 0.4, pc.z, 'Parkplätze'); lab(pc.x + 0.6, pc.z, '2 Autos', 1.8); lab(12.0, 14.6, 'Sitzplatz', 1.8);
  lab(site.probe.x + 1.6, site.probe.z, 'Erdsonde', 1.8); lab(2.8, 18.6, 'Hochbeete', 1.8);
  lab(6.2, 19.5, 'Parzelle B3568', 2.4, '#d2402a'); lab(6.8, 19.5, '382 m²', 2.4, '#d2402a');
  const rm = P(1530, 400); const [rx, ry] = m.p(rm.x, rm.z);
  txt(g, rx, ry, 'Winikerstrasse', { 'font-size': 2.8, 'text-anchor': 'middle', fill: '#6b625c', transform: `rotate(${Math.atan2(1, 0) * 180 / Math.PI} ${rx} ${ry})` });
  const lp = P(1300, 880); const [fx, fy] = m.p(lp.x, lp.z);
  txt(g, fx, fy, 'Fussweg', { 'font-size': 2, 'text-anchor': 'middle', fill: '#6b625c' });
  // Abstände (Lot auf die Grenzen)
  const [pA, pB, pC, pD] = PARCEL_POLY;
  for (const [, p, a, b] of DISTS()) {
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
const DISTS = () => {
  const [pA, pB, pC, pD] = PARCEL_POLY;
  return [['Nord (min. 5.0)', { x: MAIN.x0, z: 12.0 }, pA, pB], ['Strasse (Baulinie ca. 5.9)', { x: 10.5, z: MAIN.z0 }, pB, pC], ['Fussweg (min. 3.5)', { x: MAIN.x1, z: MAIN.z0 }, pC, pD],
    ['Südwest (min. 5.0)', { x: MAIN.x1, z: MAIN.z1 }, pD, pA], ['Südwest Anbau', { x: ANNEX.x1, z: ANNEX.z1 }, pD, pA]];
};
function buildArea() {
  const pts0 = PARCEL_POLY, n = pts0.length, AB = [ZONE.abstand, ZONE.strasse, ZONE.weg, ZONE.abstand];
  let sgn = 0; for (let i = 0; i < n; i++) { const p = pts0[i], q = pts0[(i + 1) % n]; sgn += p.x * q.z - q.x * p.z; }
  const lines = pts0.map((p, i) => {
    const q = pts0[(i + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const nx = (sgn > 0 ? -dz : dz) / l, nz = (sgn > 0 ? dx : -dx) / l, a = AB[i];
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
const [L_UG, , L_OG, L_DG] = levels;
const SHEETS = [
  { key: 'sit', title: 'Situation', scale: '1:200' },
  { key: 'ug', title: 'Untergeschoss', scale: '1:100', L: L_UG },
  { key: 'egA', title: 'Erdgeschoss Variante A', scale: '1:100', L: egVariants.A },
  { key: 'egB', title: 'Erdgeschoss Variante B', scale: '1:100', L: egVariants.B },
  { key: 'og', title: 'Obergeschoss', scale: '1:100', L: L_OG },
  { key: 'dg', title: 'Dachgeschoss', scale: '1:100', L: L_DG },
];
const SUB = { egA: 'Reduit, L-Küche, Tisch für 8', egB: 'Kochinsel, Vorratsschrank, Tisch für 8', dg: 'Eltern-Suite unter dem Satteldach' };
const root = document.getElementById('sheets');
SHEETS.forEach((sh, idx) => {
  const sec = document.createElement('section'); sec.className = 'sheet'; sec.id = sh.key; root.appendChild(sec);
  const svg = el('svg', { viewBox: '0 0 277 190', width: '277mm', height: '190mm', 'font-family': 'Avenir Next, Segoe UI, Helvetica, Arial, sans-serif' }, sec);
  if (sh.key === 'sit') drawSituation(svg); else drawLevel(svg, sh.L);
  const tb = el('g', { transform: 'translate(214 12)' }, svg);
  el('rect', { x: 0, y: 0, width: 63, height: 178, fill: '#fff', stroke: '#2e2629', 'stroke-width': 0.3 }, tb);
  txt(tb, 4, 8, 'EINFAMILIENHAUS', { 'font-size': 2.4, 'font-weight': 700, fill: '#7a5a46', 'letter-spacing': 0.3 });
  txt(tb, 4, 13, 'Winikerstrasse, 8610 Uster', { 'font-size': 2.6, fill: '#2e2629' });
  txt(tb, 4, 17.5, 'Parzelle B3568 · 382 m²', { 'font-size': 2.3, fill: '#6b625c' });
  el('line', { x1: 0, y1: 21, x2: 63, y2: 21, stroke: '#2e2629', 'stroke-width': 0.2 }, tb);
  txt(tb, 4, 28.5, sh.title, { 'font-size': sh.title.length > 18 ? 3.1 : 3.6, 'font-weight': 700, fill: '#2e2629' });
  txt(tb, 4, 33.5, SUB[sh.key] || '', { 'font-size': 2.2, fill: '#2e2629' });
  txt(tb, 4, 37.5, `Massstab ${sh.scale} (A4 quer) · Plan ${idx + 1}/${SHEETS.length}`, { 'font-size': 2.2, fill: '#6b625c' });
  el('line', { x1: 0, y1: 40.5, x2: 63, y2: 40.5, stroke: '#2e2629', 'stroke-width': 0.2 }, tb);
  let y = 47;
  const row = (a, b, bold = false, color = '#2e2629') => {
    txt(tb, 4, y, a, { 'font-size': 2.3, fill: color, 'font-weight': bold ? 700 : 400 });
    txt(tb, 59, y, b, { 'font-size': 2.3, fill: color, 'text-anchor': 'end', 'font-weight': bold ? 700 : 400 });
    y += 4.2;
  };
  const legendBox = (items) => { for (const [c, s, line] of items) { el('rect', { x: 4, y: y - 2.2, width: 4, height: line ? 0.5 : 2.6, fill: c, stroke: line ? 'none' : '#8f857c', 'stroke-width': 0.15 }, tb); txt(tb, 10, y, s, { 'font-size': 2.2, fill: '#2e2629' }); y += 4; } };
  if (sh.key === 'sit') {
    const inner = areaOf(INNER_RECTS);
    row('Grundstück', '382 m²', true); row('Hausgrundfläche', `${areaOf(HOUSE_RECTS).toFixed(1)} m²`); row('Zone', 'W2/40');
    row('Grundabstand', '5.00 m'); row('Baulinie ab Strasse', `ca. ${ZONE.strasse.toFixed(2)} m`); row('Wegabstand', '3.50 m');
    row('Anrechenbar EG + OG', `${(inner * 2).toFixed(1)} m²`); row('Ausnützung', `${(inner * 2 / 382 * 100).toFixed(1)} %`, true);
    y += 1; row('Abstände Haus', '', true);
    for (const [n, p, a, b] of DISTS()) row(n, `${footOn(p, a, b).d.toFixed(2)} m`);
    y += 1;
    legendBox([['#d2402a', 'Parzellengrenze'], ['#7a5a46', 'Baubereich 5.0 m / Baulinie / 3.5 m'], ['#7fb7dc', 'Verkehrsbaulinie'], ['#2e2629', 'Neubau EFH'], ['#d6d1c9', 'Nachbargebäude'], ['#2f6f9e', 'Erdsonde ca. 180 m']]);
  } else {
    const L = sh.L;
    row('Raum', 'Fläche', true);
    for (const r of L.rooms) {
      if (r.void) continue;
      row(r.name, `${roomArea(r).toFixed(1)} m²`, false, r.suite === 'eltern' ? '#8a5a3c' : r.suite === 'kinder' ? '#3f6f8a' : '#2e2629');
    }
    el('line', { x1: 4, y1: y - 2.6, x2: 59, y2: y - 2.6, stroke: '#2e2629', 'stroke-width': 0.15 }, tb);
    row('Total netto', `${net(L).toFixed(1)} m²`, true);
    if (sh.key === 'dg') {
      let a15 = 0; for (const q of DG_INNER) for (let x = q.x0 + 0.025; x < q.x1; x += 0.05) for (let z = q.z0 + 0.025; z < q.z1; z += 0.05) if (dgHeight(z, x) >= 1.5) a15 += 0.0025;
      row('Davon über 1.50 m', `${a15.toFixed(1)} m²`); row('Dachterrasse', `${((ANNEX.x1 - ANNEX.x0) * (ANNEX.z1 - ANNEX.z0)).toFixed(1)} m²`);
    }
    y += 2;
    if (['og', 'dg'].includes(sh.key)) legendBox([['#f4e6da', 'Eltern-Suite'], ['#e0ecf3', 'Kinder']]);
    if (sh.key.startsWith('eg')) legendBox([['#eceae6', 'Platten (Küchenzone)']]);
    legendBox([['#2e2629', 'Aussenwand 35 cm'], ['#6b625c', 'Innenwand 15 cm']]);
    if (sh.key === 'dg') legendBox([['#8a5a3c', 'Lichte Höhe 1.50 m', true]]);
    if (sh.key === 'ug') { txt(tb, 4, y, 'LS = Lichtschacht, WP = Wärmepumpe', { 'font-size': 2.1, fill: '#2e2629' }); y += 4; txt(tb, 4, y, 'WT = Waschturm', { 'font-size': 2.1, fill: '#2e2629' }); y += 4; }
    txt(tb, 4, y, 'Bodenheizung in allen Räumen', { 'font-size': 2.1, fill: '#2e2629' }); y += 4;
  }
  const notes = ['Machbarkeitsstudie, Masse ca.', 'Nicht für die Ausführung.', 'Parzelle gemäss Katasterplan,', 'Abstände gemäss Stadt Uster,', 'Baulinie aus ÖREB-Plan.', 'Stand 16.12.2026'];
  notes.forEach((s, i) => txt(tb, 4, 158 + i * 3.8, s, { 'font-size': 2.1, fill: '#6b625c' }));
});
