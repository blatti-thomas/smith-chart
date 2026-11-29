# Erste Schritte

## Das Fenster

Beim ersten Start öffnet sich der Dialog „Neues Projekt“. Geben Sie dem Projekt einen Namen, einen
Speicherort (Desktop-Anwendung), Z0, f0, die Startlast R + jX und, wenn Sie möchten, einen Autor und eine
Beschreibung. Die Vorlage „Beispiel: BFG33G bei 2 GHz“ lädt das Verstärkerbeispiel. Derselbe Dialog öffnet
sich über die Schaltfläche „Neues Projekt“ und das Menü Datei.

Die Menüleiste enthält:

| Menü | Inhalt |
|---|---|
| Datei | Öffnen, Speichern, Link, Import, Exporte |
| Bearbeiten | Rückgängig, Wiederholen, Löschen |
| Ansicht | Ebenen (Z, Y, Z+Y), Skalenteilung, erweitertes Diagramm, vertikaler Schaltplan, Vorlesungsmodus, Diagramme, Design |
| Felder | Schaltplan, Bauteilleiste, Diagramme, rechte Spalte und jedes Feld ein- oder ausblenden |
| Optionen | Einstellungen |
| Hilfe | Dokumentation, Tastenkürzel, HF-Konventionen, Über |

`F1` öffnet die integrierte Dokumentation in der Sprache der Oberfläche. Das Menü „Sprache“ wechselt die
Sprache der Oberfläche. Standardmässig wird die Sprache des Browsers verwendet, und die Wahl wird
gespeichert.

## Ein Netzwerk aufbauen

Das Netzwerk wird **von der Last zur Quelle** aufgebaut. Das erste Element liegt an der Last; die
Eingangsimpedanz wird nach dem letzten Element gesehen.

1. `Z0` und `f0` in der oberen Leiste einstellen („f0 / fmatch“: Bei einer gemessenen Last ist f0 auch
   die Frequenz, an der die Anpassung beginnt).
2. Die Last im Schaltplan anklicken und eingeben: Z, Y, normierter Wert, Γ, S11, R-L-C-Schaltung oder
   Tabelle Z(f). Sie können auch den aktiven Datenpunkt (standardmässig DP1) im Diagramm ziehen.
3. Elemente mit den Schaltflächen „Reihe“ und „Parallel“ hinzufügen. Das neue Element wird nach dem
   gewählten Element eingefügt, auf der Quellenseite. Sein Wertfeld erhält den Fokus: Wert eintippen, dann
   Enter drücken.

## Einen Wert eingeben

Werte werden in freier technischer Notation eingegeben: `6.8p`, `6,8 pF`, `15n`, `869M`, `2k2`, `4R7`,
`1e-9`. Sowohl der Punkt als auch das Komma werden als Dezimaltrennzeichen akzeptiert.

Bei Präfixen und Einheiten wird Gross-/Kleinschreibung unterschieden: `m` ist Milli, `M` ist Mega. Eine
mehrdeutige Eingabe wie `869mhz` wird abgelehnt.

## Einen Wert abstimmen

| Aktion | Wirkung |
|---|---|
| Mausrad oder Pfeiltasten ↑ ↓ in einem Feld | ± 1 % (± 1° bei einem Winkel); Umschalt: × 10; Alt: ÷ 10 |
| Schieberegler „Einstellung“ | Überstreicht den daneben gewählten Bereich (standardmässig die ganze Ortskurve, von null bis unendlich); kehrt beim Loslassen in die Mitte zurück |
| Einen TP-Punkt im Diagramm ziehen | Stimmt das Element, das an diesem Punkt endet, entlang seiner Ortskurve ab |
| Den aktiven DP (standardmässig DP1) ziehen | Verschiebt eine feste Last |

## Tastenkürzel

| Taste | Aktion |
|---|---|
| `F1` | Dokumentation |
| `Strg+Z` / `Strg+Y` | Rückgängig / Wiederholen |
| `Strg+S` | Projektordner speichern (im Browser eine `.zip`) |
| `Strg+O` | Ein Projekt öffnen |
| `Entf` | Gewähltes Element löschen |
| `Esc` | Auswahl aufheben oder ein Menü schliessen |
| ← → | Im Schaltplan navigieren |
| `+` `−` `0` und Pfeiltasten | Diagramm zoomen, anpassen und verschieben |

## Ein Projekt teilen

Das Projekt wird in der Adresse der Seite kodiert, daher genügt „Link kopieren“, um es zu teilen.
„Speichern“ schreibt den ganzen Projektordner; siehe [Dateien und Exporte](files-and-exports.md).
