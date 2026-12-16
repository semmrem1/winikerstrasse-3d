// Bauland Winikerstrasse, 8610 Uster: Machbarkeitsstudie EFH 5.5 Zimmer.
// Quelle Parzelle: Homegate-Inserat 4003633099 (VZ VermögensZentrum, Stand 15.12.2026):
// Grundstücksfläche 382 m², Kaufpreis CHF 1'250'000, voll erschlossen.
// Form und Lage gemäss Katasterplan (Parzelle B3568) und Luftbildern aus dem Inserat. Nachbarhäuser geschätzt.
// Abstände gemäss Auskunft Stadt Uster (Baubewilligungen, 16.12.2026): Grundabstand 5.0 m (BZO Art. 29/45, W2/40),
// zur Winikerstrasse gilt die Verkehrsbaulinie (RRB Nr. 2742/1922) statt eines Strassenabstands. Lage der Baulinie aus dem
// ÖREB-Plan 1:500 der Stadt abgegriffen: parallel zur Strassengrenze, ca. 5.9 m in der Parzelle. Fussweg: Wegabstand 3.5 m (§ 265 PBG).
// Koordinaten in Metern im Hausraster: x entlang der Strasse nach Süden, z in die Parzelle nach Westen.

export const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

// Katasterplan GIS (Parzelle B3568): Punkte in Pixeln des Planausschnitts, Norden oben.
// Massstab über die Fläche kalibriert (382 m²), lokales System entlang der Strasse:
// x = entlang der Winikerstrasse nach Süden (ab Grenzpunkt B), z = rechtwinklig in die Parzelle nach Westen.
export const PLAN = {
  B: [1205, 115], C: [1518, 695], D: [1042, 990], A: [405, 548],
  z0: 0.2,   // Lage der Strassengrenze im Hausraster
};
const ap = [PLAN.A, PLAN.B, PLAN.C, PLAN.D];
let areaPx = 0;
for (let i = 0; i < 4; i++) { const [x1, y1] = ap[i], [x2, y2] = ap[(i + 1) % 4]; areaPx += x1 * y2 - x2 * y1; }
export const PX_PER_M = Math.sqrt(Math.abs(areaPx) / 2 / 382);
const ul = Math.hypot(PLAN.C[0] - PLAN.B[0], PLAN.C[1] - PLAN.B[1]);
const U = [(PLAN.C[0] - PLAN.B[0]) / ul, (PLAN.C[1] - PLAN.B[1]) / ul], W = [-U[1], U[0]];
// Plan-Pixel -> lokale Meter {x, z}
export const P = (px, py) => {
  const mx = (px - PLAN.B[0]) / PX_PER_M, my = (py - PLAN.B[1]) / PX_PER_M;
  return { x: mx * U[0] + my * U[1], z: mx * W[0] + my * W[1] + PLAN.z0 };
};
// Plan-Richtung -> lokale Richtung
export const dirP = (dx, dy) => { const l = Math.hypot(dx, dy); dx /= l; dy /= l; return { x: dx * U[0] + dy * U[1], z: dx * W[0] + dy * W[1] }; };
// Himmelsrichtungen im lokalen System (Plan: Norden oben)
export const NORTH_L = dirP(0, -1), EAST_L = dirP(1, 0);
export const PARCEL_POLY = [P(...PLAN.A), P(...PLAN.B), P(...PLAN.C), P(...PLAN.D)];
const xs = PARCEL_POLY.map((p) => p.x), zs = PARCEL_POLY.map((p) => p.z);
export const PARCEL = R(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs));   // Hüllrechteck

// Baurecht: BZO Uster Art. 29 für W2/40 (von der Stadt bestätigt), Verkehrsbaulinie Winikerstrasse, § 265 PBG für den Fussweg.
// strasse = Abstand der Baulinie von der Strassengrenze B-C (aus dem ÖREB-Plan, Genauigkeit ca. ±0.3 m)
export const ZONE = { name: 'W2/40', az: 0.4, abstand: 5.0, strasse: 5.9, weg: 3.5, baulinie: 'RRB Nr. 2742/1922' };

// Hauskörper: Haupthaus 8.80 x 6.55 m mit Satteldach (First parallel zur Strasse) und Anbau 5.00 x 1.85 m zum Garten
// (2 Geschosse, Flachdach als Dachterrasse). Aussenwand 35 cm, Innenwände 15 cm.
export const MAIN = R(5.0, 13.8, 6.2, 12.75);
export const ANNEX = R(5.0, 10.0, 12.75, 14.6);
export const HOUSE_RECTS = [MAIN, ANNEX];
export const INNER_RECTS = [R(5.35, 13.45, 6.55, 12.4), R(5.35, 9.65, 12.4, 14.25)];
export const DG_HOUSE = [MAIN];
export const DG_INNER = [R(5.35, 13.45, 6.55, 12.4)];
export const HOUSE = R(5.0, 13.8, 6.2, 14.6);   // Hüllrechteck

// Geschosshöhen (Oberkante Rohboden EG = 0), lichte Raumhöhen
export const SLAB = 0.3;
export const H_UG = 2.4, H_EG = 2.6, H_OG = 2.5;
export const Y_UG = -(H_UG + SLAB);   // -2.70
export const Y_EG = 0;
export const Y_OG = H_EG + SLAB;      // 2.90
export const Y_DG = Y_OG + H_OG + SLAB; // 5.70
// Satteldach: Kniestock 0.90 m an der Fassadenflucht, Neigung 40°, First über der Hausmitte
export const ROOF = { knee: 0.9, pitch: 40, zr: (MAIN.z0 + MAIN.z1) / 2, over: 0.5, gable: 0.35 };
export const LUKARNE = R(5.7, 8.7, 10.9, 12.75);   // Giebellukarne zur Dachterrasse (max. 1/3 der Fassade)
const T = Math.tan(ROOF.pitch * Math.PI / 180);
// lichte Höhe im DG über Boden (vereinfachte Dachunterseite)
export const dgHeight = (z, x) => {
  let h = ROOF.knee + T * Math.min(z - MAIN.z0, MAIN.z1 - z);
  if (x !== undefined && x >= LUKARNE.x0 && x <= LUKARNE.x1 && z >= LUKARNE.z0) h = Math.max(h, 2.5);
  return Math.max(0.3, h);
};

// U-Treppe (2.40 x 3.00 m) an der Nordostecke: UG->EG->OG->DG gleichläufig übereinander, Podest auf der Strassenseite,
// Antritt (westlicher Lauf) und Austritt (östlicher Lauf) beide zur Diele hin (z = 9.55).
export const CORE = R(5.35, 7.75, 6.55, 9.55);
export const STAIR = { flightW: R(5.37, 6.48, 7.8, 9.55), flightE: R(6.62, 7.73, 7.8, 9.55), landing: R(5.35, 7.75, 6.55, 7.8), wall: R(6.5, 6.6, 7.8, 9.55) };

// Möblierung als Daten (gleich für 3D und Pläne)
const F = (t, x0, x1, z0, z1, o = {}) => ({ t, ...R(x0, x1, z0, z1), ...o });
const chair = (x, z, dir) => ({ t: 'chair', ...R(x - 0.22, x + 0.22, z - 0.22, z + 0.22), dir });

// Fenster: [Fassade, von, bis, Lage der Aussenflucht, Art]; Fassade n = Strasse, s = Garten, w = Nord, e = Süd
// Art: 'full' raumhoch, 'sill' mit Brüstung, 'ls' Lichtschacht (UG), 'gable' Giebelfenster (DG), 'door' Tür
const ug = {
  key: 'ug', name: 'Untergeschoss', short: 'UG', y: Y_UG, h: H_UG,
  rooms: [
    { id: 'treppeUG', name: 'Treppe', floor: 'beton', stair: true, rects: [CORE], note: 'U-Treppe ins EG' },
    { id: 'keller', name: 'Keller / Vorrat', floor: 'beton', rects: [R(7.9, 9.65, 6.55, 9.55)], note: 'Regale, Vorrat' },
    { id: 'technik', name: 'Technik', floor: 'beton', rects: [R(9.8, 11.5, 6.55, 9.55)], note: 'Sole-Wasser-Wärmepumpe mit Erdsonde, Speicher, Verteiler Bodenheizung, Elektro' },
    { id: 'waschen', name: 'Waschen / Trocknen', floor: 'platten', rects: [R(11.65, 13.45, 6.55, 9.55)], note: 'Waschturm, Ausguss, Lichtschacht nach Süden' },
    { id: 'vorraum', name: 'Vorraum', floor: 'beton', rects: [R(5.35, 9.65, 9.7, 10.9)], note: 'Antritt der Treppe, Zugang Büro' },
    { id: 'bueroUG', name: 'Büro', floor: 'parkett', rects: [R(5.35, 9.65, 11.05, 14.25)], note: 'Homeoffice mit Lichtschacht auf der Nordseite (Fenster 2.50 x 0.80 m)' },
    { id: 'hobby', name: 'Hobby / Gäste', floor: 'parkett', rects: [R(9.8, 13.45, 9.7, 12.4)], note: 'Gäste oder Fitness, Lichtschacht nach Süden, erschliesst Technik und Waschen' },
  ],
  openings: [R(5.35, 7.75, 9.55, 9.7), R(9.65, 9.8, 9.85, 10.75), R(6.0, 6.8, 10.9, 11.05), R(8.4, 9.2, 9.55, 9.7), R(10.2, 11.0, 9.55, 9.7), R(12.1, 12.9, 9.55, 9.7)],
  windows: [['w', 11.5, 14.0, 5.0, 'ls'], ['e', 7.2, 8.8, 13.8, 'ls'], ['e', 10.2, 12.0, 13.8, 'ls']],
  furn: [
    F('shelf', 7.9, 8.35, 6.7, 9.4), F('shelf', 9.2, 9.65, 6.7, 9.4),
    F('wp', 9.85, 10.75, 6.6, 7.5), F('tank', 10.72, 11.38, 6.72, 7.38), F('tall', 9.8, 9.95, 8.2, 9.3), F('box', 10.9, 11.45, 8.9, 9.5),
    F('wm', 12.85, 13.45, 6.6, 7.2), F('basin', 12.9, 13.45, 7.9, 8.5), F('shelf', 11.65, 12.1, 6.6, 7.8),
    F('desk', 5.4, 6.1, 11.6, 13.6), chair(6.5, 12.6, 'w'), F('shelf', 9.2, 9.65, 11.2, 13.2),
    F('sofa', 10.2, 12.6, 11.5, 12.35, { back: 's' }), F('coffee', 10.9, 11.8, 10.3, 10.9),
  ],
};

const egBase = {
  key: 'eg', name: 'Erdgeschoss', short: 'EG', y: Y_EG, h: H_EG,
  door: ['n', 8.6, 9.5, 6.2],
};
const egRoomsCommon = [
  { id: 'treppeEG', name: 'Treppe', floor: 'parkett', stair: true, open: true, rects: [CORE], note: 'U-Treppe: hoch ins OG, Ankunft aus dem UG' },
  { id: 'entree', name: 'Entrée / Garderobe', floor: 'parkett', rects: [R(7.9, 9.65, 6.55, 9.55)], note: 'Hauseingang von der Strasse, Garderobenschrank 2.70 m' },
  { id: 'wc', name: 'Gäste-WC', floor: 'nass', rects: [R(9.8, 11.2, 6.55, 8.1)], note: 'WC mit Handwaschbecken' },
  { id: 'diele', name: 'Diele', floor: 'parkett', rects: [R(5.35, 9.65, 9.7, 10.75)], note: 'Verbindet Eingang, Treppe, Wohnzimmer und Essküche' },
  { id: 'wohnzimmer', name: 'Wohnzimmer', floor: 'parkett', count: 1, rects: [R(5.35, 9.65, 10.9, 14.25)], note: 'Sofa mit Blick zum Garten, 2 Sessel, Fenster nach Norden, Westen und zur Terrasse' },
];
const egOpeningsCommon = [
  R(5.35, 7.75, 9.55, 9.7),    // Treppe -> Diele
  R(8.45, 9.55, 9.55, 9.7),    // Entrée -> Diele
  R(9.65, 9.8, 6.9, 7.7),      // Entrée -> WC
  R(6.0, 9.5, 10.75, 10.9),    // Diele -> Wohnzimmer (offen)
  R(9.65, 9.8, 9.8, 10.7),     // Diele -> Essküche
  R(9.65, 9.8, 11.0, 12.3),    // Wohnzimmer -> Essküche (offen)
];
const egWindows = [['n', 10.2, 10.8, 6.2, 'sill'], ['e', 7.3, 8.8, 13.8, 'sill'], ['e', 10.6, 12.2, 13.8, 'full'],
  ['s', 10.0, 13.2, 12.75, 'full'], ['s', 5.6, 9.4, 14.6, 'full'], ['w', 11.3, 14.0, 5.0, 'full'], ['w', 9.85, 10.6, 5.0, 'sill'], ['e', 13.0, 14.2, 10.0, 'full']];
const egFurnCommon = [
  F('wardrobe', 7.9, 8.4, 6.7, 9.4), F('mirror', 9.62, 9.65, 8.0, 9.2),
  F('wc', 10.65, 11.2, 7.1, 7.48, { dir: 'w' }), F('basin', 9.8, 10.15, 6.6, 7.0),
  F('sofa', 5.5, 7.9, 11.0, 11.9, { back: 'n' }), F('coffee', 6.1, 7.2, 12.3, 13.0), F('rug', 5.9, 8.2, 12.1, 13.9),
  F('armchair', 8.4, 9.2, 12.0, 12.8, { back: 'e' }), F('armchair', 8.4, 9.2, 13.1, 13.9, { back: 'e' }),
];
// Variante A: Reduit (Tiefe wie die Treppe nicht möglich, daher 1.40 x 1.30 m), L-Küche ohne Insel, Tisch für 8 mit Sitzbank
export const egVariants = {
  A: { ...egBase, variant: 'A', title: 'Reduit, L-Küche, Tisch für 8',
    rooms: [...egRoomsCommon,
      { id: 'reduit', name: 'Reduit', floor: 'platten', rects: [R(9.8, 11.2, 8.25, 9.55)], note: 'Vorratsraum direkt an der Küche' },
      { id: 'esskuecheA', name: 'Essküche', floor: 'parkett', count: 0.5, rects: [R(11.35, 13.45, 6.55, 9.7), R(9.8, 13.45, 9.7, 12.4)], note: 'L-Küche ca. 4 m mit Hochschränken, Spüle am Strassenfenster, Esstisch 2.20 m mit Sitzbank am Gartenfenster: 8 Plätze' },
    ],
    openings: [...egOpeningsCommon, R(10.1, 10.9, 9.55, 9.7)],
    windows: [...egWindows, ['n', 11.8, 12.9, 6.2, 'sill']],
    tiles: [R(11.35, 13.45, 6.55, 9.7), R(9.8, 11.35, 9.7, 10.3), R(11.35, 13.45, 9.7, 10.3)],   // Platten in der Küchenzone bis ins Reduit
    furn: [...egFurnCommon,
      F('counter', 11.35, 13.45, 6.55, 7.15, { sink: [12.0, 12.6] }), F('counter', 12.85, 13.45, 7.15, 9.0, { cook: true }), F('tall', 12.85, 13.45, 9.0, 10.2),
      F('shelf', 9.8, 10.2, 8.3, 9.5), F('shelf', 10.8, 11.2, 8.3, 9.5),
      F('table', 10.1, 12.3, 10.75, 11.65), F('bench', 10.0, 12.4, 11.8, 12.35, { back: 's' }),
      chair(10.45, 10.52, 's'), chair(11.2, 10.52, 's'), chair(11.95, 10.52, 's'), chair(12.55, 11.2, 'w')],
  },
  // Variante B: Kochinsel statt Reduit (Vorratsschrank), Tisch für 8 mit Sitzbank
  B: { ...egBase, variant: 'B', title: 'Kochinsel, Vorratsschrank, Tisch für 8',
    rooms: [...egRoomsCommon,
      { id: 'esskuecheB', name: 'Essküche', floor: 'parkett', count: 0.5, rects: [R(11.35, 13.45, 6.55, 8.25), R(9.8, 13.45, 8.25, 12.4)], note: 'Küchenzeile 3.05 m am Südfenster, Kochinsel 1.60 m, Hochschränke mit Vorratsschrank statt Reduit, Esstisch 2.20 m mit Sitzbank: 8 Plätze' },
    ],
    openings: [...egOpeningsCommon],
    windows: egWindows,
    tiles: [R(11.35, 13.45, 6.55, 8.25), R(9.8, 13.45, 8.25, 10.2)],   // Platten rund um die Kochinsel
    furn: [...egFurnCommon,
      F('tall', 11.35, 12.85, 6.55, 7.15), F('counter', 12.85, 13.45, 6.55, 9.6, { sink: [7.8, 8.4] }),
      F('island', 10.8, 11.7, 8.1, 9.7, { cook: true }),
      F('table', 10.1, 12.3, 11.0, 11.8), F('bench', 10.0, 12.4, 11.85, 12.4, { back: 's' }),
      chair(10.45, 10.78, 's'), chair(11.2, 10.78, 's'), chair(11.95, 10.78, 's'), chair(12.55, 11.4, 'w')],
  },
};

const og = {
  key: 'og', name: 'Obergeschoss', short: 'OG', y: Y_OG, h: H_OG,
  rooms: [
    { id: 'treppeOG', name: 'Treppe', floor: 'parkett', stair: true, open: true, rects: [CORE], note: 'U-Treppe ins DG' },
    { id: 'flur', name: 'Flur', floor: 'parkett', rects: [R(5.35, 11.1, 9.7, 10.9)], note: 'Erschliesst Kinderzimmer, Zimmer und Kinderbad' },
    { id: 'badKinder', name: 'Bad Kinder', suite: 'kinder', floor: 'nass', rects: [R(7.9, 10.05, 6.55, 9.55)], note: 'Badewanne quer unter dem Fenster, Lavabo, WC' },
    { id: 'kind1', name: 'Kind 1', suite: 'kinder', floor: 'parkett', count: 1, rects: [R(10.2, 13.45, 6.55, 9.55)], note: 'Fenster zur Strasse und nach Süden' },
    { id: 'kind2', name: 'Kind 2', suite: 'kinder', floor: 'parkett', count: 1, rects: [R(5.35, 9.65, 11.05, 14.25)], note: 'Fenster nach Norden und zum Garten' },
    { id: 'zimmer3', name: 'Zimmer', floor: 'parkett', count: 1, rects: [R(11.25, 13.45, 9.7, 12.4), R(9.8, 11.25, 11.05, 12.4)], note: 'Gäste, Spielzimmer oder zweites Büro, Fenster nach Süden und Westen' },
  ],
  openings: [R(5.35, 7.75, 9.55, 9.7), R(8.4, 9.2, 9.55, 9.7), R(10.3, 11.0, 9.55, 9.7), R(5.6, 6.4, 10.9, 11.05), R(11.1, 11.25, 9.85, 10.65)],
  windows: [['n', 8.6, 9.6, 6.2, 'sill'], ['n', 10.5, 12.3, 6.2, 'sill'], ['e', 7.2, 8.8, 13.8, 'sill'], ['e', 10.2, 12.0, 13.8, 'sill'],
    ['s', 11.6, 13.2, 12.75, 'sill'], ['s', 7.0, 9.4, 14.6, 'sill'], ['w', 11.6, 13.6, 5.0, 'sill'], ['w', 9.85, 10.6, 5.0, 'sill']],
  furn: [
    F('tub', 8.1, 9.85, 6.6, 7.35), F('wc', 7.9, 8.45, 8.55, 8.93, { dir: 'e' }), F('basin', 9.55, 10.05, 7.9, 9.1),
    F('bed', 12.45, 13.45, 6.65, 8.65, { head: 'n' }), F('desk', 10.3, 11.7, 6.55, 7.15), chair(11.0, 7.45, 'n'), F('wardrobe', 11.2, 12.4, 8.95, 9.55),
    F('bed', 5.4, 6.4, 12.15, 14.15, { head: 's' }), F('desk', 7.6, 9.4, 13.65, 14.25), chair(8.5, 13.35, 's'), F('wardrobe', 7.0, 9.4, 11.05, 11.65),
    F('sofa', 11.4, 13.3, 11.6, 12.35, { back: 's' }), F('desk', 12.85, 13.45, 9.8, 11.2), chair(12.5, 10.5, 'e'),
  ],
};

const dg = {
  key: 'dg', name: 'Dachgeschoss', short: 'DG', y: Y_DG, h: 3.7, roofed: true,
  rooms: [
    { id: 'treppeDG', name: 'Treppenauge', void: true, rects: [CORE], note: 'Ankunft der Treppe' },
    { id: 'galerie', name: 'Galerie', suite: 'eltern', floor: 'parkett', rects: [R(5.35, 7.75, 9.7, 12.4)], note: 'Mit Giebellukarne und Tür zur Dachterrasse' },
    { id: 'flurDG', name: 'Flur', suite: 'eltern', floor: 'parkett', rects: [R(7.9, 10.35, 9.7, 10.9)], note: 'Privater Flur der Eltern-Suite' },
    { id: 'badEltern', name: 'Bad Eltern', suite: 'eltern', floor: 'nass', rects: [R(7.9, 10.35, 6.55, 9.55)], note: 'Dusche, WC, Doppellavabo, Dachflächenfenster' },
    { id: 'ankleide', name: 'Ankleide', suite: 'eltern', floor: 'parkett', rects: [R(7.9, 10.35, 11.05, 12.4)], note: 'Schränke unter der Dachschräge' },
    { id: 'eltern', name: 'Eltern', suite: 'eltern', floor: 'parkett', count: 1, rects: [R(10.5, 13.45, 6.55, 12.4)], note: 'Schlafzimmer unter dem First, grosses Giebelfenster nach Süden' },
  ],
  openings: [R(5.35, 7.75, 9.55, 9.7), R(7.75, 7.9, 9.8, 10.8), R(8.4, 9.2, 9.55, 9.7), R(8.5, 9.3, 10.9, 11.05), R(10.35, 10.5, 9.85, 10.75)],
  windows: [['w', 9.75, 11.0, 5.0, 'gable'], ['e', 8.3, 10.65, 13.8, 'gable'], ['s', 6.0, 8.4, 12.75, 'door']],
  roofWindows: [R(9.13, 9.91, 6.95, 7.8)],
  furn: [
    F('shower', 9.15, 10.35, 8.35, 9.55, { glass: 'w' }), F('basin2', 7.9, 8.4, 8.2, 9.5), F('wc', 9.8, 10.35, 7.55, 7.93, { dir: 'w' }),
    F('wardrobe', 7.9, 10.35, 11.85, 12.4, { h: 1.4 }), F('wardrobe', 9.75, 10.35, 11.05, 11.85, { h: 2.1 }),
    F('armchair', 5.9, 6.7, 10.0, 10.8, { back: 'n' }), F('side', 6.85, 7.25, 10.2, 10.6),
    F('bed', 10.55, 12.65, 7.7, 9.5, { head: 'w' }), F('side', 10.55, 10.95, 7.25, 7.65), F('side', 10.55, 10.9, 9.55, 9.85),
    F('sideboard', 11.0, 12.8, 11.85, 12.35), F('armchair', 12.5, 13.3, 10.6, 11.4, { back: 'e' }),
  ],
};

export const levels = [ug, egVariants.A, og, dg];

// Haus um 5 cm nach Süden verschoben (Reserve zur Nordgrenze); alle Haus- und Raumkoordinaten oben sind vor der Verschiebung notiert
export const DX = 0.05;
{
  const seen = new Set();
  const sh = (q) => { if (!q || seen.has(q)) return; seen.add(q); q.x0 += DX; q.x1 += DX; };
  const shWin = (w) => { if (seen.has(w)) return; seen.add(w); if (w[0] === 'n' || w[0] === 's') { w[1] += DX; w[2] += DX; } else w[3] += DX; };
  [MAIN, ANNEX, CORE, LUKARNE, ...INNER_RECTS, ...DG_INNER, ...Object.values(STAIR)].forEach(sh);
  HOUSE.x0 += DX; HOUSE.x1 += DX;
  for (const L of [ug, egVariants.A, egVariants.B, og, dg]) {
    for (const r of L.rooms) r.rects.forEach(sh);
    (L.openings || []).forEach(sh); (L.tiles || []).forEach(sh); (L.furn || []).forEach(sh); (L.roofWindows || []).forEach(sh);
    (L.windows || []).forEach(shWin); if (L.door) shWin(L.door);
  }
}

// Umgebung (Terrain auf Kote 0), Hausraster
export const site = {
  parking: R(12.6, 17.4, 0.6, 5.6),      // 2 offene Parkplätze im Süden beim Fussweg (vor der Baulinie kein Carport, nur ausnahmsweise)
  path: R(8.55, 9.65, 0.2, 6.2),         // Zugang zur Haustür
  drive: R(9.65, 12.6, 4.6, 5.6),        // Verbindung Parkplätze - Eingang
  terrace: [R(10.0, 13.8, 12.75, 16.0), R(5.0, 10.0, 14.6, 16.0)],   // Sitzplatz Südwest
  beet: R(1.2, 4.4, 17.0, 20.2),         // Hochbeete
  probe: { x: 3.0, z: 15.0 },            // Erdsonde
};

// Strassen und Wege aus dem Katasterplan (Pixel), nach Norden und Süden verlängert
export const roads = {
  // Westgrenze Strassenparzelle (= Parzellengrenze B-C) und Trottoirkante
  edgeW: [[1150, 10], [1205, 115], [1518, 695], [1535, 740], [1680, 990], [1730, 1084]],
  curb: [[1212, 8], [1520, 560], [1660, 860], [1750, 1080]],
  edgeE: [[1436, 8], [1660, 425], [1795, 675], [1904, 830]],
  // Fussweg entlang der Südgrenze C-D, dann nach Süden
  lane: [[1518, 695], [1535, 740], [1110, 1010], [1100, 1300], [1030, 1300], [1042, 990]],
};

// Angrenzende Häuser: aus Katasterplan (Grundrissecken) und Luftbildern (Tiefe, Dach) geschätzt
// p0, p1: Ecken einer Fassade (Plan-Pixel oder lokal), d: Tiefe in m, dir: Richtung der Tiefe (Plan-Pixel)
export const neighbours = [
  { name: 'Nachbar Nordwest', p0: [707, 240], p1: [970, 97], dirPx: [-0.478, -0.879], d: 11.0, eave: 6.0, roof: 'gable', ridge: 'd', wall: 0xf1ede6, roofC: 0x6d5a4e, shutters: 0xa8423a },
  { name: 'Nachbar Südwest', p0: [485, 905], p1: [770, 960], dirPx: [-0.190, 0.982], d: 10.0, eave: 6.2, roof: 'gable', ridge: 'w', wall: 0xf4f1ea, roofC: 0x5d4a40, pv: true, shutters: 0xa8423a },
  { name: 'Nachbar Ost', p0: [1792, 540], p1: [1792 + 0.797 * 11 * 36.14, 540 - 0.605 * 11 * 36.14], dirPx: [0.573, 0.819], d: 10.0, eave: 6.0, roof: 'gable', ridge: 'w', wall: 0xf3efe8, roofC: 0x6b4e42 },
];
// Weitere Häuser in lokalen Metern [x0, x1, z0, z1], aus den Luftbildern geschätzt
export const neighboursL = [
  { name: 'Nachbar Süd', q: R(24.8, 34.5, 3.7, 14.7), eave: 6.4, roof: 'hip', wall: 0xf2eee6, roofC: 0x5f4b41, shutters: 0x56705a },
  { name: '', q: R(-27, -17, 4.5, 13.5), eave: 6.0, roof: 'gable', ridge: 'd', wall: 0xf3ede2, roofC: 0x6a5244 },
  { name: '', q: R(-5.7, 7.5, 36, 46), eave: 6.2, roof: 'gable', ridge: 'w', wall: 0xf4f2ee, roofC: 0x3d4146 },
  { name: '', q: R(-10, 3, -34, -22), eave: 9.0, roof: 'flat', wall: 0xf6f5f2, roofC: 0x9a8a72 },
  { name: '', q: R(31, 41, -19, -8), eave: 6.4, roof: 'hip', wall: 0xf1ebe2, roofC: 0x6e5649 },
  { name: '', q: R(38, 47, 4, 13), eave: 6.0, roof: 'gable', ridge: 'w', wall: 0xf3eee6, roofC: 0x5a473e },
];

export const facts = {
  preis: "CHF 1'250'000",
  gruppen: [
    { titel: 'Parzelle (Inserat)', zeilen: [
      ['Lage', 'Winikerstrasse, 8610 Uster'], ['Kataster-Nr.', 'B3568'], ['Grundstücksfläche', '382 m²'], ['Kaufpreis', "CHF 1'250'000"],
      ['Preis pro m²', "ca. CHF 3'272"], ['Erschliessung', 'Wasser, Abwasser, Strom, Kommunikation'],
      ['Anbieter', 'VZ VermögensZentrum, 044 207 26 26'], ['Inserat', 'Homegate 4003633099, Ref. Bauland 10718016'],
    ] },
    { titel: 'Baurecht (Auskunft Stadt Uster, 16.12.2026)', zeilen: [
      ['Zone', 'W2/40 (ÖREB-Kataster)'], ['Grundabstand', '5.0 m, bestätigt (BZO Art. 29 und 45)'], ['Mehrlängenzuschlag', '1/3 der Fassadenlänge über 12 m, höchstens 9.0 m'],
      ['Winikerstrasse', 'Verkehrsbaulinie RRB 2742/1922, ca. 5.9 m in der Parzelle (aus ÖREB-Plan 1:500)'],
      ['Wegabstand Fussweg', '3.5 m (§ 265 PBG)'], ['Abstände im Modell', 'DISTS'],
      ['Ausnützung', 'AZ_USED'], ['Vollgeschosse', '2 plus 1 DG und 1 UG'], ['Höhen', 'HEIGHTS'], ['Dach', 'Satteldach 40°, Kniestock 0.90 m, Giebellukarne'],
    ] },
    { titel: 'Haus im Modell', zeilen: [
      ['Grundmass', 'Haupthaus 8.80 x 6.55 m, Anbau 5.00 x 1.85 m'], ['Zimmer', '5.5 (Wohnzimmer, Kind 1, Kind 2, Zimmer, Eltern, Essküche) plus Büro im UG'],
      ['Eltern-Suite', 'ganzes DG: Schlafen, Ankleide, Bad, Galerie, Dachterrasse'], ['Kinder', '2 Zimmer plus Zimmer, Bad mit Wanne'],
      ['Nettofläche EG + OG + DG', 'NET_LIVING'], ['Untergeschoss', 'NET_UG'], ['Raumhöhen', 'EG 2.60 m, OG 2.50 m, UG 2.40 m'],
      ['Böden', 'Eiche Landhausdielen breit, Platten in Bädern, WC, Küchenzone und Reduit'], ['Heizung', 'Bodenheizung überall, Sole-WP mit Erdsonde, Kühlung im Sommer'],
      ['PV', 'PV_INFO'], ['Gebäudevolumen', 'VOLUME'], ['Parkierung', '2 offene Parkplätze im Süden, vor der Baulinie (Carport dort nur ausnahmsweise)'],
    ] },
    { titel: 'Kosten grob', zeilen: [
      ['Land', "CHF 1'250'000"], ['Gebäude BKP 2', 'COST_BKP2'], ['Erdsonde und Sole-WP', "Mehrkosten ca. CHF 20'000 bis 35'000"],
      ['Umgebung, Parkplätze', "ca. CHF 80'000 bis 120'000"], ['Nebenkosten, Gebühren', "ca. CHF 60'000 bis 100'000"], ['Reserve 5 bis 10 %', "ca. CHF 50'000 bis 100'000"],
      ['Erstellung total', 'COST_TOTAL'], ['Budget', "CHF 2'250'000 total"],
    ] },
    { titel: 'Offene Punkte', zeilen: [
      ['Baulinie Winikerstrasse', 'Lage aus dem Plan 1:500 abgegriffen; genaue Koordinaten beim Geometer oder Architekten'],
      ['Fussweg', 'Wegabstand 3.5 m nur, wenn der Weg öffentlich ist und keine Baulinie hat; sonst 5.0 m'],
      ['Näherbaurecht', 'mit Nachbarn möglich (§ 270 Abs. 3 PBG), würde das Baufeld vergrössern'], ['Erdsonde', 'Wärmenutzungsatlas Kanton Zürich prüfen'],
      ['Carport', 'vor der Baulinie nur ausnahmsweise; hinter der Baulinie als besonderes Gebäude 3.5 m zur Grenze'],
      ['BZO-Revision', 'festgesetzt 13.04.2026, Inkraftsetzung nicht vor Mitte 2027, laut Stadt ohne inhaltliche Änderungen'], ['Höhen und Dachgeschoss', 'Gebäude- und Firsthöhe, Kniestock, Anrechenbarkeit DG'],
      ['Baugrund', 'Gutachten, Grundwasser'],
    ] },
  ],
};
