# Verstärker

![Verstärkerfeld mit Stabilitätskreisen im Diagramm](screenshots/amplifier-light.png#only-light)
![Verstärkerfeld mit Stabilitätskreisen im Diagramm](screenshots/amplifier-dark.png#only-dark)

*Das Verstärkerfeld mit dem Beispiel BFG33G: S-Parameter, Stabilitätskreise, Verstärkung und Rauschzahl.*

Das Feld „Verstärker (S-Parameter)“ übernimmt die S-Parameter eines Transistors, von Hand eingegeben oder
aus einer importierten `.s2p`- oder CITI-Datei gelesen. Es zeichnet im Diagramm:

- die Stabilitätskreise am Eingang und am Ausgang;
- Kreise konstanter Verstärkung;
- Kreise konstanter Rauschzahl (wenn Rauschparameter vorhanden sind).

Es liefert die Stabilitätsfaktoren K und μ sowie die maximalen Verstärkungen MAG und MSG.

Bei einer importierten `.s2p`- oder CITI-Datei zeigt das Feld zusätzlich eine Verstärkungstabelle pro
Frequenz (K, μ, MAG, MSG) sowie Diagramme von Verstärkung, Stabilität und Rückflussdämpfung über der
Frequenz.

## Wie das Netzwerk angeschlossen wird

Die vom Transistor gesehene Quelle ist der Netzwerkeingang. Man beginnt mit 50 Ω als „Last“ und baut das
Netzwerk zum Transistor hin auf (Methode 2 von Dellspergers Beispiel 14).

## Grenzen

Die Kreise werden jeweils für eine einzige Frequenz gezeichnet; die Verstärkungstabelle und die Diagramme
decken alle Frequenzen einer importierten Datei ab. Es gibt keine unilaterale Gütezahl (unilateral figure
of merit).
