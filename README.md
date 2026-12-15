# Bauland Winikerstrasse, Uster: EFH 5.5 Zimmer in 3D

Interaktive 3D-Machbarkeitsstudie für die 382-m²-Parzelle an der Winikerstrasse, 8610 Uster (Homegate-Inserat 4003633099, CHF 1'250'000):
Einfamilienhaus mit 5.5 Zimmern, Untergeschoss, Carport mit 2 Plätzen und Garten.
Läuft direkt im Browser, ohne Build-Schritt.

**Live:** https://semmrem1.github.io/winikerstrasse-3d/

**Grundrisse:** https://semmrem1.github.io/winikerstrasse-3d/grundrisse.html (Situation 1:200, UG, EG, OG 1:100, druckbar als PDF)

Direkt in ein Geschoss: `?v=ug`, `?v=eg`, `?v=og` oder `?v=haus`.

## Inhalt

- Parzelle B3568 in der Form gemäss Katasterplan, mit Grenzpunkten, Baubereich (Grenzabstand) und Massen
- Nahe Umgebung: Winikerstrasse mit Trottoir und Zone 30, Fussweg im Süden, angrenzende Nachbarhäuser (Grundriss gemäss Plan bzw. Luftbild, Dächer und Höhen schematisch)
- Haus 9.60 x 9.00 m, Untergeschoss (Büro mit Lichtschacht Nord), Erdgeschoss und Obergeschoss einzeln abhebbar, Räume anklickbar mit Flächen
- U-Treppe mit Podest vom UG bis ins OG (gleichläufig übereinander), Entrée mit Garderobe, Gäste-WC, Reduit, offener Wohn-, Ess- und Kochbereich mit Kochinsel
- OG: Eltern-Suite (Schlafen, Ankleide, Bad en suite) und zwei Kinderzimmer mit Kinderbad, farbig markiert
- Umgebung: Carport, Zugang, Container- und Veloplatz, Sitzplatz, Rasen, Hochbeete, Hecke
- Kennzahlen aus der Geometrie: anrechenbare Fläche und Ausnützungsziffer, Nettoflächen, Gebäudevolumen, grobe Kosten
- Sonnenstand für Uster mit Monatswahl und Regler für die Tageszeit

## Annahmen

Parzellenform aus dem Katasterplan abgegriffen und auf 382 m² kalibriert (Norden oben gemäss Plan). Nachbarhäuser teils aus Luftbildern geschätzt.
Zone W2/40 (AZ 40 %, 2 Vollgeschosse), Grenzabstand 4.0 m, Grundriss und Möblierung sind Annahmen. Kosten grob mit
CHF 900 bis 1'150 pro m³ (BKP 2) plus Umgebung, Nebenkosten und Reserve. Ohne Gewähr.

## Lokal starten

```
python3 -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Technik

Statisches HTML mit ES-Modulen und three.js (liegt unter `vendor/`, MIT-Lizenz). Daten in `src/data.js`, Szene in `src/main.js`, Grundrisspläne (SVG aus denselben Daten) in `src/plans.js`.
