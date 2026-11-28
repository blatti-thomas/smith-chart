# Carta di Smith

Carta di Smith è una carta di Smith interattiva e uno strumento di adattamento d'impedenza. È stata
realizzata per il corso SysRF (HEIG-VD, capitolo 8) per sostituire Smith V3.10 di F. Dellsperger. L'intero
strumento è un unico file HTML: non richiede installazione né connessione di rete. L'interfaccia è
disponibile in inglese, francese, tedesco, italiano e spagnolo.

![Rete di adattamento a L, carta di Smith e grafici dello sweep in frequenza](screenshots/main-light.png#only-light)
![Rete di adattamento a L, carta di Smith e grafici dello sweep in frequenza](screenshots/main-dark.png#only-dark)

*Una rete a L (2.055 nH in serie, 4.862 pF in parallelo) adatta un carico di 15 + j10 Ω a 50 Ω a 1 GHz:
schema, traiettorie degli elementi sulla carta, cerchio di VSWR, pannello di lettura e grafici dello sweep
in frequenza.*

## Che cosa fa

- Costruire una rete di adattamento dal carico verso la sorgente, con elementi concentrati, linee, stub e un
  trasformatore ideale, e vedere la traiettoria di ciascun elemento sulla carta.
- Leggere Z, Y, Γ, VSWR, perdita di ritorno, perdita di disadattamento e Q in qualsiasi punto della carta.
- Sintetizzare automaticamente reti di adattamento (L, π, T, stub, trasformatore λ/4) e classificare le
  soluzioni.
- Ottimizzare una rete su più bande di frequenza contemporaneamente.
- Progettare un amplificatore: cerchi di stabilità, di guadagno e di cifra di rumore.
- Importare misure Touchstone, CITI e CSV; esportare la carta, lo schema, i dati CSV e le netlist.

## Download

Le versioni desktop sono allegate a ogni
[release](https://github.com/blatti-thomas/smith-chart/releases/latest). I link seguenti puntano sempre
all'ultima versione.

| Piattaforma | Download |
|---|---|
| Windows (installer) | [Smith-Chart-Windows-Setup-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Setup-x64.exe) |
| Windows (portabile, senza installazione) | [Smith-Chart-Windows-Portable-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Portable-x64.exe) |
| macOS, Apple Silicon (M1 e successivi) | [Smith-Chart-macOS-arm64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-arm64.dmg) |
| macOS, Intel | [Smith-Chart-macOS-x64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-x64.dmg) |
| Linux, x86-64 (AppImage) | [Smith-Chart-Linux-x86_64.AppImage](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x86_64.AppImage) |
| Linux, x86-64 (archivio) | [Smith-Chart-Linux-x64.tar.gz](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x64.tar.gz) |

Si può anche fare a meno dell'installer: scaricare il repository e aprire `index.html` in un browser.
L'apertura diretta da `file://` non è stata verificata; vedere [Limitazioni](limitations.md).

### Primo avvio

Le versioni non hanno una firma del codice. Sono generate dal workflow pubblico GitHub Actions del
repository.

- **Windows:** SmartScreen può mostrare un avviso al primo avvio. Fare clic su «Ulteriori informazioni»,
  poi su «Esegui comunque».
- **macOS:** la prima volta aprire l'applicazione con clic destro → Apri, oppure eseguire
  `xattr -dr com.apple.quarantine "/Applications/Smith Chart.app"`.
- **Linux:** rendere eseguibile l'AppImage (`chmod +x Smith-Chart-Linux-x86_64.AppImage`) ed eseguirla.
  Sulle versioni recenti di Ubuntu richiede FUSE 2 (`libfuse2`); altrimenti usare l'archivio.

## Sorgenti e licenza

Il codice sorgente è su [GitHub](https://github.com/blatti-thomas/smith-chart), con licenza MIT.
