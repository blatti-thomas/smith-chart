# Adattamento automatico

## Sintesi

Il pannello «Adattamento automatico» sintetizza una rete che adatta il carico a Z0, o a un'impedenza
qualsiasi (adattamento coniugato), a f0. Le famiglie sono:

| Famiglia | Dettaglio |
|---|---|
| Rete ad L | Fino a 4 soluzioni, a seconda della regione del carico |
| π e T | A Q imposto; due soluzioni ciascuna |
| Stub singolo | Aperto o in cortocircuito, due posizioni |
| Doppio stub | Spaziatura imposta; la zona proibita è segnalata. I due stub sono dello stesso tipo. |
| Trasformatore λ/4 | Carico reale, oppure linea di avvicinamento + λ/4 per un carico complesso |
| Linea serie + reattanza | |
| Linea serie singola | Linea di impedenza calcolata |

Per π e T, Q è il Q di nodo più alto all'interno della rete.

## Classificazione delle soluzioni

Le soluzioni sono classificate in base al Q di nodo massimo e alla larghezza di banda effettiva. La larghezza
di banda è l'intervallo attorno a f0 in cui la perdita di ritorno resta al di sopra di una soglia. Viene
misurata eseguendo uno sweep della rete sintetizzata con il modello di carico del progetto. Ogni soluzione
indica inoltre se è passa-basso o passa-alto e se lascia passare o blocca la continua (DC).

## Valori normalizzati

Il pannello «Valori normalizzati» arrotonda i valori degli elementi alle serie E12, E24 o E96, per singolo
elemento o per l'intera rete. Γ, perdita di ritorno e VSWR sono mostrati prima e dopo l'arrotondamento.
L'arrotondamento prende il valore più vicino su scala logaritmica; le linee non vengono arrotondate.

## Adattamento multibanda

Il pannello «Multibanda» accetta fino a 8 bande (ad esempio 863 … 870 MHz e 2.4 … 2.4835 GHz) e un
obiettivo di perdita di ritorno. Ogni banda è tracciata sulla carta (tratto verde spesso, etichette B1,
B2…) e ombreggiata sui grafici. Una tabella fornisce la peggiore perdita di ritorno e il peggiore VSWR di
ciascuna banda. Appena una banda è definita, la curva dello sweep fuori dalle bande è tracciata con lo
spessore minimo.

Per ottimizzare:

1. Costruire una topologia, ad esempio due celle L-C o due tratti di linea.
2. Spuntare «Ottimizza» nell'editor di ciascun elemento da regolare.
3. Fare clic su «Ottimizza». Lo strumento cerca i valori che massimizzano la peggiore perdita di ritorno su
   tutte le bande contemporaneamente.
4. Se necessario, annullare il risultato con `Ctrl+Z`.

L'ottimizzatore regola i valori di R, L e C, i rapporti dei trasformatori, e la lunghezza (da 0 a 360°) e
l'impedenza (da Z0/5 a 5·Z0) di linee e stub. Non regola i circuiti R-L-C. Si tratta di una ricerca
numerica, senza garanzia di ottimo globale. Vedere i [limiti](limitations.md).

Limiti e valori normalizzati: nelle impostazioni, «Limiti dell'ottimizzatore» fissa minimo e massimo per R, L,
C, impedenza di linea e rapporto di trasformazione (vuoto: nessun limite) e la serie E12, E24 o E96 per R, L e C.
Un elemento da ottimizzare può avere limiti propri nel suo editor; hanno la precedenza. Con una serie, il
risultato indica anche il peggior RL prima dell'arrotondamento.

Ogni banda ha colore, spessore e stile di linea propri sulla carta (il colore ombreggia anche i grafici);
sono salvati con il progetto.
