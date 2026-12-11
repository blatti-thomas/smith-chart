# Dateien und Exporte

## Projekte

| Aktion | Ergebnis |
|---|---|
| Speichern (`Strg+S`) | Schreibt den Projektordner (Desktop-Anwendung) oder lädt ihn als `Name.zip` herunter (Browser) |
| Öffnen (`Strg+O`) | Liest `Name.json`; die Desktop-Anwendung öffnet auch einen Projektordner |
| Umbenennen (Datei → Projekteigenschaften) | Ändert den Projektnamen: Ordner, `Name.json` und Netzlisten werden umbenannt. Abgelehnt, wenn am selben Ort schon ein Projekt mit diesem Namen existiert |
| Neues Fenster (`Strg+Umschalt+N`) | Desktop-Anwendung: öffnet ein weiteres Fenster, ein Projekt pro Fenster. Ein bereits geöffnetes Projekt wird nicht doppelt geöffnet: dieses Fenster kommt in den Vordergrund |
| Link kopieren | Kodiert das Projekt in der Adresse der Seite |

Im Desktop-Programm wird automatisch gespeichert: drei Sekunden nach der letzten Änderung wird `Name.json`
neu geschrieben (die Frist beginnt bei jeder Änderung neu) und ein letztes Mal beim Schließen des Fensters.
`Strg+S` schreibt alles: JSON, `images/`, `data/` und `netlists/`. Die obere Leiste zeigt den Projektnamen und
den Zustand: Gespeichert, Speichern…, Nicht gespeicherte Änderungen oder Speichern fehlgeschlagen; der
Fenstertitel trägt den Namen, mit einem Punkt, solange Änderungen nicht gespeichert sind. Der Browser speichert
nicht automatisch: `Strg+S` lädt `Name.zip` herunter.

Der Projektordner enthält:

```
Name/
  Name.json
  images/    Diagramm, Schaltplan und Kurven, als SVG und PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Name.cir (LTspice), Name.ckt (Smith-Format)
```

Eine Ausgabe, die nicht erzeugt werden kann, wird übersprungen, und die Statusmeldung nennt sie. In der
Desktop-Anwendung wird `Name.json` etwa 3 s nach jeder Änderung erneut gespeichert, der Fenstertitel zeigt
`Name •`, bis das Projekt gespeichert ist, und das Menü Datei listet die zuletzt verwendeten Projekte auf.
Die Anwendung schreibt nur innerhalb des geöffneten Projektordners.

Ein Link ist auf etwa 6000 Zeichen begrenzt: Eine grosse tabellierte Last teilen Sie besser über die
JSON-Datei. Der Anzeigemodus (Z / Y, Skalenteilung, Design) und der Rückgängig-Verlauf werden nicht im
Projekt gespeichert.

## Importe

Diese Dateien werden als Last importiert:

- Touchstone `.s1p` und `.s2p` (Version 1.x, Formate MA / DB / RI, Einheiten Hz bis GHz). Bei einer
  `.s2p` wird Tor 2 mit einer Last Ihrer Wahl abgeschlossen.
- CITI-Dateien, einschliesslich Rauschparametern. Nur der erste Datenblock wird gelesen.
- CSV-Tabellen „Frequenz, R, X“. Damit sind auch EZNEC-Dateien `LastZ.txt` abgedeckt.

Der Sweep übernimmt den Frequenzbereich der Datei, mit einem Punkt pro Messpunkt (höchstens 2001): Die
Kurve geht durch jeden Messpunkt. f0 wählt den Punkt der Messung, an dem die Anpassung beginnt: in der
oberen Leiste eingeben oder auf die Kurve doppelklicken.

Eine auf das Fenster gezogene Datei wird direkt geöffnet: eine `.json`-Datei als Projekt, alles andere als
Messung.

## Exporte

Alle Exporte stehen unter einer einzigen Schaltfläche **Export** im Bereich „Dateien und Exporte“ und unter **Datei, Exportieren**.

| Export | Format |
|---|---|
| Diagramm | SVG, PNG, Zwischenablage |
| Schaltplan | SVG |
| Punkte, Durchlauf und Kreise | CSV (Trennzeichen `;` oder `,`) |
| LTspice-Netzliste | `.cir` |
| Netzliste im Smith-Format | `.ckt` (Format von Dellsperger) |

Die Kreis-CSV gibt Mittelpunkt und Radius jedes Kreises in der Γ-Ebene an; bei einem |Γ|-Kreis steht sein Wert in dB in der Spalte note.

!!! warning "LTspice-Netzliste"
    Die LTspice-Netzliste wird von einem unabhängigen Solver geprüft, nicht von LTspice selbst. Eine feste
    oder tabellierte Last wird durch ihre Serienersatzschaltung bei f0 ersetzt, und die Leitungsverluste
    sind konstant.
