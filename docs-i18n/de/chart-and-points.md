# Diagramm und Punkte

## Ebenen und Raster

Das Diagramm zeigt die Z-Ebene, die Y-Ebene oder beide überlagert (standardmäßig beide; die Wahl steht unter Optionen → Einstellungen, Angezeigte Ebenen). Die Rasterdichte passt
sich der Zoomstufe an. Die Beschriftungen sind normiert oder in Ω / mS.

Die Schaltflächen Smith / Z (R, X) / Y (G, B) / Polar (Γ) über dem Diagramm wechseln die Ebene selbst.
Trajektorien, Frequenzdurchlauf, Kreise und Punkte werden alle darauf abgebildet, und Punkte lassen sich dort
wie im Smith-Diagramm ziehen. Ein Marker zeigt zuerst die Koordinaten der Ebene.

- Z und Y sind kartesische Ebenen: R und X, G und B. Jede Achse füllt das Fenster, Kreise können daher wie
  Ellipsen aussehen. Die Schaltfläche 1:1 gibt beiden Achsen denselben Maßstab.
- Polar zeigt Γ wie das Format Polar eines Netzwerkanalysators: Kreise mit konstantem
  |Γ| und Strahlen konstanter Phase. Das Smith-Diagramm ist dieselbe Ebene unter einem anderen Raster, eine
  Kurve hat also in beiden dieselbe Form. Die Achsen sind in Re Γ und Im Γ geteilt, der Rand in Grad, und ein
  Marker gibt Realteil, Imaginärteil und Winkel an.

Die Option „Erweitertes Diagramm“ zeigt das Diagramm bis |Γ| = 2, mit dem Raster des Bereichs r < 0.
Punkte mit |Γ| > 1 werden als „Aktiv / instabil“ gekennzeichnet.

Das Diagramm verwendet standardmässig drei Farbtöne: Z in Rot, Y in Blau, den Frequenzdurchlauf in Grün.
Trajektorien, Kreise und die Auswahl werden in Tintenfarbe gezeichnet und durch die Strichart und eine
Beschriftung unterschieden. Diese Palette wurde auf Farbsehschwäche geprüft. Sie können sie in den
[Einstellungen](settings.md) ändern.

## Navigieren

| Aktion | Wirkung |
|---|---|
| Mausrad | Zoom, auf den Mauszeiger zentriert |
| Hintergrund ziehen | Verschieben |
| `0` oder Schaltfläche „Anpassen“ | Ansicht anpassen |
| Doppelklick ins Diagramm | Einen Datenpunkt hinzufügen; auf der Kurve einer gemessenen oder R-L-C-Last f0 setzen |
| `+` `−` und Pfeiltasten | Zoomen und verschieben mit der Tastatur |

## Punkte

Das Werkzeug verwendet dieselben Bezeichnungen wie Smith:

| Punkt | Bedeutung |
|---|---|
| **DP** (data point, Datenpunkt) | Ein Lastpunkt, den Sie eingeben. Der aktive DP (standardmässig DP1) ist die Last des Projekts. |
| **TP** (transformed point, transformierter Punkt) | Die Impedanz nach jedem Element: TP2 folgt auf das erste Element, TP3 auf das zweite usw. |
| **SP** (sweep point, Sweep-Punkt) | Ein Abtastwert des Frequenzdurchlaufs. |

Das Ziehen eines TP-Punkts stimmt das Element, das an diesem Punkt endet, entlang seiner Ortskurve ab. Das
Ziehen des aktiven DP verschiebt eine feste Last.

Ein Klick auf die Last oder ein Bauteil (Punkt im Diagramm, Symbol im Schaltplan oder Tabellenzeile) öffnet daneben ein Fenster zum Ändern der Werte; Esc schließt es. Die Schaltfläche **Konjugieren** ersetzt die Last durch ihren konjugiert komplexen Wert (eine R-L-C-Last wird zur festen konjugierten Impedanz bei f0).

Ein R-L-C-Bauteil hat drei Werte: In seinem Fenster unter **Ziehen** wählen, welcher sich ändert (R, L oder C), oder diese Taste beim Ziehen seines TP-Punkts drücken. Die gestrichelte Kurve zeigt, wohin der Punkt gelangen kann.

### Mehrere Datenpunkte

Ein Doppelklick ins Diagramm fügt an dieser Stelle einen Datenpunkt hinzu (seine Impedanz wird aus Γ bei
der aktuellen Zoomstufe gelesen) und macht ihn zur Last. Ausserhalb der Kreisscheibe |Γ| ≤ 1 wird nichts
hinzugefügt, und ein Projekt enthält höchstens 100 Datenpunkte. Der neue Punkt heisst DPn, wobei n seine
Position in der Liste ist: Nach einer Entfernung kann eine Nummer wiederverwendet werden.

Bei einer gemessenen (Z(f)) oder R-L-C-Last ersetzt ein Doppelklick nie die Last. Auf der Kurve setzt er f0
(in der oberen Leiste als „f0 / fmatch“ angezeigt) auf die Frequenz dieses Punkts, der zum Startpunkt der
Anpassung wird. Anderswo bewirkt er nichts.

Die übrigen Datenpunkte bleiben im Diagramm, in Tintenfarbe mit ihrer Beschriftung; ein Klick macht einen davon zur Last und öffnet seine Werte. Die Tabelle „Punkte“ listet sie auf: Ein Klick auf eine Zeile macht diesen
Punkt zur Last, die Schaltfläche × entfernt ihn (der letzte bleibt erhalten). Das Aktivieren oder
Hinzufügen eines Punkts ersetzt eine R-L-C- oder Z(f)-Last durch eine feste Impedanz; eine Meldung weist
darauf hin, und Rückgängig stellt die Last wieder her. Die Liste wird in der Projektdatei und im Link
gespeichert; ein älteres Projekt wird mit einem einzigen Datenpunkt geöffnet, seiner Last.

## Anzeige der Werte

Das Anzeigefeld liefert Z, Y, Γ (Betrag in dB und Phase), VSWR, Rückflussdämpfung,
Fehlanpassungsdämpfung, Q, die normierten Werte sowie die Serien- und Parallelersatzschaltung. Es zeigt
die Werte für den Cursor, einen Punkt unter dem Mauszeiger, einen Abtastwert des Durchlaufs oder,
standardmässig, den Netzwerkeingang.

## Frequenzdurchlauf und Diagramme

Das Feld „Frequenzdurchlauf“ legt Start, Ende und Anzahl der Punkte fest, auf linearer oder
logarithmischer Skala. Der Durchlauf wird im Diagramm grün gezeichnet, mit einem Pfeil in Richtung
steigender Frequenz, und wird während des Abstimmens laufend neu berechnet.

Jedes der drei Frequenzdiagramme hat ein Formatmenü, wie bei einem Netzwerkanalysator:

- Log Mag (|S11| in dB) und Lin Mag (|Γ|)
- Phase von Γ
- VSWR, Rückflussdämpfung, Fehlanpassungsdämpfung
- Realteil, Imaginärteil und Betrag von Zin
- Gruppenlaufzeit von Γ (−dφ/dω, in ns)
- Mathematik: die [berechneten Kurven](#berechnete-kurven)

Die gewählten Formate sind eine Benutzereinstellung, die von einer Sitzung zur nächsten erhalten bleibt;
sie gehören nicht zum Projekt. Fährt man mit der Maus über ein Diagramm, bewegt sich der Cursor im
Smith-Diagramm, und umgekehrt.

## Messcursor

Die Schaltfläche **Cursor** über dem Diagramm zeigt zwei Cursor, A und B, im Smith-Diagramm und in den drei
Frequenzdiagrammen, wie bei einem Oszilloskop. Ziehen Sie sie im Smith-Diagramm oder in einem
Frequenzdiagramm. Das Panel „Messungen“ wählt die verfolgte Kurve (Frequenzdurchlauf, gemessene Last,
Vergleichskurve oder berechnete Kurve) und das gemessene Frequenzdiagramm.

| Modus | Verhalten |
|---|---|
| **An Kurve einrasten** ein (Standard) | A und B gleiten auf der Kurve, bei denselben Frequenzen in allen Diagrammen |
| **An Kurve einrasten** aus | A und B sind freie Punkte im Smith-Diagramm; auch die Pegel Y1 und Y2 lassen sich in den Frequenzdiagrammen ziehen |
| Alt beim Ziehen im Smith-Diagramm | Das Gegenteil von An Kurve einrasten |
| Umschalt beim Ziehen | Nächstes Minimum der Kurve |

Die Tabelle zeigt Frequenz, R, X und Γ bei A und B, ihre Differenzen und dann für das gemessene
Frequenzdiagramm die Werte, die Steigung, Minimum, Maximum, Mittelwert, Spitze-Spitze-Wert und das Band. Das
Band ist der Bereich um das Minimum, der auf oder unter der **Schwelle** bleibt (bei der Rückflussdämpfung um
das Maximum, auf oder über ihr). Es wird nur zwischen A und B gesucht: ≤ oder ≥ vor einer Frequenz bedeutet,
dass es weiter reicht. Zwischen zwei Stützstellen des Frequenzdurchlaufs wird linear interpoliert. Die Cursor
werden im Projekt gespeichert.

## Berechnete Kurven

Das Panel „Mathematik“ berechnet bis zu vier Kurven aus dem Frequenzdurchlauf, der eingeschaltet sein muss. Sie
werden in den Frequenzdiagrammen im Format **Mathematik** gezeichnet; die erste stellt das dritte
Frequenzdiagramm darauf ein, wenn keines dieses Format hat. Die Cursor können ihnen folgen.

| Element | Bedeutung |
|---|---|
| `S11`, `Z`, `Y` | Reflexionsfaktor, Impedanz (Ω) und Admittanz (S) am Eingang des Netzwerks, komplex |
| `T1`, `T2`… | S11 der Vergleichskurven, in ihrer Reihenfolge, bei denselben Frequenzen |
| `f`, `Z0`, `pi`, `j` | Frequenz (Hz), Bezugsimpedanz, Konstanten |
| `+ - * / ^` und Klammern | Komplexe Rechnung |
| `abs`, `re`, `im`, `phase`, `conj` | Betrag, Teile, Phase (Grad, abgewickelt), Konjugierte |
| `db`, `log`, `log10`, `exp`, `sqrt` | 20·log10 des Betrags, natürlicher und dekadischer Logarithmus, Exponentialfunktion, Quadratwurzel |
| `min`, `max` | Mit einem Argument der Extremwert über den Durchlauf, mit mehreren der Extremwert bei jeder Frequenz |
| `deriv` | Ableitung nach der Frequenz, pro Hertz |

Beispiele: `abs(S11 - T1)` (Abstand zu einer Vergleichskurve), `im(Z)/(2*pi*f)*1e9` (äquivalente
Serieninduktivität in nH), `db(S11) - min(db(S11))`. Ist das Ergebnis komplex, wird sein Realteil gezeichnet und
ein Hinweis angezeigt. Die Ausdrücke werden im Projekt gespeichert.

## Frequenzmarker

Die Marker M1 … M8 halten gewählte Frequenzen fest, zum Beispiel dort, wo ein Band angepasst werden soll.
Ein Klick in ein Frequenzdiagramm oder Umschalt+Klick auf die Durchlauf- oder Bandkurve im Smith-Diagramm
setzt einen Marker; das Feld „Marker“ (Reiter Design) fügt ebenfalls Marker hinzu und nimmt eine exakte
Frequenz an. Es zeigt für jeden Marker Z, Rückflussdämpfung und VSWR am Eingang.

- Ziehen im Frequenzdiagramm ändert die Frequenz; mit Umschalt rastet der Marker an einem Minimum von |S11|
  ein. Die Schaltfläche **Minimum** macht dasselbe.
- Ziehen im Smith-Diagramm stimmt das gewählte Element (sonst das letzte abstimmbare) bei der Markerfrequenz
  ab. Die gestrichelte Kurve zeigt, wohin der Punkt kann; die anderen Marker folgen.

Ein Klick auf einen Marker (Smith-Diagramm, Frequenzdiagramm oder Zeile im Feld) wählt ihn: f0 übernimmt seine
Frequenz, Punkte und Anpassung arbeiten dort, und f0 folgt dem Marker. Rückgängig stellt das alte f0 her. Ein Marker in der Mitte passt diese Frequenz an, das Minimum kann aber etwas daneben
liegen. Marker werden im Projekt gespeichert.

## Kreise

Das Feld „Kreise“ zeichnet Kreise mit konstantem VSWR, konstantem |Γ| und konstanter Güte Q, mit
Schaltflächen für Voreinstellungen (VSWR 1.2 … 10, |Γ| −20 … −3 dB, Eingabe in dB, Q 0.2 … 10) und Schaltern für die Beschriftungen im Diagramm.

## Vorlesungsmodus

Der Vorlesungsmodus zeigt für jedes Element den Kreis mit konstantem r oder konstantem g, dem es folgt, mit
einer Beschriftung Δx / Δb wie auf den Vorlesungsfolien, sowie die Symmetrie z ↔ y bezüglich des
Mittelpunkts.
