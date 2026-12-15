// Bauland Winikerstrasse, 8610 Uster: Machbarkeitsstudie EFH 5.5 Zimmer.
// Quelle Parzelle: Homegate-Inserat 4003633099 (VZ VermögensZentrum, Stand 15.12.2026):
// Grundstücksfläche 382 m², Kaufpreis CHF 1'250'000, voll erschlossen.
// Form und Lage gemäss Katasterplan (Parzelle B3568) und Luftbildern aus dem Inserat. Nachbarhäuser geschätzt.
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

// Annahme Zone W2/40 gemäss BZO Uster (2 Vollgeschosse, AZ 40 %), Grenzabstand 4.0 m
export const ZONE = { name: 'W2/40', az: 0.4, abstand: 4.0 };

// Hauskörper 9.60 x 9.00 m, Aussenwand 35 cm, Innenwände 15 cm
export const HOUSE = R(4.0, 13.6, 5.0, 14.0);
export const INNER = R(4.35, 13.25, 5.35, 13.65);

// Geschosshöhen (Oberkante Rohboden EG = 0)
export const SLAB = 0.3;
export const H_UG = 2.4, H_EG = 2.55, H_OG = 2.55;
export const Y_UG = -(H_UG + SLAB);   // Boden UG
export const Y_EG = 0;
export const Y_OG = H_EG + SLAB;      // 2.85
export const Y_ROOF = Y_OG + H_OG;    // 5.40 (Unterkante Dachdecke)

// Raster im Grundriss (Innenmass 8.90 x 8.30 m):
//   x: West 4.35-6.75 | Treppe 6.90-9.30 | Ost 9.45-13.25      (x = entlang der Strasse, x0 = Norden)
//   z: Strassenseite 5.35-8.35 | Gang 8.50-9.70 | Gartenseite 9.85-13.65
// U-Treppe mit Podest (2.40 x 3.00 m): UG->EG und EG->OG liegen gleichläufig übereinander,
// Antritt und Austritt beide auf der Gangseite (z = 8.35). 2 Läufe à 8 Steigungen, Podest auf der Strassenseite.
export const CORE = R(6.9, 9.3, 5.35, 8.35);
export const STAIR = { flightW: R(6.92, 8.03, 6.6, 8.35), flightE: R(8.17, 9.28, 6.6, 8.35), landing: R(6.9, 9.3, 5.35, 6.6), wall: R(8.05, 8.15, 6.6, 8.35) };

// Räume pro Geschoss. floor: Bodenbelag; count: zählt als Zimmer (Schweizer Zählweise); suite: Zuordnung Eltern/Kinder
export const levels = [
  {
    key: 'ug', name: 'Untergeschoss', short: 'UG', y: Y_UG, h: H_UG,
    rooms: [
      { id: 'keller', name: 'Keller / Vorrat', floor: 'beton', rects: [R(4.35, 6.75, 5.35, 8.35)], note: 'Regale und Vorrat' },
      { id: 'treppeUG', name: 'Treppe', floor: 'beton', stair: true, rects: [CORE], note: 'U-Treppe ins EG, Antritt vom Vorraum' },
      { id: 'waschen', name: 'Waschen / Trocknen', floor: 'platten', rects: [R(9.45, 13.25, 5.35, 8.35)], note: 'Waschturm, Tumbler, Ausguss, Trocknungsleinen, Lichtschacht nach Süden' },
      { id: 'vorraum', name: 'Vorraum', floor: 'beton', rects: [R(4.35, 13.25, 8.5, 9.7)], note: 'Erschliesst alle Räume im UG' },
      { id: 'bueroUG', name: 'Büro', floor: 'parkett', count: 1, rects: [R(4.35, 8.0, 9.85, 13.65)], note: 'Homeoffice mit grossem Lichtschacht auf der Nordseite (Fenster 2.90 x 0.80 m), ruhig und vom Wohnbereich getrennt' },
      { id: 'hobby', name: 'Hobby / Gäste', floor: 'parkett', rects: [R(8.15, 10.9, 9.85, 13.65)], note: 'Gästezimmer oder Fitness, Lichtschacht zum Garten' },
      { id: 'technik', name: 'Technik', floor: 'beton', rects: [R(11.05, 13.25, 9.85, 13.65)], note: 'Wärmepumpe, Speicher, Elektro, Lüftung' },
    ],
    openings: [R(5.2, 6.1, 8.35, 8.5), R(6.9, 9.3, 8.35, 8.5), R(10.0, 10.9, 8.35, 8.5), R(6.5, 7.4, 9.7, 9.85), R(9.2, 10.0, 9.7, 9.85), R(11.6, 12.4, 9.7, 9.85)],
    windows: [['w', 10.3, 13.2], ['e', 6.0, 7.6], ['s', 8.6, 10.4]],   // Lichtschächte: Büro Nord, Waschen Süd, Hobby Garten
  },
  {
    key: 'eg', name: 'Erdgeschoss', short: 'EG', y: Y_EG, h: H_EG,
    rooms: [
      { id: 'treppeEG', name: 'Treppe', floor: 'parkett', stair: true, open: true, rects: [CORE], note: 'U-Treppe: hoch ins OG (westlicher Lauf), Ankunft aus dem UG (östlicher Lauf)' },
      { id: 'entree', name: 'Entrée / Garderobe', floor: 'platten', rects: [R(9.45, 11.85, 5.35, 8.35)], note: 'Hauseingang von der Strasse, Garderobenschrank mit Sitzbank und Spiegel' },
      { id: 'wc', name: 'Gäste-WC', floor: 'nass', rects: [R(12.0, 13.25, 5.35, 6.95)], note: 'WC mit Handwaschbecken, direkt beim Eingang' },
      { id: 'abstell', name: 'Abstellraum', floor: 'platten', rects: [R(12.0, 13.25, 7.1, 8.35)], note: 'Staubsauger, Putzmittel, Schuhe, vom Entrée erreichbar' },
      { id: 'reduit', name: 'Reduit', floor: 'platten', rects: [R(4.35, 6.75, 5.35, 6.95)], note: 'Vorratsraum direkt hinter der Küche, mit Fenster' },
      { id: 'wohnen', name: 'Wohnen / Essen / Kochen', floor: 'parkett', count: 1.5, rects: [R(4.35, 13.25, 8.5, 13.65), R(4.35, 6.75, 7.1, 8.5)], note: 'Alles offen: Küche in der Nische mit Hochschränken und Reduit, Kochinsel 2.20 m, Esstisch für 8 in Linie zur Insel, Wohnbereich im Süden mit Sofa und 2 Sesseln' },
    ],
    openings: [
      R(6.9, 9.3, 8.35, 8.5),      // Treppe offen zum Wohnen
      R(9.7, 11.6, 8.35, 8.5),     // Entrée -> Wohnen
      R(11.85, 12.0, 5.6, 6.4),    // Entrée -> Gäste-WC
      R(11.85, 12.0, 7.35, 8.15),  // Entrée -> Abstellraum
      R(5.2, 6.0, 6.95, 7.1),      // Küche -> Reduit
    ],
    // Fenster: [Fassade, von, bis, 'full' = raumhoch | 'sill' = Brüstung]
    windows: [['n', 4.9, 6.3, 'sill'], ['e', 5.9, 6.5, 'sill'], ['w', 9.2, 10.8, 'sill'], ['w', 11.9, 13.3, 'full'],
      ['s', 4.6, 8.6, 'full'], ['s', 9.0, 13.0, 'full'], ['e', 10.2, 13.3, 'full']],
    door: ['n', 10.4, 11.5],
  },
  {
    key: 'og', name: 'Obergeschoss', short: 'OG', y: Y_OG, h: H_OG,
    rooms: [
      { id: 'badEltern', name: 'Bad Eltern', suite: 'eltern', floor: 'nass', rects: [R(4.35, 6.75, 5.35, 8.35)], note: 'Bad en suite: begehbare Dusche, Doppellavabo, WC, nur über die Ankleide erreichbar' },
      { id: 'treppeOG', name: 'Treppenauge', void: true, rects: [CORE], note: 'Ankunft der Treppe im Korridor' },
      { id: 'kind1', name: 'Kind 1', suite: 'kinder', floor: 'parkett', count: 1, rects: [R(9.45, 13.25, 5.35, 8.35)], note: 'Fenster zur Strasse und nach Süden, Einbauschrank, Pult' },
      { id: 'ankleide', name: 'Ankleide', suite: 'eltern', floor: 'parkett', rects: [R(4.35, 6.75, 8.5, 9.7)], note: 'Begehbarer Schrank zwischen Schlafzimmer und Bad' },
      { id: 'korridor', name: 'Korridor', floor: 'parkett', rects: [R(6.9, 13.25, 8.5, 9.7)], note: 'Erschliesst Eltern-Suite, beide Kinderzimmer und das Kinderbad' },
      { id: 'eltern', name: 'Eltern', suite: 'eltern', floor: 'parkett', count: 1, rects: [R(4.35, 8.6, 9.85, 13.65)], note: 'Eltern-Suite: Schlafen zum Garten, Ankleide und Bad en suite' },
      { id: 'badKinder', name: 'Bad Kinder', suite: 'kinder', floor: 'nass', rects: [R(8.75, 10.4, 9.85, 13.65)], note: 'Badewanne mit Brause, Lavabo, WC für die Kinderzimmer' },
      { id: 'kind2', name: 'Kind 2', suite: 'kinder', floor: 'parkett', count: 1, rects: [R(10.55, 13.25, 9.85, 13.65)], note: 'Fenster zum Garten und nach Süden, Einbauschrank, Pult' },
    ],
    openings: [
      R(6.9, 9.3, 8.35, 8.5),      // Treppe -> Korridor
      R(5.0, 5.9, 8.35, 8.5),      // Ankleide -> Bad Eltern
      R(5.0, 6.0, 9.7, 9.85),      // Ankleide -> Eltern
      R(7.3, 8.2, 9.7, 9.85),      // Korridor -> Eltern
      R(10.0, 10.9, 8.35, 8.5),    // Korridor -> Kind 1
      R(9.0, 9.8, 9.7, 9.85),      // Korridor -> Bad Kinder
      R(11.2, 12.1, 9.7, 9.85),    // Korridor -> Kind 2
    ],
    windows: [['n', 5.0, 6.2], ['w', 7.2, 8.1], ['w', 8.75, 9.45], ['s', 4.8, 8.4], ['w', 10.4, 13.0], ['n', 10.2, 12.4], ['e', 6.0, 7.8],
      ['s', 9.1, 10.0], ['s', 11.0, 12.9], ['e', 10.4, 13.0]],
  },
];

// Umgebung (Terrain auf Kote 0), Hausraster
export const site = {
  parking: R(0.4, 5.6, 0.4, 4.9),        // 2 Abstellplätze, Carport an der Strasse
  path: R(10.2, 11.7, 0.2, 5.0),         // Zugang zur Haustür
  bins: R(14.2, 17.4, 0.6, 2.6),         // Container- und Veloplatz
  terrace: R(4.6, 12.4, 14.0, 17.2),     // Sitzplatz vor Wohnen (Westen)
  beet: R(1.2, 4.4, 18.0, 21.2),         // Hochbeete im spitzen Gartenteil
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
    { titel: 'Annahmen Baurecht', zeilen: [
      ['Zone', 'W2/40 angenommen (W2/30 möglich)'], ['Ausnützungsziffer', '40 %'], ['Max. anrechenbar', '382 m² x 0.40 = 152.8 m²'],
      ['Im Modell', 'AZ_USED'], ['Vollgeschosse', '2 (EG, OG), plus 1 UG'], ['Grenzabstand', '4.0 m angenommen'],
      ['Abstände im Modell', 'DISTS'],
      ['Bei W2/30', 'nur 114.6 m², ein OG wäre so nicht möglich'],
    ] },
    { titel: 'Haus im Modell', zeilen: [
      ['Grundmass', '9.60 x 9.00 m'], ['Zimmer', '4.5 plus Büro im UG (Eltern, 2 Kinder, Wohnen/Essen/Küche)'], ['Eltern-Suite', 'Schlafen, Ankleide, Bad en suite'], ['Kinder', '2 Zimmer mit eigenem Bad'], ['Treppe', 'U-Treppe mit Podest, UG bis OG'], ['Nettofläche EG + OG', 'NET_LIVING'],
      ['Untergeschoss', 'NET_UG'], ['Büro im UG', 'Lichtschacht Nord, Fenster 2.90 x 0.80 m'], ['Gebäudevolumen', 'VOLUME'], ['Dach', 'Flachdach begrünt, PV'],
      ['Parkierung', '2 Plätze unter Carport'],
    ] },
    { titel: 'Kosten grob', zeilen: [
      ['Land', "CHF 1'250'000"], ['Gebäude BKP 2', 'COST_BKP2'], ['Umgebung, Carport', "ca. CHF 80'000 bis 120'000"],
      ['Nebenkosten, Gebühren', "ca. CHF 60'000 bis 100'000"], ['Reserve 5 bis 10 %', "ca. CHF 50'000 bis 100'000"],
      ['Erstellung total', 'COST_TOTAL'], ['Budget', "CHF 2'250'000 total"],
    ] },
    { titel: 'Offene Punkte', zeilen: [
      ['Zone und Abstände', 'Zonenplan Uster prüfen'], ['Strassenabstand', 'Baulinie prüfen, ohne Baulinie evtl. grösser'],
      ['Topografie', 'Höhenkurven, Hang oder flach'], ['Baugrund', 'Gutachten, Grundwasser'],
      ['Rechte', 'Dienstbarkeiten, Architekturbindung'],
    ] },
  ],
};
