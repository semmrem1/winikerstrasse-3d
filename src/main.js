import * as THREE from 'three';
import { OrbitControls } from './../vendor/OrbitControls.js';
import {
  R, PARCEL, ZONE, HOUSE, INNER, SLAB, Y_UG, Y_OG, Y_ROOF, levels, site, facts,
} from './data.js?v=1';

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

// ---------- Kennzahlen aus der Geometrie ----------
const areaOf = (rects) => rects.reduce((s, q) => s + (q.x1 - q.x0) * (q.z1 - q.z0), 0);
const fmtM2 = (a) => `${a.toFixed(1)} m²`;
const chf = (n) => "CHF " + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
const parcelArea = areaOf([PARCEL]);
const innerArea = areaOf([INNER]);
const anrechenbar = innerArea * 2;   // EG + OG, Innenmass ohne Aussenwände
const roomArea = (room) => (room.void ? 0 : areaOf(room.rects));
const levelNet = (key) => levels.find((l) => l.key === key).rooms.reduce((s, q) => s + roomArea(q), 0);
const netLiving = levelNet('eg') + levelNet('og');
const netUG = levelNet('ug');
const zimmer = levels.flatMap((l) => l.rooms).reduce((s, q) => s + (q.count || 0), 0);
const volume = areaOf([HOUSE]) * ((Y_ROOF + SLAB) - (Y_UG - SLAB));   // SIA 416 GV, grob
const bkpLo = Math.round(volume * 900 / 10000) * 10000, bkpHi = Math.round(volume * 1150 / 10000) * 10000;
const totLo = bkpLo + 80000 + 60000 + 50000, totHi = bkpHi + 120000 + 100000 + 100000;
const mio = (n) => (n / 1e6).toFixed(2).replace(/0$/, '');
const fill = {
  AZ_USED: `${anrechenbar.toFixed(1)} m² = AZ ${(anrechenbar / parcelArea * 100).toFixed(1)} %`,
  NET_LIVING: `${fmtM2(netLiving)} (EG ${levelNet('eg').toFixed(1)}, OG ${levelNet('og').toFixed(1)})`,
  NET_UG: `${fmtM2(netUG)}, nicht anrechenbar`,
  VOLUME: `ca. ${Math.round(volume / 10) * 10} m³ (SIA 416, grob)`,
  COST_BKP2: `ca. ${chf(bkpLo)} bis ${chf(bkpHi)} (900 bis 1'150/m³)`,
  COST_TOTAL: `ca. CHF ${mio(totLo)} bis ${mio(totHi)} Mio.`,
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
// Annahme: Strasse im Norden, Parzelle nach Norden ausgerichtet
const NORTH = new THREE.Vector3(0, 0, -1), EAST = new THREE.Vector3(1, 0, 0);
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

// ---------- Umgebung ----------
const siteG = new THREE.Group(); scene.add(siteG);
const outside = mat(0xb9c2ad);
// Umgebung ausserhalb der Parzelle (Loch für die Parzelle) und Parzelle mit Loch fürs Haus
for (const q of minus(R(-80, 100, -80, 100), PARCEL)) siteG.add(plane(q, outside, 1, 1, -0.03));
const lawnMat = mat(0xffffff, { map: grassTex, roughness: 1 });
const lawnTargets = [];
for (const q of minus(PARCEL, HOUSE)) { const m = plane(q, lawnMat, 2.5, 2.5, 0); siteG.add(m); lawnTargets.push(m); }
// Baugrube unter dem Haus (sichtbar beim Untergeschoss)
siteG.add(plane(R(HOUSE.x0, HOUSE.x1, HOUSE.z0, HOUSE.z1), mat(0x7d6c5c), 1, 1, Y_UG - SLAB - 0.02));

// Strasse und Trottoir (Annahme: Winikerstrasse im Norden)
siteG.add(plane(site.street, mat(0x6f7174, { roughness: 0.95 }), 1, 1, -0.02));
siteG.add(box(site.sidewalk, -0.03, 0.06, mat(0xc4c0b8, { map: speckTex })));
for (let x = -28; x < 48; x += 6) siteG.add(box(R(x, x + 3, -5.38, -5.22), -0.02, -0.005, mat(0xf2f2f2)));
// Nachbarhäuser schematisch
const neighbourMat = mat(0xe4ded4), roofN = mat(0x9b6a55);
function neighbour(x0, x1, z0, z1, h) {
  siteG.add(box(R(x0, x1, z0, z1), 0, h, neighbourMat));
  const w = x1 - x0, d = z1 - z0;
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.4, 0); shape.lineTo(w / 2 + 0.4, 0); shape.lineTo(0, 2.6); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: d + 0.8, bevelEnabled: false });
  const m = new THREE.Mesh(g, roofN); m.position.set((x0 + x1) / 2, h, z0 - 0.4); m.castShadow = m.receiveShadow = true;
  siteG.add(m);
}
neighbour(-15, -5, 4, 14, 6.2); neighbour(24, 34, 5, 15, 6.0); neighbour(2, 12, 27, 37, 6.4); neighbour(-22, -12, 30, 38, 5.8);
neighbour(26, 35, 26, 35, 6.2); neighbour(-6, 6, -20, -11, 6.6); neighbour(14, 25, -21, -11, 6.0);

// Parzellengrenze: Pflöcke und Linie, Hecke im Westen, Süden und Osten
const lineMat = new THREE.MeshBasicMaterial({ color: 0xb0412e });
const boundary = new THREE.Group(); siteG.add(boundary);
for (const q of [R(PARCEL.x0, PARCEL.x1, PARCEL.z0 - 0.04, PARCEL.z0 + 0.04), R(PARCEL.x0, PARCEL.x1, PARCEL.z1 - 0.04, PARCEL.z1 + 0.04),
  R(PARCEL.x0 - 0.04, PARCEL.x0 + 0.04, PARCEL.z0, PARCEL.z1), R(PARCEL.x1 - 0.04, PARCEL.x1 + 0.04, PARCEL.z0, PARCEL.z1)]) {
  const m = box(q, 0.07, 0.09, lineMat); m.castShadow = false; boundary.add(m);
}
for (const [x, z] of [[PARCEL.x0, PARCEL.z0], [PARCEL.x1, PARCEL.z0], [PARCEL.x0, PARCEL.z1], [PARCEL.x1, PARCEL.z1]]) {
  boundary.add(box(R(x - 0.06, x + 0.06, z - 0.06, z + 0.06), 0, 0.7, mat(0xd84b2a)));
}
const hedge = mat(0x56744f, { flatShading: true });
siteG.add(box(R(0.1, 0.7, 5.4, 20.55), 0, 1.5, hedge));
siteG.add(box(R(0.1, 18.4, 19.95, 20.55), 0, 1.5, hedge));
siteG.add(box(R(17.8, 18.4, 3.2, 20.55), 0, 1.5, hedge));
// Baubereich: Grenzabstand rundum (gestrichelt)
const zoneG = new THREE.Group(); siteG.add(zoneG);
{
  const a = ZONE.abstand, q = R(PARCEL.x0 + a, PARCEL.x1 - a, PARCEL.z0 + a, PARCEL.z1 - a), dm = new THREE.MeshBasicMaterial({ color: 0x7a5a46 });
  const dash = (x0, z0, x1, z1) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = alongX ? x1 - x0 : z1 - z0;
    for (let s = 0; s < L; s += 0.6) {
      const e = Math.min(L, s + 0.35);
      const r = alongX ? R(x0 + s, x0 + e, z0 - 0.03, z0 + 0.03) : R(x0 - 0.03, x0 + 0.03, z0 + s, z0 + e);
      const m = box(r, 0.04, 0.06, dm); m.castShadow = false; zoneG.add(m);
    }
  };
  dash(q.x0, q.z0, q.x1, q.z0); dash(q.x0, q.z1, q.x1, q.z1); dash(q.x0, q.z0, q.x0, q.z1); dash(q.x1, q.z0, q.x1, q.z1);
}

// Parkierung: 2 Plätze unter Carport, Rasengitter, Zugang, Container
const paving = mat(0xd3cec4, { map: tileTex, roughness: 0.8 });
siteG.add(plane(site.parking, mat(0xa9a59d, { map: speckTex }), 1, 1, 0.02));
siteG.add(box(R(3.0 - 0.06, 3.0 + 0.06, 0.2, 4.9), 0.02, 0.035, mat(0xf0f0f0)));
siteG.add(plane(site.path, paving, 0.6, 0.4, 0.025));
siteG.add(plane(R(9.6, 13.6, 4.4, 5.0), paving, 0.6, 0.4, 0.025));
siteG.add(plane(site.bins, paving, 0.6, 0.4, 0.025));
siteG.add(plane(R(13.6, 14.2, 0.0, 2.6), paving, 0.6, 0.4, 0.025));
{
  const post = mat(0x3a3634), roof = mat(0x4f4b47, { roughness: 0.5 }), green = mat(0x7d9a6b, { flatShading: true });
  const p = site.parking;
  for (const x of [p.x0 + 0.05, p.x1 - 0.17]) for (const z of [p.z0 + 0.3, p.z1 - 0.2]) part(siteG, x, x + 0.12, z, z + 0.12, 0, 2.5, post);
  part(siteG, p.x0 - 0.1, p.x1 + 0.1, p.z0 + 0.1, p.z1 + 0.1, 2.5, 2.68, roof);
  part(siteG, p.x0 - 0.05, p.x1 + 0.05, p.z0 + 0.15, p.z1 + 0.05, 2.68, 2.78, green);
  // zwei Autos
  const car = (cx, color) => {
    const body = mat(color, { roughness: 0.35, metalness: 0.3 });
    part(siteG, cx - 0.9, cx + 0.9, 0.5, 4.75, 0.3, 0.95, body);
    part(siteG, cx - 0.8, cx + 0.8, 1.45, 3.6, 0.95, 1.45, mat(0x2a3036, { roughness: 0.1 }));
    for (const z of [1.2, 4.0]) for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18), dark);
      w.rotation.z = Math.PI / 2; w.position.set(cx + s * 0.82, 0.33, z); w.castShadow = true; siteG.add(w);
    }
  };
  car(1.7, 0x8a9399); car(4.3, 0x31475e);
  // Container und Velos
  for (let i = 0; i < 3; i++) part(siteG, 14.4 + i * 0.75, 15.0 + i * 0.75, 0.8, 1.5, 0.02, 1.1, mat([0x3d5a3c, 0x6b6e70, 0x2f4d73][i]));
  for (let i = 0; i < 2; i++) part(siteG, 16.8, 17.5, 1.0 + i * 0.7, 1.1 + i * 0.7, 0.02, 1.0, mat(0x2b2b2b));
}
// Sitzplatz im Süden, Lichtschacht, Gartenmöbel, Gemüsebeet, Bäume
siteG.add(plane(site.terrace, mat(0xd5c8b0, { map: tileTex, roughness: 0.8 }), 0.6, 0.6, 0.03));
const ugSouth = levels[0].windows.filter((w) => w[0] === 's');
for (const [, a0, a1] of ugSouth) {
  const z0 = HOUSE.z1, z1 = HOUSE.z1 + 0.9;
  part(siteG, a0 - 0.15, a1 + 0.15, z1, z1 + 0.15, Y_UG + 0.9, 0.05, concrete);
  part(siteG, a0 - 0.15, a0, z0, z1, Y_UG + 0.9, 0.05, concrete);
  part(siteG, a1, a1 + 0.15, z0, z1, Y_UG + 0.9, 0.05, concrete);
  const grate = mat(0x4b4f52, { metalness: 0.6, roughness: 0.4 });
  for (let x = a0; x < a1 - 0.01; x += 0.1) part(siteG, x, x + 0.03, z0, z1, 0.02, 0.05, grate);
}
for (const [, a0, a1] of levels[0].windows.filter((w) => w[0] === 'n')) {
  const z1 = HOUSE.z0, z0 = HOUSE.z0 - 0.9;
  part(siteG, a0 - 0.15, a1 + 0.15, z0 - 0.15, z0, Y_UG + 0.9, 0.05, concrete);
  part(siteG, a0 - 0.15, a0, z0, z1, Y_UG + 0.9, 0.05, concrete);
  part(siteG, a1, a1 + 0.15, z0, z1, Y_UG + 0.9, 0.05, concrete);
  const grate = mat(0x4b4f52, { metalness: 0.6, roughness: 0.4 });
  for (let x = a0; x < a1 - 0.01; x += 0.1) part(siteG, x, x + 0.03, z0, z1, 0.02, 0.05, grate);
}
const gardenFurn = new THREE.Group(); siteG.add(gardenFurn);
{
  const teak = mat(0xb98d5c, { roughness: 0.75 });
  // Esstisch mit 6 Stühlen
  part(gardenFurn, 9.4, 11.4, 15.0, 15.95, 0.71, 0.75, teak);
  for (const [x, z] of [[9.5, 15.05], [11.25, 15.05], [9.5, 15.8], [11.25, 15.8]]) part(gardenFurn, x, x + 0.06, z, z + 0.06, 0, 0.71, teak);
  for (const x of [9.75, 10.4, 11.05]) {
    part(gardenFurn, x - 0.22, x + 0.22, 14.4, 14.84, 0.42, 0.46, teak); part(gardenFurn, x - 0.22, x + 0.22, 14.4, 14.45, 0.46, 0.86, teak);
    part(gardenFurn, x - 0.22, x + 0.22, 16.11, 16.55, 0.42, 0.46, teak); part(gardenFurn, x - 0.22, x + 0.22, 16.5, 16.55, 0.46, 0.86, teak);
  }
  // Lounge
  part(gardenFurn, 5.0, 7.2, 16.0, 16.85, 0, 0.42, fabricLight);
  part(gardenFurn, 5.0, 7.2, 16.75, 16.95, 0.42, 0.8, fabricLight);
  part(gardenFurn, 5.6, 6.6, 15.2, 15.7, 0, 0.35, teak);
  // Sonnenschirm
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8), steel); pole.position.set(12.0, 1.2, 15.5);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.45, 8, 1, true), mat(0xe9e2d3, { side: THREE.DoubleSide }));
  shade.position.set(12.0, 2.35, 15.5); shade.castShadow = true; gardenFurn.add(pole, shade);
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
const tree = (x, z, s = 1, color = 0x6f9163) => {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.8 * s, 8), mat(0x6e5a48));
  trunk.position.y = 0.9 * s;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 * s, 1), mat(color, { flatShading: true }));
  crown.position.y = 2.6 * s;
  trunk.castShadow = crown.castShadow = true;
  g.add(trunk, crown); g.position.set(x, 0, z); return g;
};
[[2.2, 18.0, 1.0, 0x7d9a6b], [15.8, 10.5, 0.8, 0x8a9f74], [2.0, 9.0, 0.7, 0x6f9163], [-8, -0.5, 1.4], [21.5, 2, 1.2], [-7, 23, 1.5], [22, 21, 1.3]]
  .forEach(([x, z, s, c]) => siteG.add(tree(x, z, s, c)));

// ---------- Geschosse ----------
const CELL = 0.05;
const levelGroups = [];      // pro Geschoss: { group, furn, roomMats, level }
const roomMats = {};
const pickTargets = [];

function winRect(face, a0, a1) {
  if (face === 's') return R(a0, a1, INNER.z1, HOUSE.z1);
  if (face === 'n') return R(a0, a1, HOUSE.z0, INNER.z0);
  if (face === 'w') return R(HOUSE.x0, INNER.x0, a0, a1);
  return R(INNER.x1, HOUSE.x1, a0, a1);
}

function buildLevel(L) {
  const group = new THREE.Group(); group.name = L.key;
  const furn = new THREE.Group(); group.add(furn);
  const y = L.y, h = L.h, isUG = L.key === 'ug';
  const allRooms = L.rooms.flatMap((q) => q.rects);
  const wins = L.windows.map(([f, a0, a1]) => ({ f, a0, a1, q: winRect(f, a0, a1) }));
  const door = L.door ? winRect(L.door[0], L.door[1], L.door[2]) : null;
  const stair = L.rooms.find((q) => q.stair || q.void);
  // Bodenplatte bzw. Decke darunter, mit Treppenauge
  const slabRects = isUG ? [HOUSE] : minus(HOUSE, stair.rects[0]);
  for (const q of slabRects) { const m = box(q, y - SLAB, y, slabMat); group.add(m); }
  // Böden der Räume
  for (const room of L.rooms) {
    if (room.void) continue;
    const m = M[room.floor].clone(); roomMats[room.id] = m;
    const [tx, tz] = room.floor === 'parkett' ? [3.8, 1.52] : room.floor === 'beton' ? [3, 3] : [0.6, 0.6];
    for (const q of room.rects) { const p = plane(q, m, tx, tz, y + 0.015); p.userData.room = room.id; group.add(p); pickTargets.push(p); }
  }
  // Wände aus einem 5-cm-Raster
  const typeAt = (x, z) => {
    if (!inRect(x, z, HOUSE)) return 0;
    if (inAny(x, z, allRooms) || inAny(x, z, L.openings)) return 0;
    if (wins.some((w) => inRect(x, z, w.q))) return 3;
    if (door && inRect(x, z, door)) return 3;
    return inRect(x, z, INNER) ? 2 : 1;
  };
  const nx = Math.round((HOUSE.x1 - HOUSE.x0) / CELL), nz = Math.round((HOUSE.z1 - HOUSE.z0) / CELL);
  const cellType = (i, j) => typeAt(HOUSE.x0 + (i + 0.5) * CELL, HOUSE.z0 + (j + 0.5) * CELL);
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
    const r = R(HOUSE.x0 + q.i0 * CELL, HOUSE.x0 + q.i1 * CELL, HOUSE.z0 + q.j0 * CELL, HOUSE.z0 + q.j1 * CELL);
    const m = q.t === 1 ? extMat : innerWallMat;
    group.add(box(r, y, y + h, [m, m, capMat, m, m, m]));
  }
  // Fenster: Brüstung, Sturz, Glas, Rahmen
  for (const w of wins) {
    const full = !isUG && L.key === 'eg' && (w.f === 's' || ((w.f === 'w' || w.f === 'e') && w.a0 >= 9.25));
    const sill = isUG ? h - 0.95 : full ? 0 : 0.9, top = isUG ? h - 0.15 : h - 0.25;
    const q = w.q, cap = [extMat, extMat, capMat, extMat, extMat, extMat];
    if (sill > 0) group.add(box(q, y, y + sill, cap));
    group.add(box(q, y + top, y + h, cap));
    const alongX = w.f === 's' || w.f === 'n';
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
    group.add(box(door, y + 2.2, y + h, [extMat, extMat, capMat, extMat, extMat, extMat]));
    const mid = (door.z0 + door.z1) / 2;
    group.add(box(R(door.x0 + 0.05, door.x1 - 0.05, mid - 0.03, mid + 0.03), y, y + 2.2, mat(0x5b4636, { roughness: 0.5 })));
    // Vordach
    group.add(box(R(door.x0 - 0.6, door.x1 + 0.6, HOUSE.z0 - 1.3, HOUSE.z0), y + 2.45, y + 2.6, mat(0xdcd6cc)));
  }
  // Treppe: 16 Steigungen, gerade
  if (stair && stair.stair) {
    const q = stair.rects[0], n = 15, rise = (L.key === 'ug' ? (0 - Y_UG) : Y_OG) / 16, run = (q.z1 - q.z0) / n;
    for (let i = 0; i < n; i++) {
      const z0 = stair.stair === 's' ? q.z0 + i * run : q.z1 - (i + 1) * run;
      group.add(box(R(q.x0 + 0.02, q.x1 - 0.02, z0, z0 + run), y, y + (i + 1) * rise, i % 2 ? oak : wood));
    }
  }
  if (stair && stair.void) {
    // Geländer am Treppenauge zum Korridor hin offen, seitlich Wände
    const q = stair.rects[0];
    group.add(box(R(q.x0, q.x1, q.z0, q.z0 + 0.04), y, y + 1.0, glassMat));
  }
  furnish(L.key, furn, y);
  return { group, furn, level: L };
}

// ---------- Möblierung ----------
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
const wardrobe = (g, q, y, hh = 2.3) => part(g, q.x0, q.x1, q.z0, q.z1, y, y + hh, front);
function wc(g, x, z, y, facing) {
  const q = facing === 'e' || facing === 'w' ? R(x, x + 0.55, z - 0.19, z + 0.19) : R(x - 0.19, x + 0.19, z, z + 0.55);
  part(g, q.x0, q.x1, q.z0, q.z1, y + 0.2, y + 0.42, white);
}
function furnish(key, g, y) {
  if (key === 'eg') {
    // Küche: Zeile an der Nordwand und Insel
    part(g, 11.0, 13.25, 9.25, 9.87, y, y + 0.88, front); part(g, 11.0, 13.25, 9.25, 9.9, y + 0.88, y + 0.91, stone);
    part(g, 12.65, 13.25, 9.25, 9.87, y + 0.91, y + 2.25, front);
    part(g, 11.0, 12.65, 9.25, 9.6, y + 1.5, y + 2.25, front);
    part(g, 10.6, 12.8, 10.8, 11.7, y, y + 0.88, front); part(g, 10.55, 12.85, 10.75, 11.75, y + 0.88, y + 0.91, stone);
    part(g, 11.3, 12.1, 10.95, 11.55, y + 0.911, y + 0.915, mat(0x14161a, { roughness: 0.12 }));
    // Esstisch mit 6 Stühlen
    table(g, R(7.6, 9.7, 10.9, 11.85), y, oak, dark);
    for (const x of [7.95, 8.65, 9.35]) { chair(g, x, 10.7, 's', y); chair(g, x, 12.05, 'n', y); }
    // Wohnen: Sofa mit Blick in den Garten, Salontisch, Sessel, Teppich
    part(g, 4.6, 6.55, 9.35, 10.25, y, y + 0.42, fabric); part(g, 4.6, 6.55, 9.35, 9.55, y + 0.42, y + 0.82, fabric);
    part(g, 4.4, 6.75, 10.45, 12.4, y + 0.016, y + 0.024, mat(0xc9bfae));
    part(g, 5.0, 6.15, 10.75, 11.45, y, y + 0.38, oak);
    part(g, 5.15, 5.95, 12.35, 13.1, y, y + 0.42, fabricLight); part(g, 5.15, 5.95, 12.95, 13.1, y + 0.42, y + 0.8, fabricLight);
    // Entrée: Garderobe
    wardrobe(g, R(9.25, 9.85, 6.6, 9.0), y);
    // Zimmer / Büro: Pult und Daybed
    table(g, R(4.4, 5.1, 6.2, 7.8), y, wood, dark, 0.74);
    part(g, 4.48, 4.52, 6.7, 7.3, y + 0.8, y + 1.15, mat(0x1a1c1f));
    chair(g, 5.4, 7.0, 'w', y);
    part(g, 4.45, 6.45, 8.25, 9.05, y, y + 0.42, fabricLight);
    // Dusche / WC
    const sg = box(R(12.2, 12.24, 5.35, 6.35), y, y + 2.0, glassMat); sg.castShadow = false; g.add(sg);
    part(g, 12.24, 13.25, 5.35, 6.35, y, y + 0.02, white);
    wc(g, 13.25 - 0.55, 7.0, y, 'w');
    part(g, 11.45, 11.95, 5.5, 6.2, y + 0.45, y + 0.85, white);
    // Reduit
    shelf(g, R(12.75, 13.25, 7.7, 9.05), y, 2.2);
  }
  if (key === 'og') {
    bed(g, R(4.45, 5.45, 6.95, 9.0), y, 's', 0xc8d6c9);
    table(g, R(5.3, 6.7, 5.35, 5.95), y, wood, dark, 0.74); chair(g, 6.0, 6.2, 'n', y);
    wardrobe(g, R(7.05, 7.65, 6.4, 8.9), y);
    // Bad
    part(g, 9.3, 11.0, 5.4, 6.15, y, y + 0.56, white);
    part(g, 9.38, 10.92, 5.48, 6.07, y + 0.5, y + 0.565, mat(0xe9eef0, { roughness: 0.1 }));
    const sg = box(R(11.0, 11.04, 7.9, 9.1), y, y + 2.0, glassMat); sg.castShadow = false; g.add(sg);
    part(g, 11.04, 12.0, 7.9, 9.1, y, y + 0.02, white);
    part(g, 9.25, 9.75, 6.7, 8.3, y + 0.45, y + 0.85, white); part(g, 9.25, 9.28, 6.8, 8.2, y + 1.1, y + 1.9, mat(0xd4e3ea, { roughness: 0.05, metalness: 0.2 }));
    wc(g, 12.0 - 0.55, 6.7, y, 'w');
    // Ankleide
    wardrobe(g, R(12.15, 12.75, 5.35, 7.6), y); wardrobe(g, R(12.65, 13.25, 7.6, 9.1), y);
    // Eltern
    bed(g, R(7.0, 9.1, 11.2, 13.0), y, 'e', 0xd9cbb5);
    for (const z of [10.7, 13.05]) part(g, 8.6, 9.05, z, z + 0.42, y, y + 0.5, wood);
    part(g, 4.4, 4.9, 10.8, 13.5, y, y + 0.75, front);
    // Kind 2
    bed(g, R(12.25, 13.25, 11.4, 13.4), y, 's', 0xe3c9b5);
    table(g, R(9.8, 11.4, 13.05, 13.65), y, wood, dark, 0.74); chair(g, 10.6, 12.75, 's', y);
    wardrobe(g, R(11.1, 12.1, 10.6, 11.2), y);
  }
  if (key === 'ug') {
    shelf(g, R(4.35, 4.85, 5.5, 9.0), y); shelf(g, R(4.9, 7.5, 5.35, 5.85), y);
    // Waschen
    part(g, 12.65, 13.25, 5.5, 6.1, y, y + 1.7, mat(0xf4f4f2, { roughness: 0.35 }));
    part(g, 12.65, 13.25, 6.3, 6.9, y, y + 0.9, mat(0xf4f4f2, { roughness: 0.35 }));
    part(g, 12.7, 13.25, 7.1, 7.7, y + 0.6, y + 0.9, steel);
    for (const x of [9.8, 10.4, 11.0, 11.6]) part(g, x, x + 0.02, 6.2, 8.6, y + 1.9, y + 1.92, mat(0xffffff));
    // Hobby: Sofa, Tisch, Fitness
    part(g, 4.45, 6.4, 12.75, 13.6, y, y + 0.42, fabric); part(g, 4.45, 6.4, 13.4, 13.6, y + 0.42, y + 0.8, fabric);
    table(g, R(4.6, 6.2, 10.0, 10.8), y, wood, dark, 0.74);
    part(g, 7.3, 8.8, 11.6, 12.4, y, y + 0.25, dark); part(g, 7.4, 7.6, 11.7, 12.3, y + 0.25, y + 1.2, dark);
    // Technik: Wärmepumpe, Speicher, Verteilung
    part(g, 12.25, 13.15, 12.5, 13.5, y, y + 1.35, mat(0xdfe3e6, { roughness: 0.4 }));
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.9, 24), white); tank.position.set(11.4, y + 0.95, 13.15); tank.castShadow = true; g.add(tank);
    part(g, 9.25, 9.4, 9.6, 10.6, y + 0.9, y + 1.9, mat(0x9aa0a6));
    part(g, 10.1, 11.1, 9.3, 9.6, y + 0.4, y + 1.8, mat(0xcfd5d9));
  }
}

for (const L of levels) {
  const lg = buildLevel(L);
  scene.add(lg.group); levelGroups.push(lg);
}
// Dach: Flachdach begrünt mit Brüstung und PV
const roofG = new THREE.Group(); scene.add(roofG);
{
  roofG.add(box(HOUSE, Y_ROOF, Y_ROOF + SLAB, slabMat));
  roofG.add(box(R(HOUSE.x0 + 0.25, HOUSE.x1 - 0.25, HOUSE.z0 + 0.25, HOUSE.z1 - 0.25), Y_ROOF + SLAB, Y_ROOF + SLAB + 0.08, mat(0x9aa58a)));
  const P = 0.25, top = Y_ROOF + SLAB + 0.35;
  for (const q of [R(HOUSE.x0, HOUSE.x1, HOUSE.z0, HOUSE.z0 + P), R(HOUSE.x0, HOUSE.x1, HOUSE.z1 - P, HOUSE.z1),
    R(HOUSE.x0, HOUSE.x0 + P, HOUSE.z0, HOUSE.z1), R(HOUSE.x1 - P, HOUSE.x1, HOUSE.z0, HOUSE.z1)]) roofG.add(box(q, Y_ROOF + SLAB, top, facadeMat));
  const pv = mat(0x10203c, { roughness: 0.2, metalness: 0.4 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const p = box(R(5.0 + j * 2.0, 6.8 + j * 2.0, 6.2 + i * 1.8, 7.3 + i * 1.8), Y_ROOF + SLAB + 0.2, Y_ROOF + SLAB + 0.25, pv);
    p.rotation.x = -0.18; roofG.add(p);
  }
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
  el.className = 'label ' + group; el.innerHTML = html; labelLayer.appendChild(el);
  const l = { pos, el, group, ...extra }; labels.push(l); return l;
}
const roomCenters = {};
for (const lg of levelGroups) {
  for (const room of lg.level.rooms) {
    const c = centerOf(room.rects); roomCenters[room.id] = { c, level: lg.level.key };
    const a = room.void ? '' : `<span>${roomArea(room).toFixed(1)} m²</span>`;
    const l = addLabel(new THREE.Vector3(c.x, lg.level.y + 0.3, c.z), `<b>${room.name}</b>${a}`, 'room', { level: lg.level.key, id: room.id });
    l.el.addEventListener('click', () => focusRoom(room.id));
  }
}
const siteLabels = [
  [[3.0, 3.2, 2.6], '<b>Carport</b><span>2 Abstellplätze</span>'],
  [[10.3, 0.4, 2.4], '<b>Zugang</b><span>Hauseingang</span>', 1],
  [[8.5, 0.4, 15.6], '<b>Sitzplatz</b><span>ca. 25 m²</span>'],
  [[3.4, 0.4, 14.5], '<b>Garten</b>'],
  [[16.2, 1.0, 17.6], '<b>Hochbeete</b>', 1],
  [[15.9, 1.5, 1.8], '<b>Container · Velos</b>', 1],
  [[-4, 0.3, -5.3], '<b>Winikerstrasse</b><span>Lage angenommen</span>'],
  [[9.25, 0.2, 19.2], `<b>Parzelle ${parcelArea.toFixed(0)} m²</b><span>18.50 x 20.65 m (Form angenommen)</span>`],
];
for (const [p, html, minor] of siteLabels) addLabel(new THREE.Vector3(...p), html, 'site', { minor: !!minor });
addLabel(new THREE.Vector3(8.8, Y_ROOF + 3.6, 9.5), `<b>EFH 5.5 Zimmer</b><span>${fmtM2(netLiving)} netto · UG, EG, OG</span>`, 'building');
addLabel(new THREE.Vector3(2.2, 0.2, 12.5), `<b>Baubereich</b><span>Grenzabstand ${ZONE.abstand.toFixed(1)} m</span>`, 'site zone', { minor: true });
addLabel(new THREE.Vector3(-3, 1.3, 2.5), '<b>N</b>', 'north');

const dims = new THREE.Group(); scene.add(dims);
const dimMat = new THREE.MeshBasicMaterial({ color: 0x2e2629 });
function dim(x0, z0, x1, z1, y = 0.1) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), t = 0.04, k = 0.16;
  const mk = (q) => { const m = box(q, y, y + 0.012, dimMat); m.castShadow = m.receiveShadow = false; dims.add(m); };
  mk(alongX ? R(x0, x1, z0 - t / 2, z0 + t / 2) : R(x0 - t / 2, x0 + t / 2, z0, z1));
  for (const a of alongX ? [x0, x1] : [z0, z1]) mk(alongX ? R(a - t / 2, a + t / 2, z0 - k, z0 + k) : R(x0 - k, x0 + k, a - t / 2, a + t / 2));
  addLabel(new THREE.Vector3((x0 + x1) / 2, y + 0.05, (z0 + z1) / 2), `${L.toFixed(2)} m`, 'dim');
}
dim(PARCEL.x0, PARCEL.z1 + 0.9, PARCEL.x1, PARCEL.z1 + 0.9);
dim(PARCEL.x1 + 0.9, PARCEL.z0, PARCEL.x1 + 0.9, PARCEL.z1);
dim(HOUSE.x0, HOUSE.z0 - 0.5, HOUSE.x1, HOUSE.z0 - 0.5, Y_ROOF + 0.8);
dim(HOUSE.x1 + 0.5, HOUSE.z0, HOUSE.x1 + 0.5, HOUSE.z1, Y_ROOF + 0.8);
dim(PARCEL.x0, 11.5, HOUSE.x0, 11.5);
dim(HOUSE.x1, 7.5, PARCEL.x1, 7.5);
dim(7.0, PARCEL.z0, 7.0, HOUSE.z0);
dim(13.0, HOUSE.z1, 13.0, PARCEL.z1);
let dimsOn = true;

// ---------- Ansichten und Animation ----------
const ORDER = ['ug', 'eg', 'og', 'roof'];
const groupsByKey = { ug: levelGroups[0].group, eg: levelGroups[1].group, og: levelGroups[2].group, roof: roofG };
const offs = { ug: 0, eg: 0, og: 0, roof: 0 };
let view = 'haus';
const viewIndex = () => (view === 'haus' ? 3 : ORDER.indexOf(view));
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
    if (l.group === 'site' && l.minor && view !== 'eg') show = 0;
    else if (l.group === 'room') show = view === l.level ? 1 : 0;
    else if (l.group === 'building') show = view === 'haus' ? 1 : 0;
    else if (l.group === 'dim') show = dimsOn && dist < 60 && (l.pos.y < 1 || vi === 3) ? 1 : 0;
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
  haus: () => [[-14 * far(), 17 * far(), 36 * far()], [9, 1.5, 9]],
  ug: () => [[1 * far(), 19 * far(), 26 * far()], [8.8, Y_UG, 9.5]],
  eg: () => [[1 * far(), 19 * far(), 26 * far()], [8.8, 0, 9.5]],
  og: () => [[1 * far(), 21 * far(), 26 * far()], [8.8, Y_OG, 9.5]],
};
const LEVEL_TEXT = {
  haus: ['Parzelle und Haus', `${parcelArea.toFixed(0)} m² Bauland, EFH 9.60 x 9.00 m mit Carport und Garten`],
  ug: ['Untergeschoss', `Keller, Waschen, Hobby, Technik · ${fmtM2(netUG)} netto, nicht anrechenbar`],
  eg: ['Erdgeschoss', `Wohnen / Essen / Kochen, Zimmer, Dusche/WC · ${fmtM2(levelNet('eg'))} netto`],
  og: ['Obergeschoss', `Eltern, 2 Kinderzimmer, Bad, Ankleide · ${fmtM2(levelNet('og'))} netto`],
};
function setView(k, flyTo = true) {
  view = k;
  document.querySelectorAll('.chip.view, #bar .view').forEach((b) => b.classList.toggle('on', b.dataset.v === k));
  document.querySelectorAll('.lvl').forEach((s) => { s.style.display = k === 'haus' || s.dataset.l === k ? '' : 'none'; });
  if (!flyTo) return;
  stop(); setActive(null);
  setCaption(...LEVEL_TEXT[k]);
  const [p, t] = VIEWS[k]();
  fly(p, t, 1500, token);
}
function setActive(id) {
  activeRoom = id;
  for (const [k, m] of Object.entries(roomMats)) { m.emissive.setHex(k === id ? 0x7a5a46 : 0x000000); m.emissiveIntensity = 0.25; }
  document.querySelectorAll('.chip[data-id]').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
}
function findRoom(id) { for (const L of levels) for (const q of L.rooms) if (q.id === id) return [q, L]; return [null, null]; }
async function focusRoom(id) {
  const [room, L] = findRoom(id);
  if (!room) return;
  stop(); const tk = token;
  setView(L.key, false); setActive(id);
  setCaption(`${room.name}${room.void ? '' : ' · ' + roomArea(room).toFixed(1) + ' m²'}`, `${L.name} · ${room.note}`);
  const c = roomCenters[id].c;
  await fly([c.x - 2.5, L.y + (narrow() ? 17 : 10), c.z + (narrow() ? 9 : 7)], [c.x, L.y, c.z], 1400, tk);
}
const playBtn = document.getElementById('play');
function stop() { token++; playing = false; playBtn.textContent = 'Tour starten'; }

async function tour() {
  token++; const tk = token; playing = true; playBtn.textContent = 'Tour anhalten';
  const f = far();
  setActive(null); setView('haus', false);
  setCaption('Bauland Winikerstrasse, Uster', "382 m², CHF 1'250'000, voll erschlossen");
  if (!await fly([-30 * f, 26 * f, 50 * f], [9, 1, 9], 1600, tk)) return;
  if (!await fly([30 * f, 22 * f, 48 * f], [9, 1, 9], 6500, tk)) return;
  setCaption('Von der Strasse', 'Carport mit 2 Plätzen, Zugang zur Haustür, Container- und Veloplatz');
  if (!await fly([4, 4.5, -12], [9, 1.5, 6], 3500, tk)) return;
  if (!await sleep(1500, tk)) return;
  setCaption('Garten im Süden', 'Sitzplatz vor dem Wohnen, Rasen, Hochbeete, Hecke an der Grenze');
  if (!await fly([16 * f, 6, 31 * f], [8, 1, 14], 3500, tk)) return;
  if (!await sleep(1500, tk)) return;
  for (const k of ['og', 'eg', 'ug']) {
    setView(k, false); setCaption(...LEVEL_TEXT[k]);
    const [p, t] = VIEWS[k]();
    if (!await fly(p, t, 2600, tk)) return;
    if (!await sleep(2600, tk)) return;
  }
  setView('haus', false);
  setCaption(`AZ ${(anrechenbar / parcelArea * 100).toFixed(1)} % von max. 40 %`, `Anrechenbar ${fmtM2(anrechenbar)} in EG und OG. Erstellung grob ${fill.COST_TOTAL}`);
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
chips.innerHTML = levels.map((L) => `<div class="lvl" data-l="${L.key}"><h3>${L.name}<i>${fmtM2(levelNet(L.key))}</i></h3><div class="chiprow">${
  L.rooms.filter((q) => !q.void).map((q) => `<button class="chip" data-id="${q.id}">${q.name}<i>${roomArea(q).toFixed(1)}</i></button>`).join('')}</div></div>`).reverse().join('');
chips.querySelectorAll('.chip[data-id]').forEach((b) => b.addEventListener('click', () => focusRoom(b.dataset.id)));
const groupsEl = document.getElementById('groups');
groupsEl.innerHTML = facts.gruppen.map((g, i) => `
  <details ${i < 2 ? 'open' : ''}><summary>${g.titel}</summary>
  <dl>${g.zeilen.map(([k, w]) => `<div><dt>${k}</dt><dd>${fill[w] || w}</dd></div>`).join('')}</dl></details>`).join('');
document.getElementById('kNet').textContent = fmtM2(netLiving);
document.getElementById('kZi').textContent = `${zimmer.toFixed(1)} Zi`;
document.getElementById('kCost').textContent = `${mio(totLo)} bis ${mio(totHi)} Mio.`;
document.getElementById('kAz').textContent = `${(anrechenbar / parcelArea * 100).toFixed(1)} %`;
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
  const targets = pickTargets.filter((m) => m.parent === groupsByKey[view]);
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

camera.position.set(-30, 26, 50); controls.target.set(9, 1, 9);
frame();
window.__app = {
  stop, setView, focusRoom, camera, controls,
  setSun(h, m) { if (m !== undefined) { setMonth(m); monthSel.value = m; } sunHour = h; sunInput.value = h; applySun(); },
  stats: { parcelArea, anrechenbar, netLiving, netUG, volume, bkpLo, bkpHi, totLo, totHi, zimmer },
};
const startView = new URLSearchParams(location.search).get('v');
if (matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash === '#still' || startView) {
  const k = VIEWS[startView] ? startView : 'haus';
  setView(k, false); setCaption(...LEVEL_TEXT[k]);
  const [p, t] = VIEWS[k](); camera.position.set(...p); controls.target.set(...t);
  playBtn.textContent = 'Tour starten';
} else {
  tour();
}
