# MCP-Server (KI-Agenten)

Die Desktop-Anwendung kann von einem KI-Agenten gesteuert werden (Claude Code, Codex, Antigravity, jeder Client des
[Model Context Protocol](https://modelcontextprotocol.io)): Der Agent liest die offenen Projekte, ändert das
Netzwerk, startet den Optimierer und holt die Exporte.

## Einschalten

1. **Einstellungen → MCP-Server**: *MCP-Server aktivieren* ankreuzen. Standardmässig ist er aus.
2. *Agenten dürfen Projekte ändern* ankreuzen, wenn der Agent ein Projekt ändern darf. Ohne dies kann er nur lesen: jedes unten mit *ja* markierte Werkzeug wird abgelehnt, auch `batch`. Die Einstellung gilt für alle Fenster, ist standardmässig aus und kann jederzeit entfernt werden.
3. Die Konfiguration für Ihren Agenten mit den Schaltflächen unter den Optionen kopieren und im Agenten einfügen:

| Agent | Vorgehen |
|---|---|
| Claude Code | Den kopierten Befehl `claude mcp add smith-chart -- node …` ausführen |
| Codex | Den kopierten Block in `~/.codex/config.toml` einfügen |
| Antigravity und andere Clients | Das kopierte JSON in die `mcpServers` der MCP-Konfiguration einfügen (Antigravity: `~/.gemini/config/mcp_config.json`) |

Der Agent braucht [Node.js](https://nodejs.org) 18 oder neuer, um die Bridge zu starten (`~/.smith-chart/mcp-bridge.js`,
beim Start von der Anwendung kopiert).

## Was der Agent tun kann

Ein Fenster enthält ein Projekt: Der Agent listet die Fenster (`list_windows`) und nennt dasjenige, mit dem er arbeitet.

| Werkzeug | Ändert das Projekt | Zweck |
|---|---|---|
| `list_windows`, `get_schema`, `get_project`, `get_results` | nein | Offene Fenster und Projekte, Projektformat, berechnete Werte (Z, Γ, VSWR, RL, Q, Bänder, Sweep) |
| `export_data` | nein | Punkte, Sweep und Kreise (CSV), LTspice- und Smith-Netzlisten, Diagramm, Kurven und Schaltbild als SVG, PNG (Breite, Höhe, dpi, transparent, Zuschnitt, Legende) oder Vektor-PDF, Link; `path` schreibt in den freigegebenen Ordner |
| `set_view` | nein | Nur Anzeige: Einpassen, Zoom, Mitte, Ebene (Smith, Z, Y, Γ polar), Achsenmaßstab, Z-/Y-Gitter, Einheiten, Beschriftungen, erweitertes Diagramm, Theme, Kurven |
| `analyze` | nein | S11 und VSWR am besten und schlechtesten Punkt, Frequenz des Minimums, Bänder mit einer Rückflussdämpfung ab einem Ziel (fmin, fmax, Breite), für das Netzwerk oder eine Vergleichskurve |
| `measure` | nein | Werte einer Kurve bei zwei Frequenzen, Differenz, Steigung, Minimum, Maximum, Mittelwert, Spitze-Spitze und Band an einer Schwelle, für das Netzwerk, eine Vergleichskurve oder einen mathematischen Ausdruck |
| `tolerance` | nein | Streuung der Antwort bei Bauteiltoleranzen (Ecken oder Monte-Carlo mit Seed, `rel` oder `abs`), im Diagramm und in den Kurven gezeichnet |
| `optimize_discrete` | ja | Beste Werte aus E12 / E24 / E96 oder aus einer eigenen Liste für gewählte Elemente |
| `set_project`, `update_project`, `add_element`, `update_element`, `remove_element` | ja | Das Projekt bearbeiten |
| `optimize`, `import_measurement`, `undo`, `redo`, `save_project` | ja | Optimierer, gemessene Last, Verlauf, Speichern (mit `path`: neuer Projektordner im geteilten Ordner) |
| `new_window`, `close_window`, `open_project` | ja | Fenster öffnen oder schließen, ein Projekt des geteilten Ordners öffnen (ein in einem anderen Fenster offenes Projekt wird abgelehnt) |
| `batch` | ja | Mehrere Aufrufe als ein Rückgängig-Schritt, ganz oder gar nicht |
| `add_overlay` | ja | Vergleichskurve über Diagramm und Plots; ihre Abweichungen stehen in `get_results` |
| `move_element`, `reorder_elements`, `duplicate_element` | ja | Elemente verschieben, neu ordnen oder kopieren |
| `update_overlay`, `remove_overlay` | ja | Name, Farbe, Stil (Breite, Strich, Marker), Referenz, Entfernen einer Vergleichskurve (bis zu 16) |
| `edit_collection` | ja | Datenpunkte, Marker, Frequenzmarker, Kreise, Bänder hinzufügen, ändern oder entfernen; Sweep und Verstärker ändern; jeder Eintrag hat ein `label` |

Werkzeuge, die das Projekt ändern, antworten kurz; `verbose: true` fügt die berechneten Werte hinzu. Eine Leitung oder ein Stub kann mit `length_mm`, `er` / `eps_eff` und `fref` angegeben werden; beide Beschreibungen werden zurückgegeben.

Jede Änderung eines Agenten ist ein einziger Rückgängig-Schritt (`Strg+Z`).

## Sicherheit

- Der Server hört nur auf `127.0.0.1`, mit einem zufälligen Port und einem Token, die sich bei jedem Start ändern. Sie
  werden in `~/.smith-chart/mcp.json` geschrieben, nur für Ihren Benutzer lesbar.
- Ein Agent erreicht standardmässig keine Datei. *Einstellungen → MCP-Server → Durchsuchen…* gibt einen einzigen Ordner frei: der `path` von `add_overlay` und `import_measurement` (S1P, S2P, CITI, CSV, mit `max_points` zum Ausdünnen) und die vom Agenten geschriebenen Dateien sind darauf beschränkt, Links aus dem Ordner heraus werden abgelehnt. Solange kein Ordner gewählt ist, wird keine Datei gelesen oder geschrieben.
- Um die Anwendung von einem anderen Rechner oder von WSL aus zu erreichen, wenn sie unter Windows läuft,
  `SMITH_MCP_HOST`, `SMITH_MCP_PORT` und `SMITH_MCP_TOKEN` in der Umgebung der Bridge setzen. Der Server hört weiterhin nur auf dem lokalen
  Rechner: Von WSL aus funktioniert das nur mit gespiegeltem Netzwerk.
