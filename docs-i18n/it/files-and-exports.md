# File ed esportazioni

## Progetti

| Azione | Risultato |
|---|---|
| Salva (`Ctrl+S`) | Scrive la cartella del progetto (applicazione desktop) o la scarica come `Name.zip` (browser) |
| Apri (`Ctrl+O`) | Legge `Name.json`; l'applicazione desktop apre anche una cartella di progetto |
| Copia il link | Codifica il progetto nell'indirizzo della pagina |

La cartella del progetto contiene:

```
Name/
  Name.json
  images/    carta, schema e grafici, in SVG e PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Name.cir (LTspice), Name.ckt (formato Smith)
```

Un file di uscita che non può essere prodotto viene saltato, e il messaggio di stato indica quale.
Nell'applicazione desktop, `Name.json` viene salvato di nuovo circa 3 s dopo ogni modifica, il titolo della
finestra mostra `Name •` finché il progetto non è salvato, e il menu File elenca i progetti recenti.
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

Un file trascinato sulla finestra si apre direttamente: un file `.json` come progetto, qualsiasi altro file
come misura.

## Esportazioni

| Esportazione | Formato |
|---|---|
| Carta | SVG, PNG, appunti |
| Schema | SVG |
| Punti, sweep e cerchi | CSV (separatore `;` o `,`) |
| Netlist LTspice | `.cir` |
| Netlist in formato Smith | `.ckt` (formato di Dellsperger) |

Il CSV dei cerchi fornisce il centro e il raggio di ciascun cerchio nel piano Γ.

!!! warning "Netlist LTspice"
    La netlist LTspice è verificata da un solutore indipendente, non da LTspice stesso. Un carico fisso o
    tabulato è sostituito dal suo equivalente serie a f0, e le perdite delle linee sono costanti.
