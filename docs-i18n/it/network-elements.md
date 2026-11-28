# Elementi della rete

La rete si costruisce dal carico verso la sorgente. Un elemento in serie sposta l'impedenza lungo un cerchio
a r costante; un elemento in parallelo la sposta lungo un cerchio a g costante. Ogni elemento traccia la
propria traiettoria sulla carta, campionata da zero fino al suo valore.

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
lunghezza in gradi, in λ o in mm (elettrica o fisica).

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

Un circuito R-L-C parallelo inserito in serie, un circuito R-L-C serie inserito in parallelo, e le altre due
combinazioni.

## Valori nulli e infiniti

Un valore nullo o infinito di un elemento è accettato: l'elemento diventa trasparente o bloccante. Il motore
tratta esattamente cortocircuiti e circuiti aperti, senza divisione prima della visualizzazione.
