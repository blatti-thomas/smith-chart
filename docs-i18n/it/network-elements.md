# Elementi della rete

La rete si costruisce dal carico verso la sorgente. Un elemento in serie sposta l'impedenza lungo un cerchio
a r costante; un elemento in parallelo la sposta lungo un cerchio a g costante. Ogni elemento traccia la
propria traiettoria sulla carta, campionata da zero fino al suo valore.

## Modificare lo schema

Trascina un elemento dalla tavolozza sullo schema: una barra mostra dove verrà inserito. Rilasciato al centro
di un elemento, lo sostituisce (lo stesso tipo mantiene i valori e cambia solo collegamento). Trascina un
elemento dello schema per spostarlo, o fuori dallo schema per eliminarlo. L'elemento selezionato ha anche un
pulsante ×. Esc annulla il trascinamento; Annulla (Ctrl+Z) ripristina ciascuna azione. Un clic sulla
tavolozza inserisce sempre dopo l'elemento selezionato.

## Aggancio magnetico

Con **Aggancio** attivo (pulsante accanto alla tavolozza, attivo per default), trascinare un punto o un
marcatore sulla carta, o usare il cursore di un elemento, procede a scatti: valori della serie E scelta per R,
L e C, 5° per linee e stub, 0,1 per il rapporto di un trasformatore. Su un grafico un marcatore è attratto da
un minimo, un bordo di banda o f0, altrimenti da frequenze tonde. Tieni premuto Alt per trascinare
liberamente. I valori digitati non vengono mai arrotondati.

## Carico

Il carico (il punto dati attivo, DP1 per impostazione predefinita) può essere:

- un'impedenza fissa, inserita come Z, Y, valore normalizzato, Γ o S11 (dB e fase);
- un circuito R-L-C serie o parallelo;
- una tabella Z(f), importata da un file Touchstone, CITI o CSV.

Durante uno sweep, un'impedenza fissa resta fissa (come in Smith), un circuito R-L-C varia con la frequenza,
e una tabella è interpolata linearmente su Γ, senza estrapolazione.

## Elementi concentrati

R, L e C, in serie o in parallelo. L e C accettano un Q finito: la resistenza serie è data direttamente,
oppure ricavata da un Q a una data frequenza. Questa resistenza è costante con la frequenza.

Z_L = jωL, Z_C = 1/(jωC), ω = 2πf.

## Linee

Una linea di trasmissione in serie ha un'impedenza caratteristica Zc, una permittività efficace εr_eff e una
lunghezza data come rotazione di arg Γ in gradi (un giro vale λ/2, quindi 180° valgono λ/4 e la lunghezza in λ/4
è arg Γ / 180), in λ/4, in λ o in mm (elettrica o fisica).

- La lunghezza elettrica è definita a una frequenza di riferimento. La linea conserva la sua lunghezza
  fisica quando la frequenza varia.
- Lunghezza fisica = lunghezza elettrica / √εr_eff.
- Le perdite α sono in dB per metro di lunghezza fisica. Per impostazione predefinita seguono α·√(f/f_ref)
  (perdite nei conduttori); possono anche essere costanti.
- La traiettoria è tracciata anche in presenza di perdite.

## Stub

Stub in parallelo aperti o in cortocircuito, con perdite opzionali:

- stub aperto: Y = tanh(γl)/Zc;
- stub in cortocircuito: Y = coth(γl)/Zc.

## Trasformatore ideale

Un trasformatore ideale di rapporto n dà Zin = n²·Z, con n = spire lato sorgente / spire lato carico. Il
verso del rapporto è indicato nell'interfaccia.

## Combinazioni R-L-C

Come in Smith, si possono inserire due macrocomponenti R-L-C: un R-L-C parallelo in serie e un R-L-C serie
in parallelo. Il circuito segue il collegamento: passando un R-L-C da serie a parallelo diventa un R-L-C
serie, e viceversa. Le altre due combinazioni non richiedono un macrocomponente: un R-L-C serie in serie è
R, L e C in serie uno dopo l'altro, e un R-L-C parallelo in parallelo è R, L e C in parallelo uno dopo
l'altro. Un progetto salvato da una versione precedente con una di esse si apre con questi elementi R, L e C
equivalenti.

La posizione del punto dopo un R-L-C dipende dalla frequenza, come per L e C: da un lato della risonanza
domina L, dall'altro C. Alla risonanza L e C si annullano e il punto si trova sull'asse reale, definito da
R.

## Valori nulli e infiniti

Un valore nullo o infinito di un elemento è accettato: l'elemento diventa trasparente o bloccante. Il motore
tratta esattamente cortocircuiti e circuiti aperti, senza divisione prima della visualizzazione.
