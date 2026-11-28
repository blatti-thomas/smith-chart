# Smith-Diagramm

Smith-Diagramm (Smith Chart) ist ein interaktives Smith-Diagramm und Werkzeug zur Impedanzanpassung. Es
wurde für den Kurs SysRF (HEIG-VD, Kapitel 8) entwickelt, um Smith V3.10 von F. Dellsperger zu ersetzen.
Das ganze Werkzeug besteht aus einer einzigen HTML-Datei: Es braucht weder Installation noch
Netzwerkverbindung. Die Oberfläche ist auf Englisch, Französisch, Deutsch, Italienisch und Spanisch
verfügbar.

![L-Anpassnetzwerk, Smith-Diagramm und Diagramme des Frequenzdurchlaufs](screenshots/main-light.png#only-light)
![L-Anpassnetzwerk, Smith-Diagramm und Diagramme des Frequenzdurchlaufs](screenshots/main-dark.png#only-dark)

*Ein L-Netzwerk (2.055 nH in Reihe, 4.862 pF parallel) passt eine Last von 15 + j10 Ω bei 1 GHz an 50 Ω an:
Schaltplan, Trajektorien der Elemente im Diagramm, VSWR-Kreis, Anzeigefeld und Diagramme des
Frequenzdurchlaufs.*

## Was es kann

- Ein Anpassnetzwerk von der Last zur Quelle aufbauen, mit konzentrierten Bauelementen, Leitungen, Stubs
  und einem idealen Transformator, und die Trajektorie jedes Elements im Diagramm sehen.
- Z, Y, Γ, VSWR, Rückflussdämpfung, Fehlanpassungsdämpfung und Q an jeder Stelle des Diagramms ablesen.
- Anpassnetzwerke automatisch synthetisieren (L, π, T, Stubs, λ/4-Transformator) und die Lösungen
  bewerten.
- Ein Netzwerk gleichzeitig über mehrere Frequenzbänder optimieren.
- Einen Verstärker entwerfen: Stabilitäts-, Verstärkungs- und Rauschzahlkreise.
- Messungen im Touchstone-, CITI- und CSV-Format importieren; Diagramm, Schaltplan, CSV-Daten und
  Netzlisten exportieren.

## Herunterladen

Desktop-Builds sind jedem
[Release](https://github.com/blatti-thomas/smith-chart/releases/latest) beigefügt. Die folgenden Links
zeigen immer auf die neueste Version.

| Plattform | Download |
|---|---|
| Windows (Installationsprogramm) | [Smith-Chart-Windows-Setup-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Setup-x64.exe) |
| Windows (portabel, ohne Installation) | [Smith-Chart-Windows-Portable-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Portable-x64.exe) |
| macOS, Apple Silicon (M1 und neuer) | [Smith-Chart-macOS-arm64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-arm64.dmg) |
| macOS, Intel | [Smith-Chart-macOS-x64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-x64.dmg) |
| Linux, x86-64 (AppImage) | [Smith-Chart-Linux-x86_64.AppImage](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x86_64.AppImage) |
| Linux, x86-64 (Archiv) | [Smith-Chart-Linux-x64.tar.gz](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x64.tar.gz) |

Sie können das Installationsprogramm auch weglassen: Laden Sie das Repository herunter und öffnen Sie
`index.html` in einem Browser. Das direkte Öffnen über `file://` wurde nicht geprüft; siehe
[Einschränkungen](limitations.md).

### Erster Start

Die Builds sind nicht codesigniert. Sie werden vom öffentlichen GitHub-Actions-Workflow des Repositorys
erstellt.

- **Windows:** SmartScreen kann beim ersten Start warnen. Klicken Sie auf „Weitere Informationen“, dann auf
  „Trotzdem ausführen“.
- **macOS:** Öffnen Sie die Anwendung beim ersten Mal mit Rechtsklick → Öffnen, oder führen Sie
  `xattr -dr com.apple.quarantine "/Applications/Smith Chart.app"` aus.
- **Linux:** Machen Sie das AppImage ausführbar (`chmod +x Smith-Chart-Linux-x86_64.AppImage`) und starten
  Sie es. Auf neueren Ubuntu-Versionen braucht es FUSE 2 (`libfuse2`); andernfalls verwenden Sie das
  Archiv.

## Quellcode und Lizenz

Der Quellcode liegt auf [GitHub](https://github.com/blatti-thomas/smith-chart), unter der MIT-Lizenz.
