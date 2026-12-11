# File ed esportazioni

## Progetti

| Azione | Risultato |
|---|---|
| Salva (`Ctrl+S`) | Scrive la cartella del progetto (applicazione desktop) o la scarica come `Nome.zip` (browser) |
| Apri (`Ctrl+O`) | Legge `Nome.json`; l'applicazione desktop apre anche una cartella di progetto |
| Rinomina (File → Proprietà del progetto) | Cambia il nome del progetto: la cartella, `Nome.json` e le netlist vengono rinominati. Rifiutato se esiste già un progetto con quel nome nella stessa posizione |
| Nuova finestra (`Ctrl+Maiusc+N`) | Applicazione desktop: apre un'altra finestra, un progetto per finestra. Un progetto già aperto in una finestra non viene aperto due volte: quella finestra passa in primo piano |
| Copia il link | Codifica il progetto nell'indirizzo della pagina |

Il salvataggio è automatico nell'applicazione desktop: tre secondi dopo l'ultima modifica `Nome.json` viene
riscritto (il ritardo riparte a ogni modifica) e un'ultima volta alla chiusura della finestra. `Ctrl+S` scrive
tutto: il JSON, `images/`, `data/` e `netlists/`. La barra in alto mostra il nome del progetto e il suo stato:
Salvato, Salvataggio…, Modifiche non salvate o Salvataggio non riuscito; il titolo della finestra porta il
nome, con un punto finché le modifiche non sono salvate. Il browser non salva automaticamente: `Ctrl+S`
scarica `Nome.zip`.

La cartella del progetto contiene:

```
Nome/
  Nome.json
  images/    carta, schema e grafici, in SVG e PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Nome.cir (LTspice), Nome.ckt (formato Smith)
```

Un file di uscita che non può essere prodotto viene saltato, e il messaggio di stato indica quale.
Nell'applicazione desktop, `Nome.json` viene salvato di nuovo circa 3 s dopo ogni modifica, il titolo della
finestra mostra `Nome •` finché il progetto non è salvato, e il menu File elenca i progetti recenti.
L'applicazione scrive solo all'interno della cartella del progetto aperto.

Un link è limitato a circa 6000 caratteri: per condividere un carico tabulato voluminoso, usare il file
JSON. La modalità di visualizzazione (Z / Y, graduazioni, tema) e la cronologia degli annullamenti non sono
salvate nel progetto.

## Importazioni

Questi file vengono importati come carico:

- Touchstone `.s1p` e `.s2p` (versione 1.x, formati MA / DB / RI, unità da Hz a GHz). Per un `.s2p`, la
  porta 2 è chiusa su un carico a scelta.
- File CITI, compresi i parametri di rumore. Viene letto solo il primo blocco di dati.
- Tabelle CSV «frequenza, R, X». Questo comprende i file `LastZ.txt` di EZNEC.

Lo sweep prende l'intervallo di frequenze del file, con un punto per ogni punto misurato (al massimo 2001):
la curva passa per ogni punto misurato. f0 sceglie il punto della misura da cui parte l'adattamento:
inserirlo nella barra superiore, o fare doppio clic sulla curva.

Un file trascinato sulla finestra si apre direttamente: un file `.json` come progetto, qualsiasi altro file
come misura.

## Esportazioni

Tutte le esportazioni sono in un unico pulsante **Esporta** del pannello «File ed esportazioni» e in **File, Esporta**.

| Esportazione | Formato |
|---|---|
| Carta | SVG, PNG, appunti |
| Schema | SVG |
| Punti, sweep e cerchi | CSV (separatore `;` o `,`) |
| Netlist LTspice | `.cir` |
| Netlist in formato Smith | `.ckt` (formato di Dellsperger) |

Il CSV dei cerchi fornisce il centro e il raggio di ciascun cerchio nel piano Γ; per un cerchio di |Γ|, la colonna note ne riporta il valore in dB.

!!! warning "Netlist LTspice"
    La netlist LTspice è verificata da un risolutore indipendente, non da LTspice stesso. Un carico fisso o
    tabulato è sostituito dal suo equivalente serie a f0, e le perdite delle linee sono costanti.
