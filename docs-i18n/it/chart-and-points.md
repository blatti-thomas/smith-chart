# Carta e punti

## Piani e griglia

La carta mostra il piano Z, il piano Y o entrambi sovrapposti (entrambi per impostazione predefinita; la scelta è in Opzioni → Impostazioni, Piani visualizzati). La densità della griglia si
adatta al livello di zoom. Le etichette sono normalizzate oppure in Ω / mS.

I pulsanti Smith / Z (R, X) / Y (G, B) / Polar (Γ) sopra la carta cambiano il piano stesso. Traiettorie, sweep,
cerchi e punti vi sono tutti proiettati, e i punti si trascinano come sulla carta di Smith. Un marcatore
mostra prima le coordinate del piano.

- Z e Y sono piani cartesiani: R e X, G e B. Ogni asse riempie la finestra, quindi i cerchi possono apparire
  come ellissi. Il pulsante 1:1 dà la stessa scala ai due assi.
- Polar mostra Γ come il formato Polar di un analizzatore di reti: cerchi di |Γ|
  costante e raggi di fase costante. La carta di Smith è lo stesso piano sotto un'altra griglia, quindi una
  curva ha la stessa forma su entrambi. Gli assi sono graduati in Re Γ e Im Γ, il bordo in gradi, e un marcatore
  dà parte reale, parte immaginaria e angolo.

L'opzione «Carta estesa» mostra la carta fino a |Γ| = 2, con la griglia della regione r < 0. I punti con
|Γ| > 1 sono segnalati come «attivo / instabile».

Per impostazione predefinita la carta usa tre tinte: Z in rosso, Y in blu, lo sweep in frequenza in verde.
Traiettorie, cerchi e selezione sono disegnati a inchiostro e si distinguono per lo stile del tratto e per
un'etichetta. Questa tavolozza è stata verificata per il daltonismo. Si può modificare nelle
[impostazioni](settings.md).

## Navigare

| Gesto | Effetto |
|---|---|
| Rotellina del mouse | Zoom, centrato sul puntatore |
| Trascinare lo sfondo | Spostamento |
| `0` o il pulsante Adatta | Adatta la vista |
| Doppio clic sulla carta | Aggiunge un punto dati; sulla curva di un carico misurato o R-L-C, imposta f0 |
| `+` `−` e frecce | Zoom e spostamento da tastiera |

## Punti

Lo strumento usa gli stessi nomi di Smith:

| Punto | Significato |
|---|---|
| **DP** (data point, punto dati) | Un punto di carico inserito dall'utente. Il DP attivo (DP1 per impostazione predefinita) è il carico del progetto. |
| **TP** (transformed point, punto trasformato) | L'impedenza dopo ciascun elemento: TP2 segue il primo elemento, TP3 il secondo, e così via. |
| **SP** (sweep point, punto di sweep) | Un campione dello sweep in frequenza. |

Trascinare un punto TP regola l'elemento che termina in quel punto, lungo il suo luogo. Trascinare il DP
attivo sposta un carico fisso.

Un clic sul carico o su un elemento (punto sulla carta, simbolo dello schema o riga di una tabella) apre accanto una finestra per modificarne i valori; Esc la chiude. Il pulsante **Coniuga** sostituisce il carico con il suo complesso coniugato (un carico R-L-C diventa l'impedenza fissa coniugata a f0).

Un elemento R-L-C ha tre valori: scegli nella sua finestra, alla riga **Trascina**, quale cambia (R, L o C), oppure premi quel tasto mentre trascini il suo punto TP. La curva tratteggiata mostra dove può andare il punto.

### Più punti dati

Un doppio clic all'interno della carta aggiunge un punto dati in quella posizione (la sua impedenza è letta
da Γ, allo zoom corrente) e lo rende il carico. Nulla viene aggiunto fuori dal disco |Γ| ≤ 1, e un progetto
contiene al massimo 100 punti dati. Il nuovo punto si chiama DPn, dove n è la sua posizione nell'elenco:
dopo una rimozione, un numero può essere riutilizzato.

Con un carico misurato (Z(f)) o R-L-C, un doppio clic non sostituisce mai il carico. Sulla curva, imposta f0
(mostrato come «f0 / fmatch» nella barra superiore) alla frequenza di quel punto, che diventa il punto di
partenza dell'adattamento. Altrove non fa nulla.

Gli altri punti dati restano sulla carta, a inchiostro con la loro etichetta; un clic su uno di essi lo rende il carico e ne apre i valori. La tabella «Punti» li elenca: un clic su una riga rende quel punto il carico,
oppure lo si rimuove con il suo pulsante × (l'ultimo rimane). Attivare o aggiungere un punto sostituisce un
carico R-L-C o Z(f) con un'impedenza fissa; un messaggio lo segnala, e l'annullamento ripristina il carico.
L'elenco è salvato nel file di progetto e nel link; un progetto meno recente si apre con un solo punto dati,
il suo carico.

## Lettura

Il pannello di lettura fornisce Z, Y, Γ (modulo in dB e fase), VSWR, perdita di ritorno, perdita di
disadattamento, Q, i valori normalizzati e i componenti equivalenti serie e parallelo. Mostra i valori per
il cursore, un punto sorvolato, un campione dello sweep o, per impostazione predefinita, l'ingresso della
rete.

## Sweep in frequenza e grafici

Il pannello «Sweep in frequenza» imposta la frequenza iniziale, quella finale e il numero di punti, su scala
lineare o logaritmica. Lo sweep è tracciato sulla carta in verde, con una freccia nel verso delle frequenze
crescenti, e viene ricalcolato in tempo reale durante la regolazione.

Ciascuno dei tre grafici in frequenza ha un menu di formato, come su un analizzatore di reti:

- Log Mag (|S11| in dB) e Lin Mag (|Γ|)
- Fase di Γ
- VSWR, perdita di ritorno, perdita di disadattamento
- Parte reale, parte immaginaria e modulo di Zin
- Ritardo di gruppo di Γ (−dφ/dω, in ns)
- Matematica: le [curve calcolate](#curve-calcolate)

I formati scelti sono un'impostazione dell'utente, conservata da una sessione all'altra; non fanno parte del
progetto. Passare il puntatore su un grafico sposta il cursore sulla carta, e viceversa.

## Cursori di misura

Il pulsante **Cursori** sopra la carta mostra due cursori, A e B, sulla carta e sui tre grafici, come su un
oscilloscopio. Trascinali sulla carta o su un grafico. Il pannello «Misure» sceglie la curva seguita (sweep,
carico misurato, traccia di confronto o curva calcolata) e il grafico misurato.

| Modalità | Comportamento |
|---|---|
| **Aggancia alla curva** attivo (predefinito) | A e B scorrono lungo la curva, alle stesse frequenze sulla carta e sui grafici |
| **Aggancia alla curva** disattivo | A e B sono punti liberi della carta; anche i livelli Y1 e Y2 si trascinano sui grafici |
| Alt trascinando sulla carta | Il contrario di Aggancia alla curva |
| Maiusc trascinando | Minimo della curva più vicino |

La tabella dà la frequenza, R, X e Γ in A e B, le loro differenze, poi per il grafico misurato i valori, la
pendenza, il minimo, il massimo, la media, il valore picco-picco e la banda. La banda è l'intervallo attorno al
minimo che resta alla **Soglia** o al di sotto (attorno al massimo, alla soglia o al di sopra, per la perdita di
ritorno). È cercata solo tra A e B: ≤ o ≥ davanti a una frequenza significa che prosegue oltre. Tra due campioni
dello sweep i valori sono interpolati linearmente. I cursori sono salvati nel progetto.

## Curve calcolate

Il pannello «Matematica» calcola fino a quattro curve a partire dallo sweep, che deve essere attivo. Sono
disegnate sui grafici in formato **Matematica**; la prima imposta il terzo grafico su questo formato se nessuno
lo ha. I cursori possono seguirle.

| Elemento | Significato |
|---|---|
| `S11`, `Z`, `Y` | Coefficiente di riflessione, impedenza (Ω) e ammettenza (S) all'ingresso della rete, complessi |
| `T1`, `T2`… | S11 delle tracce di confronto, nel loro ordine, alle stesse frequenze |
| `f`, `Z0`, `pi`, `j` | Frequenza (Hz), impedenza di riferimento, costanti |
| `+ - * / ^` e parentesi | Calcolo complesso |
| `abs`, `re`, `im`, `phase`, `conj` | Modulo, parti, fase (gradi, srotolata), coniugato |
| `db`, `log`, `log10`, `exp`, `sqrt` | 20·log10 del modulo, logaritmi naturale e decimale, esponenziale, radice quadrata |
| `min`, `max` | Con un argomento, l'estremo su tutto lo sweep; con più argomenti, l'estremo a ogni frequenza |
| `deriv` | Derivata rispetto alla frequenza, per hertz |

Esempi: `abs(S11 - T1)` (distanza da una traccia di confronto), `im(Z)/(2*pi*f)*1e9` (induttanza serie
equivalente in nH), `db(S11) - min(db(S11))`. Se il risultato è complesso, ne è disegnata la parte reale e una
nota lo segnala. Le espressioni sono salvate nel progetto.

## Marcatori di frequenza

I marcatori M1 … M8 fissano frequenze scelte, per esempio dove una banda deve essere adattata. Fai clic su un
grafico in frequenza, o Maiusc+clic sulla curva dello sweep o di una banda sulla carta, per posarne uno; il
pannello «Marcatori» (scheda Design) permette anche di aggiungerli e di inserire una frequenza esatta. Mostra
Z, return loss e VSWR all'ingresso per ogni marcatore.

- Trascina un marcatore su un grafico per cambiarne la frequenza; con Maiusc si aggancia a un minimo di
  |S11|. Il pulsante **Minimo** fa lo stesso.
- Trascina un marcatore sulla carta per regolare l'elemento selezionato (altrimenti l'ultimo regolabile) alla
  sua frequenza. La curva tratteggiata mostra dove può andare il punto; gli altri marcatori seguono.

Un clic su un marcatore (carta, grafico o riga del pannello) lo seleziona: f0 prende la sua frequenza, punti e
adattamento lavorano lì, e f0 lo segue quando si sposta. Annulla ripristina il vecchio f0. Portare un marcatore al centro adatta quella frequenza, ma il fondo del minimo può trovarsi
leggermente a lato. I marcatori sono salvati nel progetto.

## Cerchi

Il pannello «Cerchi» traccia i cerchi a VSWR costante, a |Γ| costante e a Q costante, con pulsanti
preimpostati (VSWR 1.2 … 10, |Γ| −20 … −3 dB, inserito in dB, Q 0.2 … 10) e interruttori per le etichette della carta.

## Modalità corso

La modalità corso mostra, per ogni elemento, il cerchio a r costante o a g costante che segue, con
un'etichetta Δx / Δb come nelle slide del corso, e la simmetria z ↔ y rispetto al centro.
