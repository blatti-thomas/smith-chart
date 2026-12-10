# Netzwerkelemente

Das Netzwerk wird von der Last zur Quelle aufgebaut. Ein Serienelement verschiebt die Impedanz entlang
eines Kreises konstanten r; ein Parallelelement verschiebt sie entlang eines Kreises konstanten g. Jedes
Element zeichnet seine Trajektorie im Diagramm, abgetastet von null bis zu seinem Wert.

## Schaltbild bearbeiten

Ziehen Sie ein Element aus der Palette auf das Schaltbild: ein Balken zeigt die Einfügestelle. Auf der Mitte
eines Elements abgelegt, ersetzt es dieses (dieselbe Art behält ihre Werte und ändert nur die Schaltung).
Ein Element im Schaltbild lässt sich verschieben oder durch Herausziehen löschen. Das gewählte Element hat
auch eine ×-Schaltfläche. Esc bricht das Ziehen ab; Rückgängig (Ctrl+Z) macht jede Aktion rückgängig. Ein
Klick auf die Palette fügt weiterhin nach dem gewählten Element ein.

## Einrasten

Mit **Einrasten** (Schaltfläche neben der Palette, standardmässig an) bewegen sich Punkte und Marker im
Smith-Diagramm sowie der Schieberegler eines Elements in Stufen: Normwerte der gewählten E-Reihe für R, L und
C, 5° für Leitungen und Stubs, 0,1 für das Übersetzungsverhältnis. Im Frequenzdiagramm rastet ein Marker an
einem Minimum, einer Bandgrenze oder f0 ein, sonst auf runden Frequenzen. Alt halten zum freien Ziehen.
Eingetippte Werte werden nie gerundet.

## Last

Die Last (der aktive Datenpunkt, standardmässig DP1) kann sein:

- eine feste Impedanz, eingegeben als Z, Y, normierter Wert, Γ oder S11 (dB und Phase);
- eine Serien- oder Parallel-R-L-C-Schaltung;
- eine Tabelle Z(f), importiert aus einer Touchstone-, CITI- oder CSV-Datei.

Bei einem Frequenzdurchlauf bleibt eine feste Impedanz konstant (wie in Smith), eine R-L-C-Schaltung
ändert sich mit der Frequenz, und eine Tabelle wird linear auf Γ interpoliert, ohne Extrapolation.

## Konzentrierte Bauelemente

R, L und C, in Reihe oder parallel. L und C akzeptieren eine endliche Güte Q: Der Serienwiderstand wird
direkt angegeben oder aus einem Q bei einer Frequenz abgeleitet. Dieser Widerstand ist über der Frequenz
konstant.

Z_L = jωL, Z_C = 1/(jωC), ω = 2πf.

## Leitungen

Eine Leitung in Reihe hat einen Wellenwiderstand Zc, eine effektive Permittivität εr_eff und eine Länge in
Grad als Drehung von arg Γ (eine volle Umdrehung ist λ/2, also 180° = λ/4 und die Länge in λ/4 ist arg Γ / 180),
in λ/4, in λ oder in mm (elektrisch oder physikalisch).

- Die elektrische Länge ist bei einer Bezugsfrequenz definiert. Die Leitung behält ihre physikalische
  Länge, wenn sich die Frequenz ändert.
- Physikalische Länge = elektrische Länge / √εr_eff.
- Die Dämpfung α ist in dB pro Meter physikalischer Länge angegeben. Standardmässig folgt sie
  α·√(f/f_ref) (Leiterverluste); sie kann auch konstant sein.
- Die Trajektorie wird auch mit Verlusten gezeichnet.

## Stubs

Parallele Stubs mit Leerlauf oder Kurzschluss, optional mit Verlusten:

- Leerlauf-Stub: Y = tanh(γl)/Zc;
- Kurzschluss-Stub: Y = coth(γl)/Zc.

## Idealer Transformator

Ein idealer Transformator mit Verhältnis n ergibt Zin = n²·Z, mit n = Windungen auf der Quellenseite /
Windungen auf der Lastseite. Die Richtung des Verhältnisses wird in der Oberfläche angezeigt.

## R-L-C-Kombinationen

Wie in Smith lassen sich zwei R-L-C-Makrobauteile einfügen: ein Parallel-R-L-C in Reihe und ein
Serien-R-L-C parallel. Die Schaltung folgt der Anschlussart: Wird ein R-L-C von Reihe auf parallel
umgestellt, wird es zum Serien-R-L-C, und umgekehrt. Die beiden anderen Kombinationen brauchen kein
Makrobauteil: Ein Serien-R-L-C in Reihe ist R, L und C nacheinander in Reihe, ein Parallel-R-L-C parallel
ist R, L und C nacheinander parallel. Ein mit einer früheren Version gespeichertes Projekt, das eine davon
enthält, wird mit diesen gleichwertigen R-, L- und C-Elementen geöffnet.

Die Lage des Punkts nach einem R-L-C hängt wie bei L und C von der Frequenz ab: Auf der einen Seite der
Resonanz überwiegt L, auf der anderen C. Bei Resonanz heben sich L und C auf, und der Punkt liegt auf der
reellen Achse, bestimmt durch R.

## Werte null und unendlich

Ein Elementwert von null oder unendlich wird akzeptiert: Das Element wird durchlässig oder sperrend. Das
Rechenwerk behandelt Kurzschlüsse und Leerläufe exakt, ohne Division vor der Anzeige.
