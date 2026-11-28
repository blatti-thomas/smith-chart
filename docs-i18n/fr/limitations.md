# Limites

## Calcul

- L'impédance caractéristique d'une ligne à pertes reste réelle (approximation des faibles pertes).
- La résistance série d'un composant à Q fini ne varie pas avec la fréquence.
- La synthèse d'adaptation suppose des éléments sans pertes et des lignes à air (εr = 1), et n'adapte qu'à
  f0. Double stub : les deux stubs sont du même type. π et T : deux solutions.
- Optimiseur multi-bandes : recherche numérique (Nelder-Mead à partir des valeurs actuelles et de 12 points
  de départ aléatoires, graine fixe), sans garantie d'optimum global.
    - Il règle les valeurs de R, L et C, les rapports des transformateurs, ainsi que la longueur (0 à 360°)
      et l'impédance (Z0/5 à 5·Z0) des lignes et des stubs ; pas les circuits R-L-C.
    - Il utilise 15 points par bande pendant la recherche et 41 pour le tableau ; l'adaptation vise Z0.
    - À partir de 4 éléments, la recherche bloque l'interface pendant quelques secondes.
    - Une valeur de départ hors de ces plages (par exemple une ligne de plus de 360°) y est ramenée, si bien
      que l'élément peut changer légèrement.
- L'arrondi aux séries E prend la valeur la plus proche ; les lignes ne sont pas arrondies.
- Amplificateur : cercles pour une seule fréquence à la fois ; pas de facteur de mérite unilatéral.

## Fichiers

- Touchstone 1.x à 1 ou 2 ports seulement : pas de version 2.0, pas de paramètres H ou G, pas de Z ou Y pour
  2 ports.
- Les tableaux CSV n'acceptent pas la virgule décimale.
- La netlist LTspice est vérifiée par un solveur indépendant, pas par LTspice lui-même. Une charge fixe ou
  tabulée est remplacée par son équivalent série à f0 ; les pertes des lignes sont constantes.
- Netlist au format Smith : le sens du transformateur n'est pas documenté par Dellsperger, et les
  résistances série des composants ne sont pas écrites.
- Les projets Smith `.xmlsc` ne sont pas lus. Seul le premier bloc de données d'un fichier CITI est lu, et
  le fichier n'est pas converti en Touchstone.
- Un lien est limité à environ 6000 caractères.
- Le mode d'affichage (Z / Y, graduations, thème) et l'historique d'annulation ne sont pas enregistrés.

## Interface

- Pas de grille hors du disque (|Γ| > 1), sauf dans l'abaque étendu : les points actifs y sont placés et
  signalés.
- Une étiquette de la grille peut être masquée par une trajectoire.
- Le sweep ne trace que l'entrée du réseau ; l'axe du VSWR est plafonné à 10.
- En mode cours, une résistance n'affiche pas de cercle (elle suit un arc de x ou de b).
- Seule l'image de l'abaque peut être copiée dans le presse-papiers ; le schéma s'exporte en SVG.
- Glisser un point demande une souris ou un écran tactile ; au clavier, modifiez la valeur dans son champ.
- Non vérifié : Firefox et Safari, écrans tactiles, impression papier, ouverture directe d'`index.html`
  depuis `file://`.
- Les traductions allemande, italienne et espagnole n'ont pas été relues par des locuteurs natifs.

## Non inclus

Ces fonctions de Smith sont exclues volontairement :

- conversion S → H / Z / Y / A et réexport, tracé polaire de S12 / S21 ;
- conversion CITI → Touchstone ;
- Touchstone 2.0 et fichiers de plus de 2 ports ;
- analyse de tolérance (Monte Carlo) et modèles microruban.
