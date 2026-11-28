# Netzwerkelemente

Das Netzwerk wird von der Last zur Quelle aufgebaut. Ein Serienelement verschiebt die Impedanz entlang
eines Kreises konstanten r; ein Parallelelement verschiebt sie entlang eines Kreises konstanten g. Jedes
Element zeichnet seine Trajektorie im Diagramm, abgetastet von null bis zu seinem Wert.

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
Grad, in λ oder in mm (elektrisch oder physikalisch).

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

Eine Parallel-R-L-C-Schaltung in Reihe eingefügt, eine Serien-R-L-C-Schaltung parallel eingefügt, und die
beiden anderen Kombinationen.

## Werte null und unendlich

Ein Elementwert von null oder unendlich wird akzeptiert: Das Element wird durchlässig oder sperrend. Das
Rechenwerk behandelt Kurzschlüsse und Leerläufe exakt, ohne Division vor der Anzeige.
