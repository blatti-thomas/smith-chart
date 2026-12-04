# Automatische Anpassung

## Synthese

Das Feld „Automatische Anpassung“ synthetisiert ein Netzwerk, das die Last bei f0 an Z0 oder an eine
beliebige Impedanz (konjugiert komplexe Anpassung) anpasst. Die Familien sind:

| Familie | Einzelheiten |
|---|---|
| L-Netzwerk | Bis zu 4 Lösungen, je nach Bereich der Last |
| π und T | Bei vorgegebenem Q; je zwei Lösungen |
| Einzelstub | Leerlauf oder Kurzschluss, zwei Positionen |
| Doppelstub | Vorgegebener Abstand; der verbotene Bereich wird gekennzeichnet. Beide Stubs sind vom selben Typ. |
| λ/4-Transformator | Reelle Last, oder Anpassleitung + λ/4 bei einer komplexen Last |
| Leitung in Reihe + Blindwiderstand | |
| Einzelne Leitung in Reihe | Leitung mit berechneter Impedanz |

Bei π und T ist Q die höchste Knotengüte innerhalb des Netzwerks.

## Bewertung der Lösungen

Die Lösungen werden nach maximaler Knotengüte Q und nach tatsächlicher Bandbreite geordnet. Die Bandbreite
ist der Bereich um f0, in dem die Rückflussdämpfung über einem Schwellwert bleibt. Sie wird gemessen, indem
das synthetisierte Netzwerk mit dem Lastmodell des Projekts über der Frequenz durchlaufen wird. Jede Lösung zeigt
ausserdem, ob sie ein Tiefpass oder ein Hochpass ist und ob sie Gleichstrom durchlässt oder sperrt.

## Normwerte

Das Feld „Normwerte“ rundet die Elementwerte auf die Reihen E12, E24 oder E96, pro Element oder für das
ganze Netzwerk. Γ, Rückflussdämpfung und VSWR werden vor und nach der Rundung angezeigt. Die Rundung nimmt
den nächstgelegenen Wert auf logarithmischer Skala; Leitungen werden nicht gerundet.

## Mehrband-Anpassung

Das Feld „Mehrband“ nimmt bis zu 8 Bänder (zum Beispiel 863 … 870 MHz und 2.4 … 2.4835 GHz) und ein Ziel
für die Rückflussdämpfung auf. Jedes Band wird im Diagramm eingezeichnet (dicker grüner Strich,
Beschriftungen B1, B2…) und in den Kurven schattiert. Eine Tabelle gibt die schlechteste Rückflussdämpfung
und das schlechteste VSWR jedes Bands an. Sobald ein Band gesetzt ist, wird die Sweep-Kurve ausserhalb
der Bänder mit minimaler Strichstärke gezeichnet.

Zum Optimieren:

1. Eine Topologie aufbauen, zum Beispiel zwei L-C-Glieder oder zwei Leitungsabschnitte.
2. „Optimieren“ im Editor jedes abzustimmenden Elements ankreuzen.
3. Auf „Optimieren“ klicken. Das Werkzeug sucht die Werte, die die schlechteste Rückflussdämpfung über alle
   Bänder gleichzeitig maximieren.
4. Das Ergebnis bei Bedarf mit `Strg+Z` rückgängig machen.

Der Optimierer stimmt R-, L- und C-Werte, Transformatorverhältnisse sowie Länge (0 bis 360°) und Impedanz
(Z0/5 bis 5·Z0) von Leitungen und Stubs ab. R-L-C-Schaltungen stimmt er nicht ab. Es handelt sich um eine
numerische Suche, ohne Garantie für ein globales Optimum. Siehe die [Einschränkungen](limitations.md).

Grenzen und Normwerte: In den Einstellungen legt „Grenzen des Optimierers“ Minimum und Maximum für R, L, C,
Leitungsimpedanz und Übersetzungsverhältnis fest (leer: keine Grenze) sowie E12, E24 oder E96 für R, L und C.
Ein zum Optimieren markiertes Element kann in seinem Editor eigene Grenzen erhalten; sie haben Vorrang. Mit
einer Reihe nennt das Ergebnis auch die schlechteste RL vor dem Runden.

Jedes Band hat eigene Farbe, Strichbreite und Linienart im Diagramm (die Farbe hinterlegt auch die Kurven);
sie werden mit dem Projekt gespeichert.
