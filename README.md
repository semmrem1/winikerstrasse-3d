# Bauland Winikerstrasse, Uster: EFH 5.5 Zimmer in 3D

Interaktive 3D-Machbarkeitsstudie für die 382-m²-Parzelle an der Winikerstrasse, 8610 Uster (Homegate-Inserat 4003633099, CHF 1'250'000):
Einfamilienhaus mit 5.5 Zimmern, Untergeschoss, 2 offenen Parkplätzen und Garten.
Läuft direkt im Browser, ohne Build-Schritt.

**Live:** https://semmrem1.github.io/winikerstrasse-3d/

**Grundrisse:** https://semmrem1.github.io/winikerstrasse-3d/grundrisse.html (Situation 1:200, UG, EG Variante A und B, OG, DG 1:100, druckbar als PDF)

Direkt in ein Geschoss: `?v=ug`, `?v=eg`, `?v=og`, `?v=dg` oder `?v=haus`. EG-Variante: `?eg=A` oder `?eg=B`.

## Inhalt

- Parzelle B3568 in der Form gemäss Katasterplan, mit Grenzpunkten, Baubereich und Massen
- Abstände gemäss Stadt Uster (16.12.2026): Grundabstand 5.0 m, Verkehrsbaulinie zur Winikerstrasse (ca. 5.9 m in der Parzelle), Wegabstand 3.5 m
- Haus: Haupthaus 8.80 x 6.55 m mit Satteldach 40° und Giebellukarne, Anbau 5.00 x 1.85 m mit Dachterrasse
- UG: Büro mit Lichtschacht Nord, Hobby / Gäste, Keller, Technik (Sole-Wärmepumpe, Erdsonde, Kühlung), Waschen
- EG (Raumhöhe 2.60 m) in zwei Varianten: A mit Reduit und L-Küche, B mit Kochinsel; beide mit Tisch für 8 und Wohnzimmer zum Garten
- OG: Kind 1, Kind 2, Zimmer, Bad Kinder mit Wanne quer
- DG: Eltern-Suite mit Schlafen, Bad (Dusche, WC, Doppellavabo), Ankleide, Galerie und Dachterrasse
- U-Treppe mit Podest vom UG bis ins DG
- Umgebung: offene Parkplätze beim Fussweg (vor der Baulinie), Zugang, Sitzplatz Südwest, Hochbeete, Erdsonde
- PV auf beiden Dachseiten, Kennzahlen aus der Geometrie, Sonnenstand für Uster

## Annahmen

Parzellenform aus dem Katasterplan abgegriffen und auf 382 m² kalibriert (Norden oben gemäss Plan). Nachbarhäuser teils aus Luftbildern geschätzt.
Zone W2/40, Grundabstand 5.0 m gemäss BZO Uster Art. 29 (von der Stadt am 16.12.2026 bestätigt). Verkehrsbaulinie RRB Nr. 2742/1922 aus dem ÖREB-Plan 1:500 abgegriffen, genaue Lage beim Geometer. Kosten grob mit
CHF 900 bis 1'150 pro m³ (BKP 2) plus Umgebung, Nebenkosten, Erdsonde und Reserve. Ohne Gewähr.

## Lokal starten

```
python3 -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Technik

Statisches HTML mit ES-Modulen und three.js (liegt unter `vendor/`, MIT-Lizenz). Daten in `src/data.js`, Szene in `src/main.js`, Grundrisspläne (SVG aus denselben Daten) in `src/plans.js`.
