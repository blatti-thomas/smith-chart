# Diagramm und Punkte

## Ebenen und Raster

Das Diagramm zeigt die Z-Ebene, die Y-Ebene oder beide überlagert (standardmäßig beide; die Wahl steht unter Optionen → Einstellungen, Angezeigte Ebenen). Die Rasterdichte passt
sich der Zoomstufe an. Die Beschriftungen sind normiert oder in Ω / mS.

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

Die gewählten Formate sind eine Benutzereinstellung, die von einer Sitzung zur nächsten erhalten bleibt;
sie gehören nicht zum Projekt. Fährt man mit der Maus über ein Diagramm, bewegt sich der Cursor im
Smith-Diagramm, und umgekehrt.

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
