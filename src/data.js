// Bauland Winikerstrasse, 8610 Uster: Machbarkeitsstudie EFH 5.5 Zimmer.
// Quelle Parzelle: Homegate-Inserat 4003633099 (VZ VermögensZentrum, Stand 15.12.2026):
// Grundstücksfläche 382 m², Kaufpreis CHF 1'250'000, voll erschlossen.
// Form, Lage der Strasse und Ausrichtung sind ANNAHMEN (genaue Adresse und Situationsplan fehlen).
// Koordinaten in Metern: x nach Osten, z nach Süden, Ursprung = Nordwestecke der Parzelle.

export const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

// Parzelle: angenommen fast quadratisch, 18.50 x 20.65 m = 382.0 m², Strasse im Norden
export const PARCEL = R(0, 18.5, 0, 20.65);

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

// Raster im Grundriss: West 4.35-7.65 | Treppe 7.80-9.10 | Ost 9.25-13.25 ; Nord 5.35-9.10 | Süd 9.25-13.65
const STAIR = R(7.8, 9.1, 5.35, 9.1);

// Räume pro Geschoss. floor: Bodenbelag; count: zählt als Zimmer (Schweizer Zählweise)
export const levels = [
  {
    key: 'ug', name: 'Untergeschoss', short: 'UG', y: Y_UG, h: H_UG,
    rooms: [
      { id: 'keller', name: 'Keller / Vorrat', floor: 'beton', rects: [R(4.35, 7.65, 5.35, 9.1)], note: 'Regale, Vorrat, Velo- und Sportgeräte' },
      { id: 'treppeUG', name: 'Treppe', floor: 'beton', stair: 'n', rects: [STAIR], note: 'Gegenläufig unter der Treppe ins OG' },
      { id: 'waschen', name: 'Waschen / Trocknen', floor: 'platten', rects: [R(9.25, 13.25, 5.35, 9.1)], note: 'Waschturm, Tumbler, Ausguss, Trocknungsleine' },
      { id: 'hobby', name: 'Hobby / Gäste', floor: 'parkett', rects: [R(4.35, 9.1, 9.25, 13.65)], note: 'Mit Lichtschacht nach Süden, als Fitness, Gäste oder Homeoffice nutzbar (nicht anrechenbar)' },
      { id: 'technik', name: 'Technik', floor: 'beton', rects: [R(9.25, 13.25, 9.25, 13.65)], note: 'Wärmepumpe (Sole/Wasser oder Luft/Wasser), Speicher, Elektro, Lüftung' },
    ],
    openings: [R(7.65, 7.8, 6.0, 7.0), R(9.1, 9.25, 6.0, 7.0), R(7.85, 8.85, 9.1, 9.25), R(9.1, 9.25, 11.0, 12.0)],
    windows: [['s', 5.2, 7.4], ['n', 10.2, 12.2]],   // Lichtschächte
  },
  {
    key: 'eg', name: 'Erdgeschoss', short: 'EG', y: Y_EG, h: H_EG,
    rooms: [
      { id: 'zimmerEG', name: 'Zimmer / Büro', floor: 'parkett', count: 1, rects: [R(4.35, 7.65, 5.35, 9.1)], note: 'Homeoffice oder Gästezimmer, Fenster nach Westen und Norden' },
      { id: 'treppeEG', name: 'Treppe', floor: 'parkett', stair: 's', rects: [STAIR], note: 'Gerade Treppe ins OG, 16 Stufen' },
      { id: 'entree', name: 'Entrée', floor: 'platten', rects: [R(9.25, 11.3, 5.35, 9.1)], note: 'Hauseingang von der Strasse, Garderobe' },
      { id: 'dusche', name: 'Dusche / WC', floor: 'nass', rects: [R(11.45, 13.25, 5.35, 7.5)], note: 'Dusche, Lavabo, WC' },
      { id: 'reduit', name: 'Reduit', floor: 'platten', rects: [R(11.45, 13.25, 7.65, 9.1)], note: 'Abstellraum, Staubsauger, Vorräte' },
      { id: 'wohnen', name: 'Wohnen / Essen / Kochen', floor: 'parkett', count: 1.5, rects: [R(4.35, 13.25, 9.25, 13.65)], note: 'Offener Raum über die ganze Hausbreite, Glasfront zum Sitzplatz und Garten im Süden' },
    ],
    openings: [
      R(9.1, 9.25, 5.45, 6.35),    // Entrée -> Treppe
      R(9.6, 10.8, 9.1, 9.25),     // Entrée -> Wohnen
      R(11.3, 11.45, 5.8, 6.6),    // Entrée -> Dusche
      R(11.3, 11.45, 8.0, 8.8),    // Entrée -> Reduit
      R(6.7, 7.55, 9.1, 9.25),     // Wohnen -> Zimmer
    ],
    windows: [['w', 6.0, 8.2], ['n', 4.9, 6.9], ['n', 12.0, 12.9], ['s', 4.6, 8.6], ['s', 9.0, 13.0], ['w', 10.0, 13.0], ['e', 10.4, 12.9]],
    door: ['n', 9.75, 10.85],
  },
  {
    key: 'og', name: 'Obergeschoss', short: 'OG', y: Y_OG, h: H_OG,
    rooms: [
      { id: 'kind1', name: 'Kind 1', floor: 'parkett', count: 1, rects: [R(4.35, 7.65, 5.35, 9.1)], note: 'Fenster nach Westen und Norden, Einbauschrank' },
      { id: 'treppeOG', name: 'Treppenauge', floor: 'parkett', void: true, rects: [STAIR], note: 'Ankunft der Treppe im Korridor' },
      { id: 'bad', name: 'Bad', floor: 'nass', rects: [R(9.25, 12.0, 5.35, 9.1)], note: 'Badewanne, Dusche, Doppellavabo, WC' },
      { id: 'ankleide', name: 'Ankleide', floor: 'parkett', rects: [R(12.15, 13.25, 5.35, 9.1)], note: 'Schrankraum für das Elternzimmer' },
      { id: 'korridor', name: 'Korridor', floor: 'parkett', rects: [R(4.35, 13.25, 9.25, 10.45)], note: 'Erschliesst alle Zimmer, Bad und Ankleide' },
      { id: 'eltern', name: 'Eltern', floor: 'parkett', count: 1, rects: [R(4.35, 9.1, 10.6, 13.65)], note: 'Fenster nach Süden und Westen' },
      { id: 'kind2', name: 'Kind 2', floor: 'parkett', count: 1, rects: [R(9.25, 13.25, 10.6, 13.65)], note: 'Fenster nach Süden und Osten' },
    ],
    openings: [
      R(7.8, 9.1, 9.1, 9.25),      // Treppe -> Korridor
      R(5.6, 6.5, 9.1, 9.25),      // Korridor -> Kind 1
      R(10.2, 11.0, 9.1, 9.25),    // Korridor -> Bad
      R(12.3, 13.1, 9.1, 9.25),    // Korridor -> Ankleide
      R(6.0, 6.9, 10.45, 10.6),    // Korridor -> Eltern
      R(10.0, 10.9, 10.45, 10.6),  // Korridor -> Kind 2
    ],
    windows: [['w', 6.0, 8.2], ['n', 5.0, 6.8], ['n', 9.8, 11.4], ['s', 5.2, 8.0], ['s', 9.8, 12.6], ['w', 11.0, 12.8], ['e', 11.0, 12.8]],
  },
];

// Umgebung (Terrain auf Kote 0)
export const site = {
  parking: R(0.4, 5.6, 0.0, 5.0),        // 2 Abstellplätze, Carport
  path: R(9.6, 11.0, 0.0, 5.0),          // Zugang zur Haustür
  bins: R(14.2, 17.6, 0.6, 2.6),         // Container- und Veloplatz
  terrace: R(4.6, 12.4, 14.0, 17.2),     // Sitzplatz vor Wohnen
  beet: R(14.6, 17.8, 15.5, 19.6),       // Gemüsebeet
  street: R(-30, 48.5, -9.0, -1.6),      // Winikerstrasse (angenommen)
  sidewalk: R(-30, 48.5, -1.6, 0.0),
};

export const facts = {
  preis: "CHF 1'250'000",
  gruppen: [
    { titel: 'Parzelle (Inserat)', zeilen: [
      ['Lage', 'Winikerstrasse, 8610 Uster'], ['Grundstücksfläche', '382 m²'], ['Kaufpreis', "CHF 1'250'000"],
      ['Preis pro m²', "ca. CHF 3'272"], ['Erschliessung', 'Wasser, Abwasser, Strom, Kommunikation'],
      ['Anbieter', 'VZ VermögensZentrum, 044 207 26 26'], ['Inserat', 'Homegate 4003633099, Ref. Bauland 10718016'],
    ] },
    { titel: 'Annahmen Baurecht', zeilen: [
      ['Zone', 'W2/40 angenommen (W2/30 möglich)'], ['Ausnützungsziffer', '40 %'], ['Max. anrechenbar', '382 m² x 0.40 = 152.8 m²'],
      ['Im Modell', 'AZ_USED'], ['Vollgeschosse', '2 (EG, OG), plus 1 UG'], ['Grenzabstand', '4.0 m angenommen'],
      ['Bei W2/30', 'nur 114.6 m², ein OG wäre so nicht möglich'],
    ] },
    { titel: 'Haus im Modell', zeilen: [
      ['Grundmass', '9.60 x 9.00 m'], ['Zimmer', '5.5 (4 Zimmer, Wohnen/Essen, Küche)'], ['Nettofläche EG + OG', 'NET_LIVING'],
      ['Untergeschoss', 'NET_UG'], ['Gebäudevolumen', 'VOLUME'], ['Dach', 'Flachdach begrünt, PV'],
      ['Parkierung', '2 Plätze unter Carport'],
    ] },
    { titel: 'Kosten grob', zeilen: [
      ['Land', "CHF 1'250'000"], ['Gebäude BKP 2', 'COST_BKP2'], ['Umgebung, Carport', "ca. CHF 80'000 bis 120'000"],
      ['Nebenkosten, Gebühren', "ca. CHF 60'000 bis 100'000"], ['Reserve 5 bis 10 %', "ca. CHF 50'000 bis 100'000"],
      ['Erstellung total', 'COST_TOTAL'], ['Budget', "CHF 2'250'000 total"],
    ] },
    { titel: 'Offene Punkte', zeilen: [
      ['Zone und Abstände', 'Zonenplan Uster prüfen'], ['Form und Lage', 'Situationsplan beim Anbieter anfordern'],
      ['Topografie', 'Höhenkurven, Hang oder flach'], ['Baugrund', 'Gutachten, Grundwasser'],
      ['Rechte', 'Dienstbarkeiten, Architekturbindung'],
    ] },
  ],
};
