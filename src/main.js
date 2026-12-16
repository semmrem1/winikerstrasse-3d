import * as THREE from 'three';
import { OrbitControls } from './../vendor/OrbitControls.js';
import {
  R, PARCEL, PARCEL_POLY, PLAN, P, dirP, NORTH_L, EAST_L, roads, neighbours, neighboursL, ZONE, HOUSE, MAIN, ANNEX, HOUSE_RECTS, INNER_RECTS,
  DG_INNER, CORE, STAIR, SLAB, Y_UG, Y_OG, Y_DG, ROOF, LUKARNE, dgHeight, levels as LEVELS, egVariants, site, facts,
} from './data.js?v=6';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe8ee);
scene.fog = new THREE.Fog(0xdfe8ee, 90, 220);

const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 2;
controls.maxDistance = 110;
controls.zoomToCursor = true;
controls.zoomSpeed = 1.3;

// EG-Variante (A: Reduit und L-Küche, B: Kochinsel), per ?eg=B wählbar
let egVar = new URLSearchParams(location.search).get('eg') === 'B' ? 'B' : 'A';
const [L_UG, , L_OG, L_DG] = LEVELS;
const allLevels = [L_UG, egVariants.A, egVariants.B, L_OG, L_DG];
const curLevels = () => [L_UG, egVariants[egVar], L_OG, L_DG];

// ---------- Kennzahlen aus der Geometrie ----------
const areaOf = (rects) => rects.reduce((s, q) => s + (q.x1 - q.x0) * (q.z1 - q.z0), 0);
const fmtM2 = (a) => `${a.toFixed(1)} m²`;
const chf = (n) => "CHF " + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
const parcelArea = (() => { let a = 0; for (let i = 0; i < PARCEL_POLY.length; i++) { const p = PARCEL_POLY[i], q = PARCEL_POLY[(i + 1) % PARCEL_POLY.length]; a += p.x * q.z - q.x * p.z; } return Math.abs(a) / 2; })();
const innerArea = areaOf(INNER_RECTS);
const anrechenbar = innerArea * 2;   // EG + OG (Vollgeschosse), Innenmass ohne Aussenwände
// DG: Fläche mit lichter Höhe über 1.5 m (Raster 5 cm)
const dg15 = (() => { let a = 0; for (const q of DG_INNER) for (let x = q.x0 + 0.025; x < q.x1; x += 0.05) for (let z = q.z0 + 0.025; z < q.z1; z += 0.05) if (dgHeight(z, x) >= 1.5) a += 0.0025; return a; })();
const dgLimit = parcelArea * ZONE.az / 2;   // § 255 Abs. 2 PBG: Mass pro Vollgeschoss
const roomArea = (room) => (room.void ? 0 : areaOf(room.rects));
const levelNet = (key) => curLevels().find((l) => l.key === key).rooms.reduce((s, q) => s + roomArea(q), 0);
const netLiving = levelNet('eg') + levelNet('og') + levelNet('dg');
const netUG = levelNet('ug');
const zimmer = curLevels().flatMap((l) => l.rooms).reduce((s, q) => s + (q.count || 0), 0);
// Volumen SIA 416 grob: UG bis DG-Boden plus Dachkörper über dem Haupthaus
const T40 = Math.tan(ROOF.pitch * Math.PI / 180), halfW = (MAIN.z1 - MAIN.z0) / 2;
const ridgeY = Y_DG + ROOF.knee + T40 * halfW;   // Unterkante First innen
const volume = areaOf(HOUSE_RECTS) * (Y_DG - (Y_UG - SLAB)) + (MAIN.x1 - MAIN.x0) * ((MAIN.z1 - MAIN.z0) * (ROOF.knee + 0.3) + halfW * T40 * halfW);
const bkpLo = Math.round(volume * 900 / 10000) * 10000, bkpHi = Math.round(volume * 1150 / 10000) * 10000;
const totLo = bkpLo + 80000 + 60000 + 50000 + 20000, totHi = bkpHi + 120000 + 100000 + 100000 + 35000;
const mio = (n) => (n / 1e6).toFixed(2).replace(/0$/, '');
// Abstände Haus - Parzellengrenzen (Lot auf die Kante)
const footOn = (pt, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / (dx * dx + dz * dz);
  const f = { x: a.x + dx * t, z: a.z + dz * t };
  return { d: Math.hypot(pt.x - f.x, pt.z - f.z), f };
};
const [pA, pB, pC, pD] = PARCEL_POLY;
const DIST = [
  { name: 'Nord', min: ZONE.abstand, from: { x: MAIN.x0, z: 12.0 }, ...footOn({ x: MAIN.x0, z: 12.0 }, pA, pB) },
  { name: 'Strasse (Baulinie)', min: ZONE.strasse, from: { x: 10.5, z: MAIN.z0 }, ...footOn({ x: 10.5, z: MAIN.z0 }, pB, pC) },
  { name: 'Fussweg', min: ZONE.weg, from: { x: MAIN.x1, z: MAIN.z0 }, ...footOn({ x: MAIN.x1, z: MAIN.z0 }, pC, pD) },
  { name: 'Südwest', min: ZONE.abstand, from: { x: MAIN.x1, z: MAIN.z1 }, ...footOn({ x: MAIN.x1, z: MAIN.z1 }, pD, pA) },
  { name: 'Südwest Anbau', min: ZONE.abstand, from: { x: ANNEX.x1, z: ANNEX.z1 }, ...footOn({ x: ANNEX.x1, z: ANNEX.z1 }, pD, pA) },
];
const fill = {
  DISTS: DIST.map((d) => `${d.name} ${d.d.toFixed(2)} m`).join(', '),
  AZ_USED: `EG + OG ${fmtM2(anrechenbar)} = AZ ${(anrechenbar / parcelArea * 100).toFixed(1)} %; DG ${fmtM2(dg15)} über 1.50 m, unter ${fmtM2(dgLimit)} und damit nicht anrechenbar`,
  NET_LIVING: `${fmtM2(netLiving)} (EG ${levelNet('eg').toFixed(1)}, OG ${levelNet('og').toFixed(1)}, DG ${levelNet('dg').toFixed(1)})`,
  NET_UG: `${fmtM2(netUG)}, nicht anrechenbar`,
  VOLUME: `ca. ${Math.round(volume / 10) * 10} m³ (SIA 416, grob)`,
  COST_BKP2: `ca. ${chf(bkpLo)} bis ${chf(bkpHi)} (900 bis 1'150/m³)`,
  COST_TOTAL: `ca. CHF ${mio(totLo)} bis ${mio(totHi)} Mio.`,
  HEIGHTS: `Traufe ca. ${(Y_DG + ROOF.knee + 0.3).toFixed(1)} m, First ca. ${(ridgeY + 0.4).toFixed(1)} m über EG-Boden`,
};

// ---------- Licht: Sonne für Uster (47.35° N), Monat wählbar ----------
const hemi = new THREE.HemisphereLight(0xeaf2ff, 0xe6ddd0, 1.2);
const amb = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(hemi, amb);
const sun = new THREE.DirectionalLight(0xfff4e2, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera;
sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 180;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
sun.target.position.set(9, 0, 10);
// Ausrichtung gemäss Katasterplan (Norden oben), Modell entlang der Strasse gedreht
const NORTH = new THREE.Vector3(NORTH_L.x, 0, NORTH_L.z), EAST = new THREE.Vector3(EAST_L.x, 0, EAST_L.z);
const LAT = 47.35 * Math.PI / 180, LON = 8.72;
const MONTHS = [['Januar', 15, -9, 0], ['Februar', 46, -14, 0], ['März', 74, -9, 0], ['April', 105, 0, 1], ['Mai', 135, 4, 1], ['Juni', 166, 0, 1],
  ['Juli', 196, -6, 1], ['August', 227, -4, 1], ['September', 258, 5, 1], ['Oktober', 288, 14, 1], ['November', 319, 15, 0], ['Dezember', 349, 5, 0]];
let DECL = 0, SOLAR_NOON = 0, SUNRISE = 0, SUNSET = 0;
function setMonth(i) {
  const [, n, eot, dst] = MONTHS[i];
  DECL = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + n) / 365);
  SOLAR_NOON = 12 + (15 - LON) * 4 / 60 - eot / 60 + dst;
  const H0 = Math.acos(-Math.tan(LAT) * Math.tan(DECL)) * 12 / Math.PI;
  SUNRISE = SOLAR_NOON - H0; SUNSET = SOLAR_NOON + H0;
}
setMonth(5);
function sunAt(hour) {
  const H = (hour - SOLAR_NOON) * 15 * Math.PI / 180;
  const sinEl = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const el = Math.asin(sinEl), cosEl = Math.cos(el);
  const az = Math.atan2(-Math.sin(H) * Math.cos(DECL) / cosEl, (Math.sin(DECL) - sinEl * Math.sin(LAT)) / (cosEl * Math.cos(LAT)));
  const dir = NORTH.clone().multiplyScalar(Math.cos(az) * cosEl).addScaledVector(EAST, Math.sin(az) * cosEl);
  dir.y = sinEl;
  return { el, az, dir };
}
let sunHour = 15;
const sunLabel = document.getElementById('sunLabel'), sunInfo = document.getElementById('sunInfo');
function applySun() {
  const s = sunAt(sunHour);
  const k = THREE.MathUtils.smoothstep(s.el, 0, 0.3);
  sun.intensity = 2.9 * k;
  sun.color.setHex(0xffb070).lerp(new THREE.Color(0xfff6e8), THREE.MathUtils.smoothstep(s.el, 0.05, 0.6));
  hemi.intensity = 0.5 + 0.6 * k; amb.intensity = 0.3 + 0.45 * k;
  sun.position.copy(sun.target.position).addScaledVector(s.dir.y > 0.02 ? s.dir : s.dir.clone().setY(0.02), 90);
  const azDeg = (s.az * 180 / Math.PI + 360) % 360;
  const comp = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(azDeg / 45) % 8];
  const fmt = (t) => `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.floor((t % 1) * 60)).padStart(2, '0')}`;
  sunLabel.textContent = `${fmt(sunHour)} · ` + (s.el > 0 ? `Sonne ${comp}, ${Math.round(s.el * 180 / Math.PI)}° hoch` : 'Sonne unter dem Horizont');
  sunInfo.textContent = `Sonnenaufgang ${fmt(SUNRISE)}, Untergang ${fmt(SUNSET)}, Höchststand ${Math.round((Math.PI / 2 - LAT + DECL) * 180 / Math.PI)}°`;
}

// ---------- Texturen ----------
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const parkettTex = tex(1024, 512, (g, w, h) => {
  const rows = 8, rh = h / rows, pl = w / 2;
  for (let i = 0; i < rows; i++) {
    const off = rnd() * pl;
    for (let x = -pl + off; x < w; x += pl) {
      const v = 205 + rnd() * 50;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, i * rh, pl, rh);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(90,70,50,${0.04 + rnd() * 0.07})`; g.beginPath();
        const y = i * rh + rnd() * rh; g.moveTo(x, y); g.bezierCurveTo(x + pl * 0.3, y + 3, x + pl * 0.6, y - 3, x + pl, y + 1); g.stroke();
      }
      g.fillStyle = 'rgba(60,45,35,.5)'; g.fillRect(x, i * rh, 1.5, rh);
    }
    g.fillStyle = 'rgba(60,45,35,.45)'; g.fillRect(0, i * rh, w, 1.5);
  }
});
const tileTex = tex(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 500; k++) { const v = 225 + rnd() * 30; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * w, rnd() * h, 6, 6); }
  g.fillStyle = 'rgba(120,120,120,.8)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
});
const speckTex = tex(256, 256, (g, w, h) => {
  g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 3000; k++) { const v = 170 + rnd() * 80; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
});
const grassTex = tex(256, 256, (g, w, h) => {
  g.fillStyle = '#a9bd93'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 5000; k++) {
    const v = rnd(); g.fillStyle = v < 0.5 ? 'rgba(120,150,95,.55)' : 'rgba(190,205,160,.45)';
    g.fillRect(rnd() * w, rnd() * h, 1.5, 3);
  }
});

// ---------- Hilfen ----------
const inRect = (x, z, q) => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1;
const inAny = (x, z, list) => list.some((q) => inRect(x, z, q));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const box = (q, y0, y1, material) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(q.x1 - q.x0, y1 - y0, q.z1 - q.z0), material);
  m.position.set((q.x0 + q.x1) / 2, (y0 + y1) / 2, (q.z0 + q.z1) / 2);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
const part = (g, x0, x1, z0, z1, y0, y1, m) => { const o = box({ x0, x1, z0, z1 }, y0, y1, m); g.add(o); return o; };
function plane(q, material, tx, tz, y) {
  const w = q.x1 - q.x0, d = q.z1 - q.z0;
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + q.x0 + w / 2) / tx, (p.getZ(i) + q.z0 + d / 2) / tz);
  const m = new THREE.Mesh(g, material);
  m.position.set(q.x0 + w / 2, y, q.z0 + d / 2); m.receiveShadow = true;
  return m;
}
// Rechteck minus Aussparungen, als Liste von Rechtecken (für Flächen mit Loch)
function minus(q, hole) {
  const out = [];
  if (hole.z0 > q.z0) out.push(R(q.x0, q.x1, q.z0, hole.z0));
  if (hole.z1 < q.z1) out.push(R(q.x0, q.x1, hole.z1, q.z1));
  if (hole.x0 > q.x0) out.push(R(q.x0, hole.x0, Math.max(q.z0, hole.z0), Math.min(q.z1, hole.z1)));
  if (hole.x1 < q.x1) out.push(R(hole.x1, q.x1, Math.max(q.z0, hole.z0), Math.min(q.z1, hole.z1)));
  return out;
}
const centerOf = (rects) => {
  let a = 0, cx = 0, cz = 0;
  for (const q of rects) { const s = (q.x1 - q.x0) * (q.z1 - q.z0); a += s; cx += s * (q.x0 + q.x1) / 2; cz += s * (q.z0 + q.z1) / 2; }
  return new THREE.Vector3(cx / a, 0, cz / a);
};

// ---------- Materialien ----------
const M = {
  parkett: mat(0xd9bf99, { map: parkettTex, roughness: 0.55 }),
  platten: mat(0xd8d2c8, { map: tileTex, roughness: 0.35 }),
  nass: mat(0xeceae6, { map: tileTex, roughness: 0.3 }),
  beton: mat(0xc9c6c0, { map: speckTex, roughness: 0.8 }),
};
const facadeMat = mat(0xece6dc);
const ugWallMat = mat(0xbdb9b2, { map: speckTex });
const innerWallMat = mat(0xf6f3ee);
const capMat = mat(0x4a3a33);
const slabMat = mat(0xd9d4cc);
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbfdcea, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false });
const frameMat = mat(0x3a3634, { roughness: 0.5 });
const white = mat(0xfafafa, { roughness: 0.2 });
const steel = mat(0xb8bcc0, { roughness: 0.3, metalness: 0.7 });
const dark = mat(0x2a2c2e, { roughness: 0.4 });
const wood = mat(0xb39468, { roughness: 0.6 });
const oak = mat(0xa9824f, { roughness: 0.6 });
const fabric = mat(0x8f8478);
const fabricLight = mat(0xe7e0d2);
const front = mat(0xe9e4da, { roughness: 0.5 });
const stone = mat(0x55524e, { roughness: 0.3 });
const concrete = mat(0xb7b3ac, { map: speckTex });

// ---------- Umgebung (Katasterplan B3568) ----------
const siteG = new THREE.Group(); scene.add(siteG);
const V = (p) => (Array.isArray(p) ? P(p[0], p[1]) : p);   // Plan-Pixel oder lokaler Punkt
// Polygonfläche (lokale Punkte {x,z}), flach oder als Platte mit Dicke
function polyMesh(pts, y, material, t = 0, holes = []) {
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p.x, -p.z))));
  const g = t > 0 ? new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material); m.position.y = y; m.receiveShadow = true; m.castShadow = t > 0.2;
  return m;
}
// Band zwischen zwei Linien (Plan-Pixel), z. B. Trottoir oder Fahrbahn
const bandPts = (l1, l2) => [...l1.map(V), ...l2.map(V).reverse()];
// Linie nach beiden Seiten verlängern (in Metern)
function extend(line, a, b) {
  const p = line.map(V), n = p.length;
  const d0 = { x: p[0].x - p[1].x, z: p[0].z - p[1].z }, l0 = Math.hypot(d0.x, d0.z);
  const d1 = { x: p[n - 1].x - p[n - 2].x, z: p[n - 1].z - p[n - 2].z }, l1 = Math.hypot(d1.x, d1.z);
  return [{ x: p[0].x + d0.x / l0 * a, z: p[0].z + d0.z / l0 * a }, ...p, { x: p[n - 1].x + d1.x / l1 * b, z: p[n - 1].z + d1.z / l1 * b }];
}
// Quader entlang einer Strecke (Hecke, Mauer, Linie)
function segBox(p0, p1, w, y0, y1, material, g = siteG) {
  const dx = p1.x - p0.x, dz = p1.z - p0.z, L = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, y1 - y0, w), material);
  m.position.set((p0.x + p1.x) / 2, (y0 + y1) / 2, (p0.z + p1.z) / 2);
  m.rotation.y = -Math.atan2(dz, dx); m.castShadow = m.receiveShadow = true; g.add(m);
  return m;
}
const houseHole = [{ x: MAIN.x0, z: MAIN.z0 }, { x: MAIN.x1, z: MAIN.z0 }, { x: MAIN.x1, z: MAIN.z1 }, { x: ANNEX.x1, z: MAIN.z1 }, { x: ANNEX.x1, z: ANNEX.z1 }, { x: ANNEX.x0, z: ANNEX.z1 }];
// Umgebung: Wiese der Nachbarn, Parzelle mit Rasen
const grassTexN = grassTex.clone(); grassTexN.repeat.set(0.35, 0.35); grassTexN.needsUpdate = true;
const outside = mat(0xc9d2b8, { map: grassTexN, roughness: 1 });
siteG.add(polyMesh([{ x: -90, z: -90 }, { x: 110, z: -90 }, { x: 110, z: 110 }, { x: -90, z: 110 }], -0.04, outside, 0, [houseHole]));
const grassTexP = grassTex.clone(); grassTexP.repeat.set(0.4, 0.4); grassTexP.needsUpdate = true;
const lawnMat = mat(0xffffff, { map: grassTexP, roughness: 1 });
siteG.add(polyMesh(PARCEL_POLY, 0, lawnMat, 0, [houseHole]));
// Baugrube unter dem Haus (sichtbar beim Untergeschoss)
for (const q of HOUSE_RECTS) siteG.add(plane(q, mat(0x7d6c5c), 1, 1, Y_UG - SLAB - 0.02));

// Winikerstrasse: Trottoir auf der Parzellenseite (1.3 m), Fahrbahn, Fussweg im Süden
const asphalt = mat(0x6f7174, { roughness: 0.95 });
const walkMat = mat(0xc4c0b8, { map: speckTex });
const eW = extend(roads.edgeW, 80, 50), cb = extend(roads.curb, 80, 50), eE = extend(roads.edgeE, 80, 50);
siteG.add(polyMesh([...eW, ...cb.slice().reverse()], 0, walkMat, 0.08));
siteG.add(polyMesh([...cb, ...eE.slice().reverse()], -0.02, asphalt));
for (let i = 0; i < cb.length - 1; i++) segBox(cb[i], cb[i + 1], 0.14, -0.02, 0.11, mat(0xb9b5ad));
siteG.add(polyMesh(roads.lane.map(V), 0.005, mat(0xbab4a6, { map: speckTex }), 0.03));
// Gegenüber: Gartenmauer/Hecke entlang der Ostkante, Zone-30-Markierung
for (let i = 0; i < eE.length - 1; i++) segBox(eE[i], eE[i + 1], 0.25, 0, 0.6, mat(0xd8d2c6));
{
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#f4f4f0'; g.font = 'bold 120px Helvetica, Arial, sans-serif'; g.textAlign = 'center';
  g.fillText('ZONE', 256, 110); g.font = 'bold 130px Helvetica, Arial, sans-serif'; g.fillText('30', 256, 240);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  const p = P(1324, 8);
  m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(p.x, -0.005, p.z); siteG.add(m);
}
// Kandelaber am Trottoir bei Grenzpunkt C
{
  const c = V(PLAN.C), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5, 10), mat(0x55585b, { metalness: 0.5 }));
  pole.position.set(c.x - 0.6, 2.5, c.z - 0.65); pole.castShadow = true; siteG.add(pole);
  const lamp = box(R(c.x - 0.85, c.x - 0.35, c.z - 0.8, c.z - 0.5), 4.9, 5.05, mat(0x3c3f42)); siteG.add(lamp);
}

// Nachbarhäuser mit Satteldach, Walmdach oder Flachdach
const roofTile = (color) => mat(color, { roughness: 0.75 });
function nHouse({ o, ex, Wd, D, eave, roof, ridge, wall, roofC, pv, shutters, name }) {
  const g = new THREE.Group();
  const wm = mat(wall), rm = roofTile(roofC), win = mat(0x56616b, { roughness: 0.2, metalness: 0.2 });
  g.add(box(R(0, Wd, 0, D), 0, eave, wm));
  // Fenster und Läden auf allen Fassaden, zwei Geschosse
  for (const yy of [0.9, 3.7]) {
    for (const [len, face] of [[Wd, 'n'], [Wd, 's'], [D, 'w'], [D, 'e']]) {
      const n = Math.max(1, Math.floor((len - 1.5) / 2.6));
      for (let k = 0; k < n; k++) {
        const a = (len - (n - 1) * 2.6) / 2 + k * 2.6;
        const q = face === 'n' ? R(a - 0.55, a + 0.55, -0.04, 0.02) : face === 's' ? R(a - 0.55, a + 0.55, D - 0.02, D + 0.04)
          : face === 'w' ? R(-0.04, 0.02, a - 0.55, a + 0.55) : R(Wd - 0.02, Wd + 0.04, a - 0.55, a + 0.55);
        const m = box(q, yy, yy + 1.4, win); m.castShadow = false; g.add(m);
        if (shutters) {
          const sm = mat(shutters);
          const qs = face === 'n' || face === 's' ? [R(q.x0 - 0.5, q.x0, q.z0 - 0.01, q.z1 + 0.01), R(q.x1, q.x1 + 0.5, q.z0 - 0.01, q.z1 + 0.01)]
            : [R(q.x0 - 0.01, q.x1 + 0.01, q.z0 - 0.5, q.z0), R(q.x0 - 0.01, q.x1 + 0.01, q.z1, q.z1 + 0.5)];
          for (const r of qs) { const sh = box(r, yy, yy + 1.4, sm); sh.castShadow = false; g.add(sh); }
        }
      }
    }
  }
  const ov = 0.6;
  if (roof === 'flat') {
    g.add(box(R(-0.1, Wd + 0.1, -0.1, D + 0.1), eave, eave + 0.4, wm));
    g.add(box(R(0.3, Wd - 0.3, 0.3, D - 0.3), eave + 0.1, eave + 0.3, rm));
  } else if (roof === 'gable') {
    // ridge 'w': First entlang der Breite (x), 'd': entlang der Tiefe (z)
    const along = ridge === 'w', span = along ? D : Wd, len = along ? Wd : D, rh = span * 0.42;
    const shp = new THREE.Shape([new THREE.Vector2(ov, 0), new THREE.Vector2(-(span + ov), 0), new THREE.Vector2(-span / 2, rh)]);
    const geo = new THREE.ExtrudeGeometry(shp, { depth: len + 2 * ov, bevelEnabled: false });
    geo.rotateY(Math.PI / 2); geo.translate(-ov, eave, 0);
    const m = new THREE.Mesh(geo, [wm, rm]); m.castShadow = m.receiveShadow = true;
    const rg = new THREE.Group(); rg.add(m);
    if (pv) {
      const pvm = mat(0x1b2438, { roughness: 0.25, metalness: 0.4 }), slope = Math.atan2(rh, span / 2);
      const pan = new THREE.Mesh(new THREE.BoxGeometry(len * 0.55, 0.05, span * 0.34), pvm);
      pan.rotation.x = -slope; pan.position.set(len * 0.5, eave + rh * 0.5 + 0.12, span * 0.25);
      rg.add(pan);
    }
    if (!along) { rg.rotation.y = -Math.PI / 2; rg.position.set(Wd, 0, 0); }
    g.add(rg);
  } else {
    // Walmdach
    const x0 = -ov, x1 = Wd + ov, z0 = -ov, z1 = D + ov, h = Math.min(Wd, D) * 0.42;
    const r0 = Wd >= D ? [x0 + (z1 - z0) / 2, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + (x1 - x0) / 2];
    const r1 = Wd >= D ? [x1 - (z1 - z0) / 2, (z0 + z1) / 2] : [(x0 + x1) / 2, z1 - (x1 - x0) / 2];
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, eave, z));
    const a = new THREE.Vector3(r0[0], eave + h, r0[1]), b = new THREE.Vector3(r1[0], eave + h, r1[1]);
    const tris = Wd >= D
      ? [[c[0], a, b], [c[0], b, c[1]], [c[1], b, c[2]], [c[2], b, a], [c[2], a, c[3]], [c[3], a, c[0]]]
      : [[c[0], a, c[1]], [c[1], a, b], [c[1], b, c[2]], [c[2], b, c[3]], [c[3], b, a], [c[3], a, c[0]]];
    const pos = [];
    for (const t of tris) for (const v of t) pos.push(v.x, v.y, v.z);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: roofC, roughness: 0.75, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; g.add(m);
  }
  g.position.set(o.x, 0, o.z); g.rotation.y = Math.atan2(-ex.z, ex.x);
  siteG.add(g);
  if (name) {
    const cx = o.x + ex.x * Wd / 2 - ex.z * D / 2, cz = o.z + ex.z * Wd / 2 + ex.x * D / 2;
    neighbourLabels.push([[cx, eave + 4.5, cz], `<b>${name}</b>`]);
  }
}
const neighbourLabels = [];
for (const n of neighbours) {
  let p0 = V(n.p0), p1 = V(n.p1);
  const d = dirP(n.dirPx[0], n.dirPx[1]);
  let ex = { x: p1.x - p0.x, z: p1.z - p0.z }; const Wd = Math.hypot(ex.x, ex.z); ex = { x: ex.x / Wd, z: ex.z / Wd };
  // lokale z-Achse der Gruppe = (-ex.z, ex.x); muss in Tiefenrichtung zeigen
  if (-ex.z * d.x + ex.x * d.z < 0) { [p0, p1] = [p1, p0]; ex = { x: -ex.x, z: -ex.z }; }
  nHouse({ ...n, o: p0, ex, Wd, D: n.d });
}
for (const n of neighboursL) nHouse({ ...n, o: { x: n.q.x0, z: n.q.z0 }, ex: { x: 1, z: 0 }, Wd: n.q.x1 - n.q.x0, D: n.q.z1 - n.q.z0 });
// Vorplätze und Zufahrten der Nachbarn
const pavN = mat(0xcfc8bb, { map: tileTex, roughness: 0.85 });
siteG.add(plane(R(-14.4, -3.6, 0.3, 5.6), pavN, 0.5, 0.5, 0.01));
siteG.add(plane(R(21.0, 26.5, 0.3, 8.5), pavN, 0.5, 0.5, 0.01));
siteG.add(plane(R(-26, -18, 0.3, 4.4), pavN, 0.5, 0.5, 0.01));

// Parzellengrenze: Linie und Grenzpunkte, Hecken der Nachbarn
const lineMat = new THREE.MeshBasicMaterial({ color: 0xd2402a });
const boundary = new THREE.Group(); siteG.add(boundary);
for (let i = 0; i < 4; i++) {
  const a = PARCEL_POLY[i], b = PARCEL_POLY[(i + 1) % 4];
  const m = segBox(a, b, 0.09, 0.07, 0.13, lineMat, boundary); m.castShadow = false;
  boundary.add(box(R(a.x - 0.07, a.x + 0.07, a.z - 0.07, a.z + 0.07), 0, 0.6, mat(0xd84b2a)));
}
const hedge = mat(0x56744f, { flatShading: true });
{
  const [A, B, C, D] = PARCEL_POLY;
  const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
  const out = (p, q, d) => { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); return { x: -dz / l * d, z: dx / l * d }; };
  // Hecke auf der Nachbarseite von A-B (ab 6 m von der Strasse) und D-A
  const o1 = out(A, B, -0.45), p0 = lerp(B, A, 0.24), p1 = lerp(B, A, 0.98);
  segBox({ x: p0.x + o1.x, z: p0.z + o1.z }, { x: p1.x + o1.x, z: p1.z + o1.z }, 0.7, 0, 1.8, hedge);
  const o2 = out(D, A, -0.45);
  segBox({ x: D.x + o2.x, z: D.z + o2.z }, { x: A.x + o2.x, z: A.z + o2.z }, 0.7, 0, 1.6, hedge);
  // Zaun entlang des Fusswegs C-D
  const o3 = out(C, D, -0.15), q0 = lerp(C, D, 0.05);
  segBox({ x: q0.x + o3.x, z: q0.z + o3.z }, { x: D.x + o3.x, z: D.z + o3.z }, 0.04, 0, 1.0, mat(0xb4b0a8, { metalness: 0.2 }));
}
// Baubereich: Grenzabstand rundum nach innen versetzt (gestrichelt)
const zoneG = new THREE.Group(); siteG.add(zoneG);
const buildArea = (() => {
  const pts = PARCEL_POLY, n = pts.length, AB = [ZONE.abstand, ZONE.strasse, ZONE.weg, ZONE.abstand];
  let sgn = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; sgn += p.x * q.z - q.x * p.z; }
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const nx = (sgn > 0 ? -dz : dz) / l, nz = (sgn > 0 ? dx : -dx) / l, a = AB[i];
    return { p: { x: p.x + nx * a, z: p.z + nz * a }, d: { x: dx / l, z: dz / l } };
  });
  return lines.map((L1, i) => {
    const L0 = lines[(i + n - 1) % n];
    const den = L0.d.x * L1.d.z - L0.d.z * L1.d.x;
    const t = ((L1.p.x - L0.p.x) * L1.d.z - (L1.p.z - L0.p.z) * L1.d.x) / den;
    return { x: L0.p.x + L0.d.x * t, z: L0.p.z + L0.d.z * t };
  });
})();
{
  const dm = new THREE.MeshBasicMaterial({ color: 0x7a5a46 });
  for (let i = 0; i < buildArea.length; i++) {
    const p = buildArea[i], q = buildArea[(i + 1) % buildArea.length], L = Math.hypot(q.x - p.x, q.z - p.z);
    for (let s = 0; s < L; s += 0.6) {
      const e = Math.min(L, s + 0.35);
      const m = segBox({ x: p.x + (q.x - p.x) * s / L, z: p.z + (q.z - p.z) * s / L }, { x: p.x + (q.x - p.x) * e / L, z: p.z + (q.z - p.z) * e / L }, 0.06, 0.04, 0.06, dm, zoneG);
      m.castShadow = false;
    }
  }
}

// Verkehrsbaulinie Winikerstrasse: parallel zur Strassengrenze B-C, über die Parzelle hinaus verlängert (wie im ÖREB-Plan)
const baulinie = (() => {
  const [, B, C] = PARCEL_POLY, dx = C.x - B.x, dz = C.z - B.z, l = Math.hypot(dx, dz), u = { x: dx / l, z: dz / l };
  const c = buildArea.reduce((s, p) => ({ x: s.x + p.x / buildArea.length, z: s.z + p.z / buildArea.length }), { x: 0, z: 0 });
  let nrm = { x: -u.z, z: u.x }; if ((c.x - B.x) * nrm.x + (c.z - B.z) * nrm.z < 0) nrm = { x: -nrm.x, z: -nrm.z };
  const o = { x: B.x + nrm.x * ZONE.strasse, z: B.z + nrm.z * ZONE.strasse };
  return [{ x: o.x - u.x * 14, z: o.z - u.z * 14 }, { x: o.x + u.x * (l + 14), z: o.z + u.z * (l + 14) }];
})();
{
  const bm = new THREE.MeshBasicMaterial({ color: 0x7fb7dc, transparent: true, opacity: 0.85 });
  const m = segBox(baulinie[0], baulinie[1], 0.45, 0.035, 0.03, bm, zoneG); m.castShadow = false;
}

// Parkierung: 2 offene Parkplätze im Süden beim Fussweg (vor der Baulinie, ohne Dach), Zugang zur Haustür
const paving = mat(0xd3cec4, { map: tileTex, roughness: 0.8 });
siteG.add(plane(site.parking, mat(0xa9a59d, { map: speckTex }), 1, 1, 0.02));
siteG.add(box(R((site.parking.x0 + site.parking.x1) / 2 - 0.06, (site.parking.x0 + site.parking.x1) / 2 + 0.06, site.parking.z0, site.parking.z1), 0.02, 0.035, mat(0xf0f0f0)));
siteG.add(plane(site.path, paving, 0.6, 0.4, 0.025));
siteG.add(plane(site.drive, paving, 0.6, 0.4, 0.025));
siteG.add(plane(R(site.path.x0, site.path.x1, 0.0, 0.2), paving, 0.6, 0.4, 0.025));
{
  const p = site.parking;
  // zwei Autos, Front zur Strasse
  const car = (cx, color) => {
    const body = mat(color, { roughness: 0.35, metalness: 0.3 }), z0 = p.z0 + 0.35;
    part(siteG, cx - 0.9, cx + 0.9, z0, z0 + 4.25, 0.3, 0.95, body);
    part(siteG, cx - 0.8, cx + 0.8, z0 + 0.95, z0 + 3.1, 0.95, 1.45, mat(0x2a3036, { roughness: 0.1 }));
    for (const z of [z0 + 0.7, z0 + 3.5]) for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18), dark);
      w.rotation.z = Math.PI / 2; w.position.set(cx + s * 0.82, 0.33, z); w.castShadow = true; siteG.add(w);
    }
  };
  const mx = (p.x0 + p.x1) / 2;
  car(mx - 1.2, 0x8a9399); car(mx + 1.2, 0x31475e);
}
// Sitzplatz im Südwesten, Lichtschächte, Gartenmöbel, Hochbeete, Erdsonde, Bäume
for (const q of site.terrace) siteG.add(plane(q, mat(0xd5c8b0, { map: tileTex, roughness: 0.8 }), 0.6, 0.6, 0.03));
{
  const grate = mat(0x4b4f52, { metalness: 0.6, roughness: 0.4 }), t = 0.15, y0 = Y_UG + 0.9, y1 = 0.05, d = 0.9;
  for (const [f, a0, a1, at, mode] of L_UG.windows) {
    if (mode !== 'ls') continue;
    if (f === 's' || f === 'n') {
      const z0 = f === 's' ? at : at - d, z1 = f === 's' ? at + d : at;
      const zf = f === 's' ? [z1, z1 + t] : [z0 - t, z0];
      part(siteG, a0 - t, a1 + t, zf[0], zf[1], y0, y1, concrete);
      part(siteG, a0 - t, a0, z0, z1, y0, y1, concrete); part(siteG, a1, a1 + t, z0, z1, y0, y1, concrete);
      for (let x = a0; x < a1 - 0.01; x += 0.1) part(siteG, x, x + 0.03, z0, z1, 0.02, 0.05, grate);
    } else {
      const x0 = f === 'e' ? at : at - d, x1 = f === 'e' ? at + d : at;
      const xf = f === 'e' ? [x1, x1 + t] : [x0 - t, x0];
      part(siteG, xf[0], xf[1], a0 - t, a1 + t, y0, y1, concrete);
      part(siteG, x0, x1, a0 - t, a0, y0, y1, concrete); part(siteG, x0, x1, a1, a1 + t, y0, y1, concrete);
      for (let z = a0; z < a1 - 0.01; z += 0.1) part(siteG, x0, x1, z, z + 0.03, 0.02, 0.05, grate);
    }
  }
}
const gardenFurn = new THREE.Group(); siteG.add(gardenFurn);
{
  const teak = mat(0xb98d5c, { roughness: 0.75 });
  // Gartentisch mit 6 Stühlen auf dem Sitzplatz vor der Essküche
  const tq = R(10.9, 12.9, 13.9, 14.85);
  part(gardenFurn, tq.x0, tq.x1, tq.z0, tq.z1, 0.71, 0.75, teak);
  for (const [x, z] of [[tq.x0 + 0.1, tq.z0 + 0.05], [tq.x1 - 0.16, tq.z0 + 0.05], [tq.x0 + 0.1, tq.z1 - 0.11], [tq.x1 - 0.16, tq.z1 - 0.11]]) part(gardenFurn, x, x + 0.06, z, z + 0.06, 0, 0.71, teak);
  for (const x of [11.25, 11.9, 12.55]) {
    part(gardenFurn, x - 0.22, x + 0.22, 13.3, 13.74, 0.42, 0.46, teak); part(gardenFurn, x - 0.22, x + 0.22, 13.3, 13.35, 0.46, 0.86, teak);
    part(gardenFurn, x - 0.22, x + 0.22, 15.01, 15.45, 0.42, 0.46, teak); part(gardenFurn, x - 0.22, x + 0.22, 15.4, 15.45, 0.46, 0.86, teak);
  }
  // Lounge vor dem Wohnzimmer
  part(gardenFurn, 5.4, 7.6, 16.3, 17.15, 0, 0.42, fabricLight);
  part(gardenFurn, 5.4, 7.6, 17.05, 17.25, 0.42, 0.8, fabricLight);
  part(gardenFurn, 6.0, 7.0, 15.4, 15.9, 0, 0.35, teak);
  // Sonnenschirm
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8), steel); pole.position.set(13.3, 1.2, 15.4);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.45, 8, 1, true), mat(0xe9e2d3, { side: THREE.DoubleSide }));
  shade.position.set(13.3, 2.35, 15.4); shade.castShadow = true; gardenFurn.add(pole, shade);
  // Hochbeete
  const b = site.beet;
  for (let i = 0; i < 2; i++) {
    const x0 = b.x0 + i * 1.7;
    part(gardenFurn, x0, x0 + 1.2, b.z0, b.z1, 0, 0.6, wood);
    part(gardenFurn, x0 + 0.06, x0 + 1.14, b.z0 + 0.06, b.z1 - 0.06, 0.6, 0.66, mat(0x5b4636));
    for (let k = 0; k < 6; k++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(0x6d9a55, { flatShading: true }));
      p.position.set(x0 + 0.3 + (k % 2) * 0.6, 0.78, b.z0 + 0.4 + Math.floor(k / 2) * 1.2); p.castShadow = true; gardenFurn.add(p);
    }
  }
}
// Erdsonde: Schachtdeckel und Leitung zur Technik (schematisch)
{
  const pr = site.probe, lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 24), mat(0x6b6e70, { metalness: 0.5, roughness: 0.4 }));
  lid.position.set(pr.x, 0.03, pr.z); siteG.add(lid);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 8), mat(0x2f6f9e));
  pipe.position.set(pr.x, -3.0, pr.z); siteG.add(pipe);
}
const tree = (x, z, s = 1, color = 0x6f9163) => {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.8 * s, 8), mat(0x6e5a48));
  trunk.position.y = 0.9 * s;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 * s, 1), mat(color, { flatShading: true }));
  crown.position.y = 2.6 * s;
  trunk.castShadow = crown.castShadow = true;
  g.add(trunk, crown); g.position.set(x, 0, z); return g;
};
[[2.0, 16.0, 0.9, 0x7d9a6b], [16.4, 11.0, 0.8, 0x8a9f74], [2.0, 8.0, 0.7, 0x6f9163], [-2.0, 19.5, 1.6, 0x5f8a4f], [-6.5, 24, 1.3], [-1.5, 28, 1.2, 0x6c8f5c],
  [8, 31, 1.1], [20.5, 19.5, 1.2], [23.5, 25, 1.0, 0xd9a6c0], [27, -14, 1.1, 0xd9a6c0], [12, -16, 1.3], [-4, -15, 1.0], [-30, 16, 1.3], [44, -2, 1.2], [18, 36, 1.4]]
  .forEach(([x, z, s, c]) => siteG.add(tree(x, z, s, c)));

// ---------- Geschosse ----------
const CELL = 0.05;
const levelGroups = [];      // pro Geschoss bzw. EG-Variante: { group, furn, level }
const roomMats = {};         // Raum-ID -> Materialien (EG-Varianten teilen sich IDs)
const pickTargets = [];

// Fensteröffnung in der Aussenwand: Fassade, Bereich entlang der Fassade, Lage der Aussenflucht
function winRect(face, a0, a1, at) {
  if (face === 's') return R(a0, a1, at - 0.35, at);
  if (face === 'n') return R(a0, a1, at, at + 0.35);
  if (face === 'w') return R(at, at + 0.35, a0, a1);
  return R(at - 0.35, at, a0, a1);
}
const capOf = (m) => [m, m, capMat, m, m, m];

function buildLevel(L) {
  const group = new THREE.Group(); group.name = L.key + (L.variant || '');
  const furn = new THREE.Group(); group.add(furn);
  const y = L.y, h = L.h, isUG = L.key === 'ug', isDG = L.key === 'dg';
  const houseR = isDG ? [MAIN] : HOUSE_RECTS, innerR = isDG ? DG_INNER : INNER_RECTS;
  const bb = isDG ? MAIN : HOUSE;
  // lichte Höhe an einer Stelle (im DG durch das Dach begrenzt)
  const hAt = (x, z) => (L.roofed ? Math.min(h, dgHeight(z, x)) : h);
  // Wandstück von y0 (relativ) bis unter Decke bzw. Dach; im DG in Streifen entlang z
  const column = (q, y0, m) => {
    if (!L.roofed) { if (h > y0) group.add(box(q, y + y0, y + h, m)); return; }
    // an den Lukarnenkanten teilen, dann in Streifen entlang z
    const xs = [q.x0, ...[LUKARNE.x0, LUKARNE.x1].filter((x) => x > q.x0 + 0.01 && x < q.x1 - 0.01), q.x1];
    const n = Math.max(1, Math.ceil((q.z1 - q.z0) / 0.2));
    for (let i = 0; i < xs.length - 1; i++) {
      const xa = xs[i] + 0.01, xb = xs[i + 1] - 0.01;
      for (let k = 0; k < n; k++) {
        const za = q.z0 + (q.z1 - q.z0) * k / n, zb = q.z0 + (q.z1 - q.z0) * (k + 1) / n;
        const top = Math.max(hAt(xa, za), hAt(xa, zb), hAt(xb, za), hAt(xb, zb));
        if (top > y0 + 0.01) group.add(box(R(xs[i], xs[i + 1], za, zb), y + y0, y + top, m));
      }
    }
  };
  const allRooms = L.rooms.flatMap((q) => q.rects);
  const wins = L.windows.map(([f, a0, a1, at, mode]) => ({ f, a0, a1, mode, q: winRect(f, a0, a1, at) }));
  const door = L.door ? winRect(...L.door) : null;
  const stair = L.rooms.find((q) => q.stair || q.void);
  // Bodenplatte mit Treppenauge (UG ohne)
  const slabRects = isUG ? HOUSE_RECTS : [...minus(MAIN, CORE), ANNEX];
  for (const q of slabRects) group.add(box(q, y - SLAB, y, slabMat));
  // Böden der Räume, Plattenzonen darüber
  const tex = (f) => (f === 'parkett' ? [4.6, 2.2] : f === 'beton' ? [3, 3] : [0.6, 0.6]);
  for (const room of L.rooms) {
    if (room.void) continue;
    const m = M[room.floor].clone(); (roomMats[room.id] = roomMats[room.id] || []).push(m);
    const [tx, tz] = tex(room.floor);
    for (const q of room.rects) {
      const p = plane(q, m, tx, tz, y + 0.015);
      p.userData = { room: room.id, level: L.key, variant: L.variant }; group.add(p); pickTargets.push(p);
    }
  }
  for (const q of L.tiles || []) group.add(plane(q, M.platten, 0.6, 0.6, y + 0.02));
  // Wände aus einem 5-cm-Raster
  const typeAt = (x, z) => {
    if (!inAny(x, z, houseR)) return 0;
    if (inAny(x, z, allRooms) || inAny(x, z, L.openings)) return 0;
    if (wins.some((w) => inRect(x, z, w.q))) return 3;
    if (door && inRect(x, z, door)) return 3;
    return inAny(x, z, innerR) ? 2 : 1;
  };
  const nx = Math.round((bb.x1 - bb.x0) / CELL), nz = Math.round((bb.z1 - bb.z0) / CELL);
  const cellType = (i, j) => typeAt(bb.x0 + (i + 0.5) * CELL, bb.z0 + (j + 0.5) * CELL);
  const runs = []; let open = new Map();
  for (let j = 0; j <= nz; j++) {
    const next = new Map();
    if (j < nz) {
      let i = 0;
      while (i < nx) {
        const t = cellType(i, j);
        if (!t || t === 3) { i++; continue; }
        let k = i; while (k < nx && cellType(k, j) === t) k++;
        const key = `${i}:${k}:${t}`, prev = open.get(key);
        if (prev) { prev.j1 = j + 1; next.set(key, prev); open.delete(key); } else next.set(key, { i0: i, i1: k, j0: j, j1: j + 1, t });
        i = k;
      }
    }
    for (const v of open.values()) runs.push(v);
    open = next;
  }
  const extMat = isUG ? ugWallMat : facadeMat;
  for (const q of runs) {
    const r = R(bb.x0 + q.i0 * CELL, bb.x0 + q.i1 * CELL, bb.z0 + q.j0 * CELL, bb.z0 + q.j1 * CELL);
    column(r, 0, L.roofed && q.t === 1 ? extMat : capOf(q.t === 1 ? extMat : innerWallMat));
  }
  // Fenster und Türen: Brüstung, Sturz, Glas, Rahmen
  for (const w of wins) {
    const q = w.q, alongX = w.f === 's' || w.f === 'n';
    let sill = 0.9, top = h - 0.25;
    if (w.mode === 'ls') { sill = h - 0.95; top = h - 0.15; }
    if (w.mode === 'full') sill = 0;
    if (w.mode === 'door') { sill = 0; top = 2.2; }
    if (w.mode === 'gable') {
      sill = 0.45;
      const lo = Math.min(hAt(q.x0, q.z0), hAt(q.x1, q.z1), hAt(q.x0, q.z1), hAt(q.x1, q.z0));
      top = Math.min(2.3, lo - 0.15);
    }
    if (sill > 0) group.add(box(q, y, y + sill, capOf(extMat)));
    column(q, top, capOf(extMat));
    const mid = alongX ? (q.z0 + q.z1) / 2 : (q.x0 + q.x1) / 2;
    const thin = alongX ? R(q.x0, q.x1, mid - 0.02, mid + 0.02) : R(mid - 0.02, mid + 0.02, q.z0, q.z1);
    const g = box(thin, y + sill, y + top, glassMat); g.castShadow = false; g.receiveShadow = false; group.add(g);
    const fr = alongX ? R(q.x0, q.x1, mid - 0.04, mid + 0.04) : R(mid - 0.04, mid + 0.04, q.z0, q.z1);
    group.add(box(fr, y + sill, y + sill + 0.05, frameMat), box(fr, y + top - 0.05, y + top, frameMat));
    const len = w.a1 - w.a0, n = Math.max(2, Math.round(len / 1.3) + 1);
    for (let k = 0; k < n; k++) {
      const a = w.a0 + (len - 0.05) * k / (n - 1);
      const post = alongX ? R(a, a + 0.05, mid - 0.04, mid + 0.04) : R(mid - 0.04, mid + 0.04, a, a + 0.05);
      group.add(box(post, y + sill, y + top, frameMat));
    }
  }
  if (door) {
    group.add(box(door, y + 2.2, y + h, capOf(extMat)));
    const mid = (door.z0 + door.z1) / 2;
    group.add(box(R(door.x0 + 0.05, door.x1 - 0.05, mid - 0.03, mid + 0.03), y, y + 2.2, mat(0x5b4636, { roughness: 0.5 })));
    group.add(box(R(door.x0 - 0.7, door.x1 + 0.7, MAIN.z0 - 1.3, MAIN.z0), y + 2.45, y + 2.6, mat(0xdcd6cc)));
  }
  // U-Treppe: 16 Steigungen, 2 Läufe à 7 Auftritte (25 cm) plus Podest, Mittelwand
  if (stair && stair.stair) {
    const H = isUG ? -Y_UG : L.key === 'eg' ? Y_OG : Y_DG - Y_OG, r = H / 16, run = 0.25, th = 0.2;
    const fw = STAIR.flightW, fe = STAIR.flightE, ld = STAIR.landing;
    for (let i = 0; i < 7; i++) {
      const z1 = fw.z1 - i * run, top = y + (i + 1) * r;
      group.add(box(R(fw.x0, fw.x1, z1 - run, z1), Math.max(y, top - th), top, i % 2 ? oak : wood));
    }
    group.add(box(ld, y + 8 * r - th, y + 8 * r, oak));
    for (let i = 0; i < 7; i++) {
      const z0 = fe.z0 + i * run, top = y + (9 + i) * r;
      group.add(box(R(fe.x0, fe.x1, z0, z0 + run), top - th, top, i % 2 ? oak : wood));
    }
    group.add(box(STAIR.wall, y, y + h, capOf(innerWallMat)));
  }
  if (stair && stair.void) {
    group.add(box(R(STAIR.flightW.x0, STAIR.flightW.x1 + 0.12, CORE.z1 - 0.04, CORE.z1), y, y + 1.0, glassMat));
    group.add(box(R(STAIR.flightW.x0, STAIR.flightW.x1 + 0.12, CORE.z1 - 0.05, CORE.z1 + 0.01), y + 1.0, y + 1.04, steel));
  }
  if (isDG) {
    // Dachterrasse auf dem Anbau: Holzrost, Glasgeländer
    group.add(plane(R(ANNEX.x0 + 0.1, ANNEX.x1 - 0.1, ANNEX.z0, ANNEX.z1 - 0.1), wood, 1, 1, y + 0.04));
    const a = ANNEX, gl = (q) => { const m = box(q, y, y + 1.05, glassMat); m.castShadow = false; group.add(m); group.add(box(R(q.x0, q.x1, q.z0, q.z1), y + 1.05, y + 1.09, steel)); };
    gl(R(a.x0, a.x1, a.z1 - 0.06, a.z1)); gl(R(a.x0, a.x0 + 0.06, a.z0, a.z1)); gl(R(a.x1 - 0.06, a.x1, a.z0, a.z1));
    // Seitenwände der Giebellukarne vom Dach bis Traufe Lukarne
    for (const x0 of [LUKARNE.x0, LUKARNE.x1 - 0.15]) {
      for (let z = LUKARNE.z0; z < LUKARNE.z1 - 0.01; z += 0.2) {
        const lo = ROOF.knee + Math.tan(ROOF.pitch * Math.PI / 180) * (MAIN.z1 - Math.min(LUKARNE.z1, z + 0.2));
        if (lo < 2.5) group.add(box(R(x0, x0 + 0.15, z, Math.min(LUKARNE.z1, z + 0.2)), y + lo - 0.3, y + 2.5, facadeMat));
      }
    }
  }
  furnish(L, furn, y);
  return { group, furn, level: L };
}

// ---------- Möblierung (aus den Daten) ----------
function table(g, q, y, top, leg, hh = 0.75) {
  part(g, q.x0, q.x1, q.z0, q.z1, y + hh - 0.045, y + hh, top);
  for (const x of [q.x0 + 0.06, q.x1 - 0.12]) for (const z of [q.z0 + 0.06, q.z1 - 0.12]) part(g, x, x + 0.06, z, z + 0.06, y, y + hh - 0.045, leg);
}
function chair(g, cx, cz, dir, y, seat = fabric, fr = dark) {
  const hs = 0.22, t = 0.04;
  part(g, cx - hs, cx + hs, cz - hs, cz + hs, y + 0.42, y + 0.46, seat);
  for (const dx of [-hs, hs - t]) for (const dz of [-hs, hs - t]) part(g, cx + dx, cx + dx + t, cz + dz, cz + dz + t, y, y + 0.42, fr);
  const b = { n: [cx - hs, cx + hs, cz + hs - t, cz + hs], s: [cx - hs, cx + hs, cz - hs, cz - hs + t], w: [cx + hs - t, cx + hs, cz - hs, cz + hs], e: [cx - hs, cx - hs + t, cz - hs, cz + hs] }[dir];
  part(g, b[0], b[1], b[2], b[3], y + 0.46, y + 0.88, seat);
}
function bed(g, q, y, head, duvet) {
  const along = head === 'w' || head === 'e';
  const W = along ? q.z1 - q.z0 : q.x1 - q.x0, Lb = along ? q.x1 - q.x0 : q.z1 - q.z0;
  const T = (u0, u1, v0, v1) => {
    if (head === 'w') return [q.x0 + u0, q.x0 + u1, q.z0 + v0, q.z0 + v1];
    if (head === 'e') return [q.x1 - u1, q.x1 - u0, q.z0 + v0, q.z0 + v1];
    if (head === 'n') return [q.x0 + v0, q.x0 + v1, q.z0 + u0, q.z0 + u1];
    return [q.x0 + v0, q.x0 + v1, q.z1 - u1, q.z1 - u0];
  };
  const P = (u0, u1, v0, v1, a, b, m) => { const c = T(u0, u1, v0, v1); part(g, c[0], c[1], c[2], c[3], y + a, y + b, m); };
  P(0, Lb, 0, W, 0.1, 0.3, mat(0x9b8469));
  P(0.05, Lb - 0.05, 0.05, W - 0.05, 0.3, 0.5, mat(0xf7f5f0));
  P(0, 0.06, 0, W, 0.1, 1.0, mat(0x9b8469));
  const n = W > 1.4 ? 2 : 1, pw = n === 2 ? (W - 0.3) / 2 : W - 0.3;
  for (let i = 0; i < n; i++) P(0.12, 0.52, 0.1 + i * (pw + 0.1), 0.1 + i * (pw + 0.1) + pw, 0.5, 0.6, mat(0xffffff));
  P(0.62, Lb - 0.04, 0.03, W - 0.03, 0.5, 0.57, mat(duvet));
}
function shelf(g, q, y, hh = 2.0) {
  part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.03, wood);
  for (let k = 1; k <= 4; k++) part(g, q.x0, q.x1, q.z0, q.z1, y + hh * k / 4 - 0.03, y + hh * k / 4, wood);
  for (const x of [q.x0, q.x1 - 0.04]) part(g, x, x + 0.04, q.z0, q.z1, y, y + hh, steel);
}
// Rückenlehne entlang einer Seite eines Rechtecks
const sideStrip = (q, side, d) => ({ n: R(q.x0, q.x1, q.z0, q.z0 + d), s: R(q.x0, q.x1, q.z1 - d, q.z1), w: R(q.x0, q.x0 + d, q.z0, q.z1), e: R(q.x1 - d, q.x1, q.z0, q.z1) }[side]);
const mirrorMat = mat(0xd4e3ea, { roughness: 0.05, metalness: 0.2 });
const ceramic = mat(0xf2f2f0, { roughness: 0.25 });
const DUVETS = [0xd9cbb5, 0xc8d6c9, 0xe3c9b5, 0xc9d3de];
function furnItem(g, f, y, i) {
  const q = f, w = q.x1 - q.x0, d = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
  const top = (insetA, insetB, m) => {
    const alongX = w >= d;
    const r = alongX ? R(insetA, insetB, q.z0 + 0.1, q.z1 - 0.1) : R(q.x0 + 0.1, q.x1 - 0.1, insetA, insetB);
    part(g, r.x0, r.x1, r.z0, r.z1, y + 0.91, y + 0.915, m);
  };
  switch (f.t) {
    case 'shelf': shelf(g, q, y, 2.0); break;
    case 'wardrobe': part(g, q.x0, q.x1, q.z0, q.z1, y, y + (f.h || 2.3), front); break;
    case 'tall': part(g, q.x0, q.x1, q.z0, q.z1, y, y + (f.h || 2.25), front); break;
    case 'wp': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 1.25, mat(0xdfe3e6, { roughness: 0.4 })); part(g, q.x0 + 0.1, q.x1 - 0.1, q.z1 - 0.01, q.z1, y + 0.3, y + 1.0, dark); break;
    case 'tank': { const t = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) / 2, Math.min(w, d) / 2, 1.9, 24), white); t.position.set(cx, y + 0.95, cz); t.castShadow = true; g.add(t); break; }
    case 'box': part(g, q.x0, q.x1, q.z0, q.z1, y + 0.8, y + 1.7, mat(0x9aa0a6)); break;
    case 'wm': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 1.75, mat(0xf4f4f2, { roughness: 0.35 })); break;
    case 'basin': part(g, q.x0, q.x1, q.z0, q.z1, y + 0.62, y + 0.85, ceramic); break;
    case 'basin2': part(g, q.x0, q.x1, q.z0, q.z1, y + 0.45, y + 0.85, ceramic); { const m = sideStrip(q, 'w', 0.02); part(g, m.x0, m.x1, m.z0, m.z1, y + 1.05, y + 1.9, mirrorMat); } break;
    case 'mirror': part(g, q.x0, q.x1, q.z0, q.z1, y + 1.0, y + 2.0, mirrorMat); break;
    case 'desk': table(g, q, y, wood, dark, 0.74); break;
    case 'table': table(g, q, y, oak, dark); break;
    case 'coffee': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.38, oak); break;
    case 'side': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.5, wood); break;
    case 'sideboard': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.75, front); break;
    case 'rug': part(g, q.x0, q.x1, q.z0, q.z1, y + 0.016, y + 0.024, mat(0xc9bfae)); break;
    case 'chair': chair(g, cx, cz, f.dir, y); break;
    case 'sofa': case 'armchair': case 'bench': {
      const m = f.t === 'sofa' ? fabric : f.t === 'armchair' ? fabricLight : oak;
      part(g, q.x0, q.x1, q.z0, q.z1, y, y + (f.t === 'bench' ? 0.45 : 0.42), m);
      const b = sideStrip(q, f.back, f.t === 'bench' ? 0.08 : 0.2); part(g, b.x0, b.x1, b.z0, b.z1, y + 0.42, y + (f.t === 'bench' ? 0.9 : 0.82), m);
      break;
    }
    case 'counter': case 'island': {
      part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.88, front); part(g, q.x0 - 0.02, q.x1 + 0.02, q.z0 - 0.02, q.z1 + 0.02, y + 0.88, y + 0.91, stone);
      const a0 = w >= d ? q.x0 : q.z0, a1 = w >= d ? q.x1 : q.z1;
      if (f.sink) top(f.sink[0], f.sink[1], steel);
      if (f.cook) { const c = (a0 + a1) / 2; top(c - 0.4, c + 0.4, mat(0x14161a, { roughness: 0.12 })); }
      break;
    }
    case 'bed': bed(g, q, y, f.head, DUVETS[i % DUVETS.length]); break;
    case 'wc': part(g, q.x0, q.x1, q.z0, q.z1, y + 0.2, y + 0.42, white); { const b = sideStrip(q, { w: 'e', e: 'w', n: 's', s: 'n' }[f.dir], 0.12); part(g, b.x0, b.x1, b.z0, b.z1, y + 0.42, y + 0.95, white); } break;
    case 'tub': part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.56, white); part(g, q.x0 + 0.08, q.x1 - 0.08, q.z0 + 0.08, q.z1 - 0.08, y + 0.5, y + 0.565, mat(0xe9eef0, { roughness: 0.1 })); break;
    case 'shower': {
      part(g, q.x0, q.x1, q.z0, q.z1, y, y + 0.025, white);
      const s = sideStrip(q, f.glass, 0.03), m = box(R(s.x0, s.x1, s.z0, s.z1), y, y + 2.0, glassMat); m.castShadow = false; g.add(m);
      break;
    }
    default: break;
  }
}
function furnish(L, g, y) { (L.furn || []).forEach((f, i) => furnItem(g, f, y, i)); }

for (const L of allLevels) {
  const lg = buildLevel(L);
  levelGroups.push(lg);
}
const lgOf = (key, variant) => levelGroups.find((lg) => lg.level.key === key && (!variant || lg.level.variant === variant));
const egWrap = new THREE.Group(); egWrap.add(lgOf('eg', 'A').group, lgOf('eg', 'B').group);
scene.add(lgOf('ug').group, egWrap, lgOf('og').group, lgOf('dg').group);
function applyVariant() {
  lgOf('eg', 'A').group.visible = egVar === 'A';
  lgOf('eg', 'B').group.visible = egVar === 'B';
}
applyVariant();

// ---------- Satteldach mit Giebellukarne, PV auf beiden Dachseiten ----------
const roofG = new THREE.Group(); scene.add(roofG);
const roofMat = mat(0x4b4542, { roughness: 0.8 });
let pvCount = 0;
{
  const t = 0.3, a = ROOF.pitch * Math.PI / 180, T = Math.tan(a);
  const x0 = MAIN.x0 - ROOF.gable, x1 = MAIN.x1 + ROOF.gable;
  const yEave = Y_DG + ROOF.knee, yRidge = yEave + T * halfW;
  // Dachfläche als Platte: Unterkante von (za, ya) nach (zb, yb), Dicke t nach aussen
  const slope = (za, ya, zb, yb, xa, xb, th, m, g = roofG) => {
    const ang = Math.atan2(yb - ya, zb - za), len = Math.hypot(zb - za, yb - ya);
    const o = new THREE.Mesh(new THREE.BoxGeometry(xb - xa, th, len), m);
    const nY = Math.cos(ang), nZ = -Math.sin(ang);
    o.rotation.x = -ang;
    o.position.set((xa + xb) / 2, (ya + yb) / 2 + nY * th / 2, (za + zb) / 2 + nZ * th / 2);
    o.castShadow = o.receiveShadow = true; g.add(o); return { ang, len, nY, nZ };
  };
  const zr = ROOF.zr, over = ROOF.over;
  const near = { za: MAIN.z0 - over, ya: yEave - T * over, zb: zr, yb: yRidge };
  const far = { za: zr, ya: yRidge, zb: MAIN.z1 + over, yb: yEave - T * over };
  const sn = slope(near.za, near.ya, near.zb, near.yb, x0, x1, t, roofMat);
  // Gartenseite mit Aussparung für die Lukarne
  const yAt = (P0, z) => P0.ya + (P0.yb - P0.ya) * (z - P0.za) / (P0.zb - P0.za);
  const lx0 = LUKARNE.x0 - 0.02, lx1 = LUKARNE.x1 + 0.02, lz = LUKARNE.z0 + 0.1;
  const sf = slope(far.za, far.ya, far.zb, far.yb, x0, lx0, t, roofMat);
  slope(far.za, far.ya, far.zb, far.yb, lx1, x1, t, roofMat);
  slope(far.za, far.ya, lz, yAt(far, lz), lx0, lx1, t, roofMat);
  roofG.add(box(R(x0, x1, zr - 0.2, zr + 0.2), yRidge + 0.12, yRidge + 0.44, mat(0x3a3634)));
  // Punkt auf der Dachoberfläche bei z (nahe bzw. ferne Seite)
  const surf = (s, P0, z) => {
    const k = (z - P0.za) / (P0.zb - P0.za);
    return { y: P0.ya + (P0.yb - P0.ya) * k + s.nY * t, z: z + s.nZ * t };
  };
  const patch = (s, P0, q, th, m, lift) => {
    const A = surf(s, P0, q.z0), B = surf(s, P0, q.z1);
    slope(A.z + s.nZ * lift, A.y + s.nY * lift, B.z + s.nZ * lift, B.y + s.nY * lift, q.x0, q.x1, th, m);
  };
  // Dachfenster
  const skyMat = mat(0x22303a, { roughness: 0.1, metalness: 0.3 });
  for (const q of L_DG.roofWindows) patch(q.z1 <= zr ? sn : sf, q.z1 <= zr ? near : far, q, 0.06, skyMat, 0.0);
  // PV-Module 1.13 x 1.72 m, hochkant, beide Dachseiten (Ostnordost und Westsüdwest)
  const pv = mat(0x10203c, { roughness: 0.2, metalness: 0.4 });
  const hit = (q, list) => list.some((r) => q.x0 < r.x1 + 0.03 && q.x1 > r.x0 - 0.03 && q.z0 < r.z1 + 0.03 && q.z1 > r.z0 - 0.03);
  const luk = R(LUKARNE.x0 - 0.25, LUKARNE.x1 + 0.25, 9.0, MAIN.z1 + over);
  for (const [s, P0, zA, zB] of [[sn, near, MAIN.z0 - 0.1, zr - 0.25], [sf, far, zr + 0.25, MAIN.z1 + 0.1]]) {
    const dz = 1.72 * Math.cos(a), rows = Math.floor((zB - zA) / (dz + 0.04));
    for (let r = 0; r < rows; r++) {
      const zz0 = P0 === near ? zB - (r + 1) * (dz + 0.04) : zA + r * (dz + 0.04);
      for (let xe = MAIN.x1 - 0.15; xe - 1.13 >= MAIN.x0 + 0.1; xe -= 1.17) {
        const q = R(xe - 1.13, xe, zz0, zz0 + dz);
        if (hit(q, L_DG.roofWindows) || (P0 === far && hit(q, [luk]))) continue;
        patch(s, P0, q, 0.04, pv, 0.08); pvCount++;
      }
    }
  }
  // Giebellukarne: Front mit Giebeldreieck, Satteldach quer zum Hauptdach
  const lw = LUKARNE.x1 - LUKARNE.x0, lc = (LUKARNE.x0 + LUKARNE.x1) / 2, lyE = Y_DG + 2.5, lyR = lyE + T * lw / 2;
  const tri = new THREE.Shape([new THREE.Vector2(LUKARNE.x0, lyE), new THREE.Vector2(LUKARNE.x1, lyE), new THREE.Vector2(lc, lyR)]);
  const gab = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.35, bevelEnabled: false }), facadeMat);
  gab.position.z = MAIN.z1 - 0.35; gab.castShadow = true; roofG.add(gab);
  const zBack = MAIN.z1 - (lyR - yEave) / T;
  const side = (xa, ya, xb, yb) => {
    const ang = Math.atan2(yb - ya, xb - xa), len = Math.hypot(xb - xa, yb - ya), d = MAIN.z1 + 0.3 - zBack;
    const o = new THREE.Mesh(new THREE.BoxGeometry(len, t * 0.7, d), roofMat);
    o.rotation.z = ang;
    o.position.set((xa + xb) / 2 - Math.sin(ang) * t * 0.35, (ya + yb) / 2 + Math.cos(ang) * t * 0.35, zBack + d / 2);
    o.castShadow = true; roofG.add(o);
  };
  side(LUKARNE.x0 - 0.25, lyE - 0.25 * T, lc, lyR); side(lc, lyR, LUKARNE.x1 + 0.25, lyE - 0.25 * T);
  // Dachrinnen
  for (const z of [MAIN.z0 - over, MAIN.z1 + over]) roofG.add(box(R(x0, x1, z - 0.08, z + 0.08), yEave - T * over - 0.12, yEave - T * over, steel));
}

// ---------- Nordpfeil ----------
{
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 3), mat(0x7a5a46));
  arrow.rotation.x = Math.PI / 2;
  const g = new THREE.Group(); g.add(arrow); g.position.set(-3, 0.12, 2.5);
  g.lookAt(g.position.clone().add(NORTH)); scene.add(g);
}

// ---------- Beschriftungen und Masse ----------
const labelLayer = document.getElementById('labels');
const labels = [];
function addLabel(pos, html, group, extra = {}) {
  const el = document.createElement('div');
  el.className = 'label ' + group + (extra.cls ? ' ' + extra.cls : ''); el.innerHTML = html; labelLayer.appendChild(el);
  const l = { pos, el, group, ...extra }; labels.push(l); return l;
}
const roomCenters = {};
const rkey = (id, L) => `${L.key}${L.variant || ''}:${id}`;
for (const lg of levelGroups) {
  const L = lg.level;
  for (const room of L.rooms) {
    const c = centerOf(room.rects); roomCenters[rkey(room.id, L)] = c;
    const a = room.void ? '' : `<span>${roomArea(room).toFixed(1)} m²</span>`;
    const tag = room.suite === 'eltern' ? '<i>Eltern-Suite</i>' : room.suite === 'kinder' ? '<i>Kinder</i>' : '';
    const l = addLabel(new THREE.Vector3(c.x, L.y + (room.stair ? 1.6 : 0.3), c.z), `${tag}<b>${room.name}</b>${a}`, 'room', { level: L.key, variant: L.variant, id: room.id, cls: room.suite || '' });
    l.el.addEventListener('click', () => focusRoom(room.id));
  }
}
const roadMid = P(1530, 400);
const siteLabels = [
  [[(site.parking.x0 + site.parking.x1) / 2, 3.2, (site.parking.z0 + site.parking.z1) / 2], '<b>Parkplätze</b><span>2 Autos, offen vor der Baulinie</span>'],
  [[9.05, 0.4, 2.6], '<b>Zugang</b><span>Hauseingang</span>', 1],
  [[12.0, 0.4, 16.4], '<b>Sitzplatz</b><span>Südwest</span>'],
  [[2.8, 1.0, 18.6], '<b>Hochbeete</b>', 1],
  [[site.probe.x, 0.7, site.probe.z], '<b>Erdsonde</b><span>ca. 180 m tief</span>', 1],
  [[roadMid.x, 0.3, roadMid.z], '<b>Winikerstrasse</b><span>Zone 30</span>'],
  [[V(roads.lane[2]).x + 2, 0.3, V(roads.lane[2]).z - 1.2], '<b>Fussweg</b>', 1],
  [[8.0, 0.2, 21.0], `<b>Parzelle B3568 · ${parcelArea.toFixed(0)} m²</b><span>gemäss Katasterplan</span>`],
];
for (const [p, html, minor] of siteLabels) addLabel(new THREE.Vector3(...p), html, 'site', { minor: !!minor });
for (const [p, html] of neighbourLabels) addLabel(new THREE.Vector3(...p), html, 'site', { minor: true, neighbour: true });
const bLabel = addLabel(new THREE.Vector3(9.4, ridgeY + 2.4, ROOF.zr), '', 'building');
addLabel(new THREE.Vector3(buildArea[0].x + 2.5, 0.2, buildArea[0].z - 3.5), `<b>Baubereich</b><span>5.0 m Grenze · Baulinie · 3.5 m Weg</span>`, 'site zone', { minor: true });
{ const t = 10 / Math.hypot(baulinie[1].x - baulinie[0].x, baulinie[1].z - baulinie[0].z), bp = { x: baulinie[0].x + (baulinie[1].x - baulinie[0].x) * t, z: baulinie[0].z + (baulinie[1].z - baulinie[0].z) * t };
  addLabel(new THREE.Vector3(bp.x, 0.3, bp.z), `<b>Verkehrsbaulinie</b><span>${ZONE.baulinie}, ca. ${ZONE.strasse.toFixed(1)} m ab Strassengrenze</span>`, 'site'); }
addLabel(new THREE.Vector3(-2.5, 1.3, 3), '<b>N</b>', 'north');

const dims = new THREE.Group(); scene.add(dims);
const dimMat = new THREE.MeshBasicMaterial({ color: 0x2e2629 });
// Masslinie zwischen zwei Punkten, beliebige Richtung
function dimSeg(a, b, y = 0.1, text) {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), nx = -dz / L * 0.16, nz = dx / L * 0.16;
  const mk = (p, q, w) => { const m = segBox(p, q, w, y, y + 0.012, dimMat, dims); m.castShadow = m.receiveShadow = false; };
  mk(a, b, 0.04);
  for (const e of [a, b]) mk({ x: e.x - nx, z: e.z - nz }, { x: e.x + nx, z: e.z + nz }, 0.04);
  addLabel(new THREE.Vector3((a.x + b.x) / 2, y + 0.05, (a.z + b.z) / 2), text || `${L.toFixed(2)} m`, 'dim');
}
{
  let sgn = 0; for (let i = 0; i < 4; i++) { const p = PARCEL_POLY[i], q = PARCEL_POLY[(i + 1) % 4]; sgn += p.x * q.z - q.x * p.z; }
  for (let i = 0; i < 4; i++) {
    const p = PARCEL_POLY[i], q = PARCEL_POLY[(i + 1) % 4], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const o = 1.1 * (sgn > 0 ? 1 : -1), ox = dz / l * o, oz = -dx / l * o;
    dimSeg({ x: p.x + ox, z: p.z + oz }, { x: q.x + ox, z: q.z + oz }, 0.2);
  }
}
dimSeg({ x: MAIN.x0, z: MAIN.z0 - 2.2 }, { x: MAIN.x1, z: MAIN.z0 - 2.2 }, 0.12);
dimSeg({ x: MAIN.x1 + 0.6, z: MAIN.z0 }, { x: MAIN.x1 + 0.6, z: MAIN.z1 }, 0.12);
dimSeg({ x: ANNEX.x0, z: ANNEX.z1 + 0.6 }, { x: ANNEX.x1, z: ANNEX.z1 + 0.6 }, 0.12);
for (const d of DIST) dimSeg(d.from, d.f, 0.1, `${d.d.toFixed(2)} m (min. ${d.min.toFixed(1)})`);
let dimsOn = true;

// ---------- Ansichten und Animation ----------
const ORDER = ['ug', 'eg', 'og', 'dg', 'roof'];
const groupsByKey = { ug: lgOf('ug').group, eg: egWrap, og: lgOf('og').group, dg: lgOf('dg').group, roof: roofG };
const offs = { ug: 0, eg: 0, og: 0, dg: 0, roof: 0 };
let view = 'haus';
const viewIndex = () => (view === 'haus' ? 4 : ORDER.indexOf(view));
function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

const v = new THREE.Vector3();
function updateLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight, vi = viewIndex();
  for (const l of labels) {
    v.copy(l.pos);
    const dist = v.distanceTo(camera.position);
    v.project(camera);
    const vis = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    let show = 1;
    if (l.neighbour) show = view === 'haus' ? 1 : 0;
    else if (l.group === 'site' && l.minor && view !== 'eg') show = 0;
    else if (l.group === 'room') show = view === l.level && (!l.variant || l.variant === egVar) ? 1 : 0;
    else if (l.group === 'building') show = view === 'haus' ? 1 : 0;
    else if (l.group === 'dim') show = dimsOn && dist < 60 && (l.pos.y < 1 || vi === 4) ? 1 : 0;
    else if (l.group === 'site zone') show = dimsOn && view !== 'haus' ? 1 : 0;
    l.el.style.opacity = vis ? show : 0;
    l.el.style.pointerEvents = vis && show > 0.6 && l.id ? 'auto' : 'none';
    l.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
    l.el.classList.toggle('active', !!l.id && l.id === activeRoom);
  }
}

let activeRoom = null, token = 0, playing = false;
const sleep = (ms, tk) => new Promise((res) => {
  const t0 = performance.now();
  const tick = () => (tk !== token ? res(false) : performance.now() - t0 >= ms ? res(true) : requestAnimationFrame(tick));
  tick();
});
function fly(pos, target, ms, tk) {
  const p0 = camera.position.clone(), t0v = controls.target.clone();
  const p1 = new THREE.Vector3(...pos), t1v = new THREE.Vector3(...target), start = performance.now();
  return new Promise((res) => {
    const step = () => {
      if (tk !== token) return res(false);
      const k = Math.min(1, (performance.now() - start) / ms), e = ease(k);
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0v, t1v, e);
      if (k < 1) requestAnimationFrame(step); else res(true);
    };
    step();
  });
}
const caption = document.getElementById('caption');
function setCaption(title, text) {
  caption.innerHTML = title ? `<b>${title}</b>${text ? `<span>${text}</span>` : ''}` : '';
  caption.classList.toggle('show', !!title);
}
const narrow = () => innerWidth < 760;
const far = () => (narrow() ? 1.5 : 1);
const VIEWS = {
  haus: () => [[30 * far(), 40 * far(), 42 * far()], [9.5, 0, 8]],
  ug: () => [[1.5 * far(), 19 * far(), 27 * far()], [9.4, Y_UG, 10.4]],
  eg: () => [[1.5 * far(), 19 * far(), 27 * far()], [9.4, 0, 10.4]],
  og: () => [[1.5 * far(), 21 * far(), 27 * far()], [9.4, Y_OG, 10.4]],
  dg: () => [[1.5 * far(), 23 * far(), 27 * far()], [9.4, Y_DG, 10.0]],
};
const levelText = (k) => ({
  haus: ['Parzelle und Haus', `Parzelle B3568, ${parcelArea.toFixed(0)} m², EFH 8.80 x 6.55 m plus Anbau, Satteldach, Baulinie zur Strasse, offene Parkplätze`],
  ug: ['Untergeschoss', `Büro mit Lichtschacht Nord, Hobby / Gäste, Keller, Technik mit Sole-Wärmepumpe, Waschen · ${fmtM2(levelNet('ug'))} netto`],
  eg: [`Erdgeschoss · Variante ${egVar}`, egVar === 'A'
    ? `Entrée mit Garderobe, Gäste-WC, Reduit, L-Küche, Tisch für 8, Wohnzimmer zum Garten · ${fmtM2(levelNet('eg'))} netto, Raumhöhe 2.60 m`
    : `Entrée mit Garderobe, Gäste-WC, Küche mit Kochinsel, Tisch für 8, Wohnzimmer zum Garten · ${fmtM2(levelNet('eg'))} netto, Raumhöhe 2.60 m`],
  og: ['Obergeschoss', `Kind 1, Kind 2, Zimmer, Bad Kinder mit Wanne quer · ${fmtM2(levelNet('og'))} netto`],
  dg: ['Dachgeschoss: Eltern-Suite', `Schlafen unter dem First, Bad mit Dusche, Ankleide, Galerie mit Lukarne und Dachterrasse · ${fmtM2(levelNet('dg'))} netto`],
}[k]);
function setView(k, flyTo = true) {
  view = k;
  document.querySelectorAll('.chip.view, #bar .view').forEach((b) => b.classList.toggle('on', b.dataset.v === k));
  document.querySelectorAll('.lvl').forEach((s) => { s.style.display = k === 'haus' || s.dataset.l === k ? '' : 'none'; });
  if (!flyTo) return;
  stop(); setActive(null);
  setCaption(...levelText(k));
  const [p, t] = VIEWS[k]();
  fly(p, t, 1500, token);
}
function setActive(id) {
  activeRoom = id;
  for (const [k, ms] of Object.entries(roomMats)) for (const m of ms) { m.emissive.setHex(k === id ? 0x7a5a46 : 0x000000); m.emissiveIntensity = 0.25; }
  document.querySelectorAll('.chip[data-id]').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
}
function findRoom(id) { for (const L of curLevels()) for (const q of L.rooms) if (q.id === id) return [q, L]; return [null, null]; }
async function focusRoom(id) {
  const [room, L] = findRoom(id);
  if (!room) return;
  stop(); const tk = token;
  setView(L.key, false); setActive(id);
  setCaption(`${room.name}${room.void ? '' : ' · ' + roomArea(room).toFixed(1) + ' m²'}`, `${L.name} · ${room.note}`);
  const c = roomCenters[rkey(id, L)];
  await fly([c.x - 2.5, L.y + (narrow() ? 17 : 10), c.z + (narrow() ? 9 : 7)], [c.x, L.y, c.z], 1400, tk);
}
const playBtn = document.getElementById('play');
function stop() { token++; playing = false; playBtn.textContent = 'Tour starten'; }

async function tour() {
  token++; const tk = token; playing = true; playBtn.textContent = 'Tour anhalten';
  const f = far();
  setActive(null); setView('haus', false);
  setCaption('Bauland Winikerstrasse, Uster', "382 m², CHF 1'250'000, voll erschlossen");
  if (!await fly([40 * f, 46 * f, 52 * f], [9.5, 0, 8], 1600, tk)) return;
  if (!await fly([-24 * f, 44 * f, 46 * f], [9.5, 0, 8], 6500, tk)) return;
  setCaption('Von der Winikerstrasse', 'Satteldach wie die Nachbarn, Baulinie (blau) vor dem Haus, Parkplätze im Süden, Zugang zur Haustür');
  if (!await fly([9, 5, -15], [9.5, 3, 8], 3500, tk)) return;
  if (!await sleep(1500, tk)) return;
  setCaption('Garten im Südwesten', 'Sitzplatz vor Essküche und Wohnzimmer, Dachterrasse über dem Anbau, Erdsonde, Hochbeete');
  if (!await fly([3, 10, 34], [9.5, 2, 13], 3500, tk)) return;
  if (!await sleep(1500, tk)) return;
  for (const k of ['dg', 'og', 'eg', 'ug']) {
    setView(k, false); setCaption(...levelText(k));
    const [p, t] = VIEWS[k]();
    if (!await fly(p, t, 2600, tk)) return;
    if (!await sleep(2600, tk)) return;
  }
  setView('haus', false);
  setCaption(`Strenge Abstände: 5 m Grenze, 6 m Strasse`, `${fmtM2(netLiving)} netto in EG, OG und DG plus Büro im UG. Erstellung grob ${fill.COST_TOTAL}`);
  const [p, t] = VIEWS.haus();
  if (!await fly(p, t, 2600, tk)) return;
  playing = false; playBtn.textContent = 'Tour nochmals';
}

// ---------- Bedienung ----------
playBtn.addEventListener('click', () => (playing ? stop() : tour()));
document.querySelectorAll('.view').forEach((b) => b.addEventListener('click', () => setView(b.dataset.v)));
const furnBtn = document.getElementById('furn');
furnBtn.addEventListener('click', () => {
  const on = !levelGroups[0].furn.visible;
  for (const lg of levelGroups) lg.furn.visible = on;
  gardenFurn.visible = on; furnBtn.classList.toggle('off', !on);
});
const dimBtn = document.getElementById('dims');
dimBtn.addEventListener('click', () => { dimsOn = !dimsOn; dims.visible = dimsOn; zoneG.visible = dimsOn; dimBtn.classList.toggle('off', !dimsOn); });
const monthSel = document.getElementById('month');
monthSel.innerHTML = MONTHS.map((m, i) => `<option value="${i}"${i === 5 ? ' selected' : ''}>15. ${m[0]}</option>`).join('');
const sunInput = document.getElementById('sun'), sunPlay = document.getElementById('sunPlay');
monthSel.addEventListener('change', () => { setMonth(+monthSel.value); sunHour = THREE.MathUtils.clamp(sunHour, SUNRISE + 0.3, SUNSET - 0.3); sunInput.value = sunHour; applySun(); });
let sunRun = false;
sunInput.addEventListener('input', () => { sunHour = +sunInput.value; applySun(); });
sunPlay.addEventListener('click', () => { sunRun = !sunRun; sunPlay.textContent = sunRun ? 'Pause' : 'Tagesverlauf'; });

// Panel: Räume pro Geschoss und Eckdaten
const chips = document.getElementById('chips');
const groupsEl = document.getElementById('groups');
function renderPanel() {
  chips.innerHTML = curLevels().map((L) => `<div class="lvl" data-l="${L.key}"><h3>${L.name}${L.variant ? ' · Variante ' + L.variant : ''}<i>${fmtM2(levelNet(L.key))}</i></h3><div class="chiprow">${
    L.rooms.filter((q) => !q.void).map((q) => `<button class="chip${q.suite ? ' ' + q.suite : ''}" data-id="${q.id}">${q.name}<i>${roomArea(q).toFixed(1)}</i></button>`).join('')}</div></div>`).reverse().join('');
  chips.querySelectorAll('.chip[data-id]').forEach((b) => b.addEventListener('click', () => focusRoom(b.dataset.id)));
  document.querySelectorAll('.lvl').forEach((x) => { x.style.display = view === 'haus' || x.dataset.l === view ? '' : 'none'; });
  const eg = levelNet('eg'), living = eg + levelNet('og') + levelNet('dg');
  fill.NET_LIVING = `${fmtM2(living)} (EG ${eg.toFixed(1)}, OG ${levelNet('og').toFixed(1)}, DG ${levelNet('dg').toFixed(1)})`;
  const open = [...groupsEl.querySelectorAll('details')].map((d) => d.open);
  groupsEl.innerHTML = facts.gruppen.map((g, i) => `
  <details ${(open.length ? open[i] : i < 2) ? 'open' : ''}><summary>${g.titel}</summary>
  <dl>${g.zeilen.map(([k, w]) => `<div><dt>${k}</dt><dd>${fill[w] || w}</dd></div>`).join('')}</dl></details>`).join('');
  document.getElementById('kNet').textContent = fmtM2(living);
  bLabel.el.innerHTML = `<b>EFH 5.5 Zimmer</b><span>${fmtM2(living)} netto · UG, EG, OG, DG</span>`;
}
fill.PV_INFO = `${pvCount} Module, ca. ${(pvCount * 0.43).toFixed(1)} kWp auf beiden Dachseiten (Ostnordost und Westsüdwest)`;
renderPanel();
document.getElementById('kZi').textContent = `${zimmer.toFixed(1)} Zi`;
document.getElementById('kCost').textContent = `${mio(totLo)} bis ${mio(totHi)} Mio.`;
document.getElementById('kAz').textContent = `${(anrechenbar / parcelArea * 100).toFixed(1)} %`;
function setVariant(v) {
  egVar = v; applyVariant(); renderPanel(); setActive(null);
  document.querySelectorAll('.chip.egv').forEach((b) => b.classList.toggle('on', b.dataset.eg === v));
  if (view === 'eg') setCaption(...levelText('eg'));
}
document.querySelectorAll('.chip.egv').forEach((b) => b.addEventListener('click', () => { setVariant(b.dataset.eg); if (view !== 'eg') setView('eg'); }));
document.querySelectorAll('.chip.egv').forEach((b) => b.classList.toggle('on', b.dataset.eg === egVar));
const panel = document.getElementById('panel');
document.getElementById('toggle').addEventListener('click', () => panel.classList.toggle('open'));

// Klick auf einen Boden wählt den Raum
const ray = new THREE.Raycaster();
let down = null;
canvas.addEventListener('pointerdown', (e) => { if (playing) stop(); down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6) { down = null; return; }
  down = null;
  if (view === 'haus') return;
  const b = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), camera);
  const targets = pickTargets.filter((m) => m.userData.level === view && (!m.userData.variant || m.userData.variant === egVar));
  const hit = ray.intersectObjects(targets, false)[0];
  if (hit) focusRoom(hit.object.userData.room);
});
canvas.addEventListener('wheel', () => { if (playing) stop(); }, { passive: true });

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
applySun();

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), vi = viewIndex();
  ORDER.forEach((k, i) => {
    const target = i > vi ? 1 : 0;
    offs[k] += (target - offs[k]) * Math.min(1, dt * 2.4);
    const g = groupsByKey[k];
    g.position.y = ease(offs[k]) * (16 + i * 4);
    g.visible = offs[k] < 0.55;
  });
  if (sunRun) { sunHour += dt * 0.6; if (sunHour > SUNSET + 0.2 || sunHour < SUNRISE - 0.2) sunHour = SUNRISE - 0.2; sunInput.value = sunHour; applySun(); }
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
  requestAnimationFrame(frame);
}

camera.position.set(40, 46, 52); controls.target.set(9, 0, 6);
frame();
window.__app = {
  stop, setView, setVariant, focusRoom, camera, controls,
  setSun(h, m) { if (m !== undefined) { setMonth(m); monthSel.value = m; } sunHour = h; sunInput.value = h; applySun(); },
  stats: { parcelArea, anrechenbar, dg15, dgLimit, netLiving, netUG, volume, bkpLo, bkpHi, totLo, totHi, zimmer, pvCount, DIST: DIST.map((d) => [d.name, +d.d.toFixed(2)]) },
};
const startView = new URLSearchParams(location.search).get('v');
if (matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash === '#still' || startView) {
  const k = VIEWS[startView] ? startView : 'haus';
  setView(k, false); setCaption(...levelText(k));
  const [p, t] = VIEWS[k](); camera.position.set(...p); controls.target.set(...t);
  playBtn.textContent = 'Tour starten';
} else {
  tour();
}
