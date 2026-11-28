# Abaque de Smith

Smith Chart est un outil interactif d'abaque de Smith et d'adaptation d'impédance. Il a été conçu pour le
cours SysRF (HEIG-VD, chapitre 8) afin de remplacer Smith V3.10 de F. Dellsperger. L'outil tient entier dans
un seul fichier HTML : il ne demande ni installation ni connexion réseau. L'interface est disponible en
anglais, français, allemand, italien et espagnol.

![Réseau d'adaptation en L, abaque de Smith et graphes du sweep en fréquence](screenshots/main-light.png#only-light)
![Réseau d'adaptation en L, abaque de Smith et graphes du sweep en fréquence](screenshots/main-dark.png#only-dark)

*Un réseau en L (série 2.055 nH, parallèle 4.862 pF) adapte une charge de 15 + j10 Ω à 50 Ω à 1 GHz :
schéma, trajectoires des éléments sur l'abaque, cercle de VSWR, panneau de lecture et graphes du sweep en
fréquence.*

## Ce qu'il fait

- Construire un réseau d'adaptation de la charge vers la source, avec des éléments localisés, des lignes,
  des stubs et un transformateur idéal, et voir la trajectoire de chaque élément sur l'abaque.
- Lire Z, Y, Γ, le VSWR, la perte de retour, la perte de désadaptation et Q en tout point de l'abaque.
- Synthétiser automatiquement des réseaux d'adaptation (L, π, T, stubs, transformateur λ/4) et classer les
  solutions.
- Optimiser un réseau sur plusieurs bandes de fréquence à la fois.
- Concevoir un amplificateur : cercles de stabilité, de gain et de facteur de bruit.
- Importer des mesures Touchstone, CITI et CSV ; exporter l'abaque, le schéma, des données CSV et des
  netlists.

## Téléchargement

Des versions de bureau sont jointes à chaque
[release](https://github.com/blatti-thomas/smith-chart/releases/latest). Les liens ci-dessous pointent
toujours vers la dernière version.

| Plateforme | Téléchargement |
|---|---|
| Windows (installateur) | [Smith-Chart-Windows-Setup-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Setup-x64.exe) |
| Windows (portable, sans installation) | [Smith-Chart-Windows-Portable-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Portable-x64.exe) |
| macOS, Apple Silicon (M1 et suivants) | [Smith-Chart-macOS-arm64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-arm64.dmg) |
| macOS, Intel | [Smith-Chart-macOS-x64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-x64.dmg) |
| Linux, x86-64 (AppImage) | [Smith-Chart-Linux-x86_64.AppImage](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x86_64.AppImage) |
| Linux, x86-64 (archive) | [Smith-Chart-Linux-x64.tar.gz](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x64.tar.gz) |

Vous pouvez aussi vous passer de l'installateur : téléchargez le dépôt et ouvrez `index.html` dans un
navigateur. L'ouverture directe depuis `file://` n'a pas été vérifiée ; voir [Limites](limitations.md).

### Premier lancement

Les versions ne sont pas signées. Elles sont produites par le workflow GitHub Actions public du dépôt.

- **Windows :** SmartScreen peut afficher un avertissement au premier lancement. Cliquez sur « Informations
  complémentaires », puis sur « Exécuter quand même ».
- **macOS :** la première fois, ouvrez l'application par clic droit → Ouvrir, ou exécutez
  `xattr -dr com.apple.quarantine "/Applications/Smith Chart.app"`.
- **Linux :** rendez l'AppImage exécutable (`chmod +x Smith-Chart-Linux-x86_64.AppImage`) et lancez-la. Sur
  les versions récentes d'Ubuntu, elle demande FUSE 2 (`libfuse2`) ; sinon, utilisez l'archive.

## Code source et licence

Le code source est sur [GitHub](https://github.com/blatti-thomas/smith-chart), sous licence MIT.
