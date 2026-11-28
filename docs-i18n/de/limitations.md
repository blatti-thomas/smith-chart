# Einschränkungen

## Berechnung

- Der Wellenwiderstand einer verlustbehafteten Leitung bleibt reell (Näherung für geringe Verluste).
- Der Serienwiderstand eines Bauteils mit endlicher Güte Q ändert sich nicht mit der Frequenz.
- Die Anpassungssynthese setzt verlustfreie Elemente und luftgefüllte Leitungen (εr = 1) voraus und passt
  nur bei f0 an. Doppelstub: Beide Stubs sind vom selben Typ. π und T: zwei Lösungen.
- Mehrband-Optimierer: numerische Suche (Nelder-Mead ab den aktuellen Werten und 12 zufälligen
  Startpunkten, fester Seed), ohne Garantie für ein globales Optimum.
    - Er stimmt R-, L- und C-Werte, Transformatorverhältnisse sowie Länge (0 bis 360°) und Impedanz (Z0/5
      bis 5·Z0) von Leitungen und Stubs ab; keine R-L-C-Schaltungen.
    - Er verwendet 15 Punkte pro Band während der Suche und 41 für die Tabelle; die Anpassung zielt auf Z0.
    - Ab 4 Elementen blockiert die Suche die Oberfläche für einige Sekunden.
    - Ein Startwert ausserhalb dieser Bereiche (zum Beispiel eine Leitung länger als 360°) wird in sie
      zurückgeführt, sodass sich das Element leicht ändern kann.
- Die Rundung auf E-Reihen nimmt den nächstgelegenen Wert; Leitungen werden nicht gerundet.
- Verstärker: Kreise jeweils für eine einzige Frequenz; keine unilaterale Gütezahl.

## Dateien

- Touchstone 1.x nur mit 1 oder 2 Toren: keine Version 2.0, keine H- oder G-Parameter, kein Z oder Y für
  2 Tore.
- CSV-Tabellen akzeptieren kein Dezimalkomma.
- Die LTspice-Netzliste wird von einem unabhängigen Solver geprüft, nicht von LTspice selbst. Eine feste
  oder tabellierte Last wird durch ihr Serienersatzschaltbild bei f0 ersetzt; die Leitungsverluste sind
  konstant.
- Netzliste im Smith-Format: Die Richtung des Transformators ist von Dellsperger nicht dokumentiert, und
  die Serienwiderstände der Bauteile werden nicht geschrieben.
- Smith-Projekte `.xmlsc` werden nicht gelesen. Aus einer CITI-Datei wird nur der erste Datenblock
  gelesen, und sie wird nicht in Touchstone umgewandelt.
- Ein Link ist auf etwa 6000 Zeichen begrenzt.
- Der Anzeigemodus (Z / Y, Skalenteilung, Design) und der Rückgängig-Verlauf werden nicht gespeichert.

## Oberfläche

- Kein Raster ausserhalb der Kreisscheibe (|Γ| > 1), ausser im erweiterten Diagramm: Aktive Punkte werden
  dort platziert und gekennzeichnet.
- Eine Rasterbeschriftung kann von einer Trajektorie verdeckt werden.
- Der Durchlauf zeichnet nur den Netzwerkeingang; die VSWR-Achse ist bei 10 begrenzt.
- Im Vorlesungsmodus zeigt ein Widerstand keinen Kreis (er folgt einem x- oder b-Bogen).
- Nur das Diagrammbild kann in die Zwischenablage kopiert werden; der Schaltplan wird als SVG exportiert.
- Das Ziehen eines Punkts erfordert eine Maus oder einen Touchscreen; mit der Tastatur bearbeiten Sie den
  Wert in seinem Feld.
- Nicht geprüft: Firefox und Safari, Touchscreens, Ausdruck auf Papier und das direkte Öffnen von
  `index.html` über `file://`.
- Die deutsche, italienische und spanische Übersetzung wurden nicht von Muttersprachlern geprüft.

## Nicht enthalten

Diese Funktionen von Smith wurden bewusst weggelassen:

- Umwandlung S → H / Z / Y / A und erneuter Export, Polardiagramm von S12 / S21;
- Umwandlung CITI → Touchstone;
- Touchstone 2.0 und Dateien mit mehr als 2 Toren;
- Toleranzanalyse (Monte Carlo) und Mikrostreifenleitungsmodelle.
