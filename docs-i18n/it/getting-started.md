# Per iniziare

## La finestra

Al primo avvio si apre la finestra di dialogo «Nuovo progetto». Assegnare al progetto un nome, una posizione
(applicazione desktop), Z0, f0, il carico iniziale R + jX e, se si desidera, un autore e una descrizione. Il
modello «Esempio: BFG33G a 2 GHz» carica l'esempio dell'amplificatore. La stessa finestra di dialogo si apre
dal pulsante «Nuovo progetto» e dal menu File.

La barra dei menu contiene:

| Menu | Contenuto |
|---|---|
| File | Apri, salva, link, importazione, esportazioni |
| Modifica | Annulla, ripeti, elimina |
| Visualizza | Piani (Z, Y, Z+Y), graduazioni, carta estesa, schema verticale, modalità corso, grafici, tema |
| Pannelli | Mostra o nasconde lo schema, la tavolozza, i grafici, la colonna di destra e ciascun pannello |
| Opzioni | Impostazioni |
| Aiuto | Documentazione, scorciatoie da tastiera, convenzioni RF, informazioni |

`F1` apre la documentazione integrata, nella lingua dell'interfaccia. Il menu «Lingua» cambia la lingua
dell'interfaccia. Per impostazione predefinita si usa la lingua del browser, e la scelta viene ricordata.

## Costruire una rete

La rete si costruisce **dal carico verso la sorgente**. Il primo elemento tocca il carico; l'impedenza
d'ingresso si vede dopo l'ultimo elemento.

1. Impostare `Z0` e `f0` nella barra superiore («f0 / fmatch»: con un carico misurato, f0 è anche la
   frequenza da cui parte l'adattamento).
2. Fare clic sul carico nello schema e inserirlo: Z, Y, valore normalizzato, Γ, S11, circuito R-L-C o
   tabella Z(f). Si può anche trascinare il punto dati attivo (DP1 per impostazione predefinita) sulla
   carta.
3. Aggiungere gli elementi con i pulsanti «Serie» e «Parallelo». Il nuovo elemento è inserito dopo
   l'elemento selezionato, dal lato della sorgente. Il suo campo del valore riceve il focus: digitare il
   valore, poi premere Invio.

## Inserire un valore

I valori usano una notazione ingegneristica libera: `6.8p`, `6,8 pF`, `15n`, `869M`, `2k2`, `4R7`, `1e-9`.
Come separatore decimale sono accettati sia il punto sia la virgola.

Prefissi e unità distinguono maiuscole e minuscole: `m` è milli, `M` è mega. Un inserimento ambiguo come
`869mhz` viene rifiutato.

## Regolare un valore

| Gesto | Effetto |
|---|---|
| Rotellina del mouse o frecce ↑ ↓ su un campo | ± 1 % (± 1° per un angolo); Maiusc: × 10; Alt: ÷ 10 |
| Cursore «Regolazione» | Percorre l'intervallo scelto accanto (per impostazione predefinita l'intero luogo, da zero all'infinito); torna al centro quando viene rilasciato |
| Trascinare un punto TP sulla carta | Regola l'elemento che termina in quel punto, lungo il suo luogo |
| Trascinare il DP attivo (DP1 per impostazione predefinita) | Sposta un carico fisso |

## Scorciatoie da tastiera

| Tasto | Azione |
|---|---|
| `F1` | Documentazione |
| `Ctrl+Z` / `Ctrl+Y` | Annulla / ripeti |
| `Ctrl+S` | Salva la cartella del progetto (un `.zip` in un browser) |
| `Ctrl+O` | Apre un progetto |
| `Canc` | Elimina l'elemento selezionato |
| `Esc` | Deseleziona, o chiude un menu |
| ← → | Spostamento nello schema |
| `+` `−` `0` e frecce | Zoom, adatta la vista e spostamento della carta |

## Condividere un progetto

Il progetto è codificato nell'indirizzo della pagina, quindi «Copia il link» basta per condividerlo.
«Salva» scrive l'intera cartella del progetto; vedere [File ed esportazioni](files-and-exports.md).
