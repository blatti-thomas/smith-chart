# Änderungsprotokoll

Änderungen jeder Version, die neueste zuerst.

## 0.12.0 - 2026-12-22

- Die Γ-Ebene ist jetzt Polar, wie auf einem Netzwerkanalysator: Kreise mit konstantem |Γ|, Phasenstrahlen, Achsen in Re Γ und Im Γ geteilt
- Marker zeigen zuerst die Werte der dargestellten Ebene: Realteil, Imaginärteil und Winkel in Polar, Z oder Y in den anderen Ebenen
- Z- und Y-Ebene: jede Achse hat ihren eigenen Maßstab, mit einer Schaltfläche 1:1 für denselben Maßstab auf beiden

## 0.11.0 - 2026-12-22

- Smith-, Z-, Y- und Γ-Ebene, die Verläufe, Sweep, Kreise und Punkte projizieren, nicht nur die Achsen
- Messcursor A und B im Smith-Diagramm und in den Frequenzdiagrammen, an einer Kurve eingerastet oder frei, mit Differenzen, Steigung, Extremwerten, Mittelwert und Band
- Berechnete Kurven aus S11, Z, Y und den Vergleichskurven, dargestellt in den Frequenzdiagrammen
- MCP: neues Werkzeug measure, und die erste Anfrage an einen Projekt-Tab wird jetzt beantwortet

## 0.10.1 - 2026-12-21

- Animierte Andockvorschau, gruppierbare Panel-Tabs und Bedienelemente für das Kompaktlayout
- Größenverstellbarer Schaltplanbereich mit integrierter Bauteilpalette
- Sichtbarkeit importierter Messlasten einstellbar und besser erkennbare Schlosssymbole
- Einheitliche Projekt-Tabs, übersetzte Bereiche und Sprachauswahl im Menü Optionen

## 0.10.0 - 2026-12-21

- Projekt-Tabs, andockbare und größenverstellbare Bereiche und ein automatisches Kompaktlayout
- Zoom und Großansicht für Sweep-Diagramme, komplexe Ebene und Winkelmessung
- Kurvengebundene Marker mit Frequenzeinstellung, Punktsichtbarkeit und Verschiebesperren
- Ersetzen automatischer π/T-Netzwerke und Löschen von Bauteilen mit Entf

## 0.9.0 - 2026-12-20

- Optionale Beschriftungen für Punkte, Elemente, Marker, Kreise, Bänder und Vergleichskurven, bis zu 16 Kurven
- MCP: vollständige Bearbeitung von Elementen und Listen, physikalische Leitungslänge, geteilter Ordner für Dateien, Ansichts- und Bildexportoptionen (PDF, Zuschneiden, Ebenen)
- MCP: Kurvenanalyse, Toleranzstreuung, Optimierervariablen, diskrete Optimierung, Fensterwerkzeuge und Batch

## 0.8.1 - 2026-12-15

- Auge- und Ziel-Symbole für die Schaltflächen Sichtbarkeit und Referenz der Vergleichskurven
- Neuigkeiten in die vier Oberflächensprachen übersetzt

## 0.8.0 - 2026-12-15

- Neues Fenster „Neuigkeiten“ (Menü Hilfe) mit den Änderungen jeder Version, einmal nach einem Update angezeigt

## 0.7.2 - 2026-12-15

- Import-Schaltfläche „Datei laden“ verkürzt, Details in eine Hilfezeile verschoben

## 0.7.1 - 2026-12-15

- Die Vergleichs-Schaltfläche funktioniert, die Beschriftungen von „Datei laden“ sind klarer

## 0.7.0 - 2026-12-15

- Kurven überlagern, um gemessene und simulierte Daten zu vergleichen

## 0.6.3 - 2026-12-11

- Die eingegebene Drehung von arg Γ wird als Leitungs- und Stub-Winkel angezeigt
- Die vertikale Skala der Plots bleibt stabil, während ein Punkt oder der Regler gezogen wird

## 0.6.2 - 2026-12-11

- RLC-Symbole für Reihen- und Parallelschaltung neu gezeichnet
- Aufrechtes RLC-Reihensymbol, größere Palettensymbole mit dünnerem Strich

## 0.6.1 - 2026-12-11

- Zahnrad-Symbol für die Einstellungen, größere und weiter auseinanderliegende Palettensymbole

## 0.6.0 - 2026-12-11

- Bauteilsymbole in der Palette (Buchstaben in den Einstellungen), Menüsymbole, ein einziges Untermenü Export, deutlichere Menütrennlinien

## 0.5.3 - 2026-12-11

- Für Leitungen bleibt nur das Längenfeld λ/4

## 0.5.2 - 2026-12-10

- Projekt umbenennen (Ordner, JSON und Netzlisten) in den Projekteigenschaften

## 0.5.1 - 2026-12-10

- Bei einem fehlgeschlagenen vollständigen Speichern wird die Ursache angezeigt
- Zuletzt verwendete Projekte löschen, beim Speichern einen gelöschten Projektordner neu anlegen, beide Ebenen standardmäßig

## 0.5.0 - 2026-12-10

- Anzeige des Speicherstatus, Einstellungsfenster, Leitungslänge als arg Γ in λ/4

## 0.4.0 - 2026-12-10

- Mehrere Projekte gleichzeitig öffnen, ein Fenster pro Projekt
- MCP-Server für KI-Agenten hinzugefügt (Claude Code, Codex, Antigravity)

## 0.3.11 - 2026-12-04

- Grenzen für den Optimierer, Runden auf E-Reihen und ein Linienstil pro Band hinzugefügt

## 0.3.10 - 2026-12-04

- Drag and drop zum Einfügen, Ersetzen, Verschieben und Löschen von Elementen
- Ein Klick auf einen Marker wählt ihn als Anpassungsfrequenz, größere Klickfläche
- Magnetische Schritte beim Ziehen von Werten und Markern

## 0.3.9 - 2026-12-04

- Frequenzmarker auf Sweep und Bändern, ziehbar, um ein Element bei seiner Frequenz abzustimmen

## 0.3.8 - 2026-12-03

- Den Punkt eines R-L-C-Elements entlang seines R-, L- oder C-Ortes ziehen

## 0.3.7 - 2026-12-03

- Werte per Klick bearbeiten, Last konjugieren und Felder in Tabs gruppieren

## 0.3.6 - 2026-12-01

- Die R-L-C-Topologie folgt ihrer Verbindung, |Γ| wird in dB angezeigt
- Eingabe und Anzeige von Kreisen mit konstantem |Γ| in dB

## 0.3.5 - 2026-11-29

- Rückmeldungen umgesetzt: Kreise, Messdatenimport und Anpassungsfrequenz

## 0.3.4 - 2026-11-28

- „Stub“ wird in der deutschen Oberfläche einheitlich verwendet

## 0.3.3 - 2026-11-28

- Datenpunkte per Doppelklick auf das Diagramm hinzufügen
- Neues Fenster „Neues Projekt“, das in einen Projektordner speichert

## 0.3.2 - 2026-11-27

- Menü zum Ein- und Ausblenden der Felder hinzugefügt

## 0.3.1 - 2026-11-27

- Option für die Bezeichnung Shunt oder Parallel hinzugefügt

## 0.3.0 - 2026-11-27

- Mehrband-Anpassungsoptimierer und VNA-Plotformate hinzugefügt
- Update-Suche und Installation in der Anwendung hinzugefügt

## 0.2.1 - 2026-11-19

- Wartungsversion.

## 0.2.0 - 2026-11-19

- Menü Datei in der oberen Leiste, Toast für Statusmeldungen
- Menüleiste, Dokumentation, Einstellungen, CITI-Import und Verstärker-Plots
- Linux-Builds als AppImage und tar.gz hinzugefügt
- Windows-Codesignierung über SignPath vorbereitet

## 0.1.0 - 2026-11-17

- Numerische Engine und Testsuite hinzugefügt (Phase 1)
- Smith-Diagramm mit adaptiven Z/Y-Gittern (Phase 2)
- Netzwerk-Editor, Inspektor, Sweep, verknüpfte Plots und Rückgängig hinzugefügt (Phase 3)
- Die Engine ist frei von Seiten-Bezeichnern
- Anpassungssynthese, E-Reihen, Touchstone, Netzlisten und Links hinzugefügt
- Anpassungsfeld, Normwerte, Dateien, Link und Kursmodus hinzugefügt (Phase 4)
- Stabilitäts-, Gewinn- und Rauschkreise hinzugefügt (Phase 4b)
- Englische Quelle und mehrsprachige Oberfläche (en, fr, de, it, es)
- Beispiele aus den Kursfolien entfernt, Schaltfläche „Neues Projekt“ hinzugefügt

