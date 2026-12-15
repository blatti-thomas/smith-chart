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

## Vergleichskurven

Das Feld **Vergleich** (Registerkarte Datei) legt bis zu 4 Dateien über das Diagramm und die Plots, ohne
die Last zu ändern, z. B. eine Messung gegen das simulierte Netzwerk oder eine gemessene Datei gegen eine
theoretische. **Vergleichskurve hinzufügen…** (auch im Menü Datei) liest dieselben Formate wie die obigen
Importe; bei einer `.s2p` gilt die Wahl S11 / S22 unter „Last aus einer Datei“. Eine auf das Feld Vergleich
gezogene Datei wird als Kurve hinzugefügt, statt zur Last zu werden. Ist der Sweep aus, wird er über den
Bereich der Datei eingeschaltet.

Jede Kurve heißt im Diagramm T1, T2…, mit einem Kreis bei f0, und erscheint in ihrer Farbe in den drei
Plots. Das Feld ändert Name und Farbe, blendet sie aus (Auge-Schaltfläche) oder entfernt sie (×).

Die Tabelle gibt die Abweichung jeder Kurve zur Referenz: dem Eingang des Netzwerks oder der als
mit der Ziel-Schaltfläche **Referenz** markierten Kurve (um zwei Dateien miteinander zu vergleichen). Zwischen den Punkten einer
Datei wird auf Γ interpoliert, wie bei einer gemessenen Last.

| Abweichung | Bedeutung |
|---|---|
| \|ΔΓ\| | Abstand der beiden Punkte im Diagramm, \|Γ_Kurve − Γ_Ref\| |
| Δ\|Γ\| | 20·log10(\|Γ_Kurve\| / \|Γ_Ref\|), in dB (positiv: die Kurve reflektiert mehr) |
| Δφ | arg Γ_Kurve − arg Γ_Ref, in Grad, zwischen −180° und 180° |

Sie wird bei f0, an jedem Marker und über die ganze Kurve angegeben: größte Abweichungen (mit der Frequenz
der größten \|ΔΓ\|) und RMS von \|ΔΓ\|, über die Frequenzen der Kurve, die die Referenz abdeckt. Δ\|Γ\|
und Δφ sind nicht definiert, wo eines der beiden Γ null ist.

Die Kurven werden im Projekt gespeichert: Sie verlängern den Link; speichern Sie die JSON-Datei, wenn er
nicht mehr passt.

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
