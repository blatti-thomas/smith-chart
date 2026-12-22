# Server MCP (agenti IA)

L'applicazione desktop può essere pilotata da un agente IA (Claude Code, Codex, Antigravity, qualsiasi client del
[Model Context Protocol](https://modelcontextprotocol.io)): l'agente legge i progetti aperti, modifica la
rete, avvia l'ottimizzatore e recupera le esportazioni.

## Attivarlo

1. **Impostazioni → Server MCP**: spuntare *Attiva il server MCP*. È disattivato per impostazione predefinita.
2. Spuntare *Consenti agli agenti di modificare i progetti* se l'agente può cambiare un progetto. Senza, può solo leggere: ogni strumento segnato *sì* qui sotto è rifiutato, `batch` compreso. L'impostazione vale per tutte le finestre, è disattivata di default e si può togliere in qualsiasi momento.
3. Copiare la configurazione per il proprio agente con i pulsanti sotto le opzioni e incollarla nell'agente:

| Agente | Cosa fare |
|---|---|
| Claude Code | Eseguire il comando copiato `claude mcp add smith-chart -- node …` |
| Codex | Incollare il blocco copiato in `~/.codex/config.toml` |
| Antigravity e altri client | Incollare il JSON copiato nei `mcpServers` della configurazione MCP (Antigravity: `~/.gemini/config/mcp_config.json`) |

L'agente richiede [Node.js](https://nodejs.org) 18 o successivo per avviare il bridge (`~/.smith-chart/mcp-bridge.js`,
copiato dall'applicazione all'avvio).

## Cosa può fare l'agente

Una finestra contiene un progetto: l'agente elenca le finestre (`list_windows`) e indica quella su cui lavora.

| Strumento | Modifica il progetto | Scopo |
|---|---|---|
| `list_windows`, `get_schema`, `get_project`, `get_results` | no | Finestre e progetti aperti, formato di un progetto, valori calcolati (Z, Γ, VSWR, RL, Q, bande, sweep) |
| `export_data` | no | Punti, sweep e cerchi (CSV), netlist LTspice e Smith, grafico, curve e schema in SVG, PNG (larghezza, altezza, dpi, trasparente, ritaglio, legenda) o PDF vettoriale, link; `path` scrive nella cartella condivisa |
| `set_view` | no | Solo visualizzazione: adattamento, zoom, centro, piano (Smith, Z, Y, Γ polare), scala degli assi, griglie Z / Y, unità, etichette, carta estesa, tema, curve |
| `analyze` | no | S11 e VSWR nel punto migliore e peggiore, frequenza del minimo, bande in cui la perdita di ritorno raggiunge un obiettivo (fmin, fmax, larghezza), per la rete o una traccia di confronto |
| `measure` | no | Valori di una curva a due frequenze, differenza, pendenza, minimo, massimo, media, picco-picco e banda a una soglia, per la rete, una traccia di confronto o un'espressione matematica |
| `tolerance` | no | Dispersione della risposta con le tolleranze dei componenti (angoli o Monte-Carlo con seed, `rel` o `abs`), disegnata sulla carta e sui grafici |
| `optimize_discrete` | sì | Migliori valori da E12 / E24 / E96 o da un elenco proprio, per gli elementi scelti |
| `set_project`, `update_project`, `add_element`, `update_element`, `remove_element` | sì | Modificare il progetto |
| `optimize`, `import_measurement`, `undo`, `redo`, `save_project` | sì | Ottimizzatore, carico misurato, cronologia, salvataggio (con `path`: una nuova cartella di progetto nella cartella condivisa) |
| `new_window`, `close_window`, `open_project` | sì | Aprire o chiudere una finestra, aprire un progetto della cartella condivisa (un progetto già aperto in un'altra finestra è rifiutato) |
| `batch` | sì | Più chiamate in un solo passo di annullamento, tutto o niente |
| `add_overlay` | sì | Traccia di confronto sulla carta e sui grafici; i suoi scarti sono in `get_results` |
| `move_element`, `reorder_elements`, `duplicate_element` | sì | Spostare, riordinare o copiare elementi |
| `update_overlay`, `remove_overlay` | sì | Nome, colore, stile (spessore, tratto, marcatori), riferimento, rimozione di una traccia di confronto (fino a 16) |
| `edit_collection` | sì | Aggiungere, modificare o rimuovere punti dati, marcatori, marcatori di frequenza, cerchi, bande; modificare lo sweep e l'amplificatore; ogni voce ha un `label` |

Gli strumenti che modificano il progetto rispondono in poche righe; `verbose: true` aggiunge i valori calcolati. Una linea o uno stub può essere dato con `length_mm`, `er` / `eps_eff` e `fref`; vengono restituite entrambe le descrizioni.

Ogni modifica di un agente è un solo passo di annullamento (`Ctrl+Z`).

## Sicurezza

- Il server ascolta solo su `127.0.0.1`, con una porta casuale e un token che cambiano a ogni avvio. Sono
  scritti in `~/.smith-chart/mcp.json`, leggibile solo dal proprio utente.
- Un agente non accede ad alcun file per impostazione predefinita. *Impostazioni → Server MCP → Sfoglia…* condivide una sola cartella: il `path` di `add_overlay` e `import_measurement` (S1P, S2P, CITI, CSV, con `max_points` per sfoltire i dati) e i file scritti dall'agente sono limitati a essa, i collegamenti verso l'esterno sono rifiutati. Finché non si sceglie una cartella, nessun file viene letto o scritto.
- Per raggiungere l'applicazione da un'altra macchina o da WSL quando l'applicazione gira su Windows, impostare
  `SMITH_MCP_HOST`, `SMITH_MCP_PORT` e `SMITH_MCP_TOKEN` nell'ambiente del bridge. Il server ascolta comunque solo sulla macchina
  locale: da WSL funziona solo con la rete in modalità mirrored.
