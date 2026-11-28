# Amplificatore

![Pannello dell'amplificatore con i cerchi di stabilità sulla carta](screenshots/amplifier-light.png#only-light)
![Pannello dell'amplificatore con i cerchi di stabilità sulla carta](screenshots/amplifier-dark.png#only-dark)

*Il pannello dell'amplificatore con l'esempio BFG33G: parametri S, cerchi di stabilità, guadagno e cifra di rumore.*

Il pannello «Amplificatore (parametri S)» riceve i parametri S di un transistor, inseriti a mano o letti da
un file `.s2p` o CITI importato. Traccia sulla carta:

- i cerchi di stabilità d'ingresso e d'uscita;
- i cerchi a guadagno costante;
- i cerchi a cifra di rumore costante (quando i parametri di rumore sono disponibili).

Fornisce i fattori di stabilità K e μ e i guadagni massimi MAG e MSG.

Per un file `.s2p` o CITI importato, il pannello mostra anche una tabella dei guadagni per frequenza (K, μ,
MAG, MSG) e i grafici del guadagno, della stabilità e della perdita di ritorno in funzione della frequenza.

## Come si collega la rete

La sorgente vista dal transistor è l'ingresso della rete. Si parte da 50 Ω come «carico» e si costruisce la
rete verso il transistor (metodo 2 dell'esempio 14 di Dellsperger).

## Limiti

I cerchi sono tracciati per una sola frequenza alla volta; la tabella dei guadagni e i grafici coprono tutte
le frequenze di un file importato. Non è presente la figura di merito unilaterale.
