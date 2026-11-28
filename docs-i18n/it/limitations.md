# Limitazioni

## Calcolo

- L'impedenza caratteristica di una linea con perdite resta reale (approssimazione a basse perdite).
- La resistenza serie di un componente a Q finito non varia con la frequenza.
- La sintesi dell'adattamento presuppone elementi senza perdite e linee in aria (εr = 1), e adatta solo a f0.
  Doppio stub: i due stub sono dello stesso tipo. π e T: due soluzioni.
- Ottimizzatore multibanda: ricerca numerica (Nelder-Mead a partire dai valori correnti e da 12 punti di
  partenza casuali, seme fisso), senza garanzia di ottimo globale.
    - Regola i valori di R, L e C, i rapporti dei trasformatori, e la lunghezza (da 0 a 360°) e l'impedenza
      (da Z0/5 a 5·Z0) di linee e stub; non i circuiti R-L-C.
    - Usa 15 punti per banda durante la ricerca e 41 per la tabella; l'adattamento punta a Z0.
    - Con 4 elementi o più, la ricerca blocca l'interfaccia per alcuni secondi.
    - Un valore di partenza al di fuori di questi intervalli (ad esempio una linea più lunga di 360°) viene
      riportato al loro interno, quindi l'elemento può cambiare leggermente.
- L'arrotondamento alle serie E prende il valore più vicino; le linee non vengono arrotondate.
- Amplificatore: cerchi per una sola frequenza alla volta; nessuna figura di merito unilaterale.

## File

- Touchstone 1.x solo a 1 o 2 porte: niente versione 2.0, niente parametri H o G, niente Z o Y a 2 porte.
- Le tabelle CSV non accettano la virgola decimale.
- La netlist LTspice è verificata da un solutore indipendente, non da LTspice stesso. Un carico fisso o
  tabulato è sostituito dal suo equivalente serie a f0; le perdite delle linee sono costanti.
- Netlist in formato Smith: il verso del trasformatore non è documentato da Dellsperger, e le resistenze
  serie dei componenti non vengono scritte.
- I progetti Smith `.xmlsc` non vengono letti. Di un file CITI si legge solo il primo blocco di dati, e il
  file non viene convertito in Touchstone.
- Un link è limitato a circa 6000 caratteri.
- La modalità di visualizzazione (Z / Y, graduazioni, tema) e la cronologia degli annullamenti non vengono
  salvate.

## Interfaccia

- Nessuna griglia fuori dal disco (|Γ| > 1), tranne nella carta estesa: lì vengono collocati i punti attivi,
  che sono segnalati.
- Un'etichetta della griglia può essere nascosta da una traiettoria.
- Lo sweep traccia solo l'ingresso della rete; l'asse del VSWR è limitato a 10.
- In modalità corso, una resistenza non mostra alcun cerchio (segue un arco di x o di b).
- Solo l'immagine della carta può essere copiata negli appunti; lo schema si esporta in SVG.
- Il trascinamento di un punto richiede un mouse o uno schermo tattile; con la tastiera, modificare il valore
  nel suo campo.
- Non verificati: Firefox e Safari, schermi tattili, stampa su carta e apertura diretta di `index.html` da
  `file://`.
- Le traduzioni tedesca, italiana e spagnola non sono state riviste da madrelingua.

## Non incluso

Queste funzioni di Smith sono escluse di proposito:

- conversione S → H / Z / Y / A e riesportazione, diagramma polare di S12 / S21;
- conversione CITI → Touchstone;
- Touchstone 2.0 e file con più di 2 porte;
- analisi delle tolleranze (Monte Carlo) e modelli microstrip.
