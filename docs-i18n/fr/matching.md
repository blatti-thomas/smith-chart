# Adaptation automatique

## Synthèse

Le panneau « Adaptation automatique » synthétise un réseau qui adapte la charge à Z0, ou à une impédance
quelconque (adaptation conjuguée), à f0. Les familles sont :

| Famille | Détail |
|---|---|
| Réseau en L | Jusqu'à 4 solutions, selon la région de la charge |
| π et T | À Q imposé ; deux solutions chacun |
| Stub simple | Ouvert ou court-circuité, deux positions |
| Double stub | Écartement imposé ; la zone interdite est signalée. Les deux stubs sont du même type. |
| Transformateur λ/4 | Charge réelle, ou ligne d'approche + λ/4 pour une charge complexe |
| Ligne série + réactance | |
| Ligne série seule | Ligne d'impédance calculée |

Pour π et T, Q est le Q de nœud le plus élevé à l'intérieur du réseau.

## Classement des solutions

Les solutions sont classées par Q de nœud maximal et par bande passante réelle. La bande passante est la
plage autour de f0 où la perte de retour reste au-dessus d'un seuil. Elle est mesurée en faisant un sweep du
réseau synthétisé avec le modèle de charge du projet. Chaque solution indique aussi si elle est passe-bas
ou passe-haut et si elle laisse passer ou bloque le continu.

## Valeurs normalisées

Le panneau « Valeurs normalisées » arrondit les valeurs des éléments aux séries E12, E24 ou E96, élément
par élément ou pour tout le réseau. Γ, la perte de retour et le VSWR sont affichés avant et après l'arrondi.
L'arrondi prend la valeur la plus proche sur une échelle logarithmique ; les lignes ne sont pas arrondies.

## Adaptation multi-bandes

Le panneau « Multi-bandes » accepte jusqu'à 8 bandes (par exemple 863 … 870 MHz et 2.4 … 2.4835 GHz) et
un objectif de perte de retour. Chaque bande est tracée sur l'abaque (trait vert épais, étiquettes B1,
B2…) et ombrée sur les graphes. Un tableau donne la pire perte de retour et le pire VSWR de chaque bande.
Dès qu'une bande est définie, la courbe du sweep hors des bandes est tracée en épaisseur minimale.

Pour optimiser :

1. Construisez une topologie, par exemple deux cellules L-C ou deux tronçons de ligne.
2. Cochez « Optimiser » dans l'éditeur de chaque élément à régler.
3. Cliquez sur « Optimiser ». L'outil cherche les valeurs qui maximisent la pire perte de retour sur toutes
   les bandes à la fois.
4. Annulez le résultat avec `Ctrl+Z` si nécessaire.

L'optimiseur règle les valeurs de R, L et C, les rapports des transformateurs, ainsi que la longueur (0 à
360°) et l'impédance (Z0/5 à 5·Z0) des lignes et des stubs. Il ne règle pas les circuits R-L-C. C'est une
recherche numérique, sans garantie d'optimum global. Voir les [limites](limitations.md).

Limites et valeurs normalisées : dans les réglages, « Limites de l'optimiseur » donne un minimum et un maximum
pour R, L, C, l'impédance de ligne et le rapport de transformation (vide : pas de limite), et la série E12, E24
ou E96 pour R, L et C. Un élément coché « Optimiser » peut avoir ses propres limites dans son éditeur ; elles
sont prioritaires. Avec une série, le résultat indique aussi le pire RL avant arrondi.

Chaque bande a sa couleur, son épaisseur et son style de trait sur l'abaque (la couleur ombre aussi les graphes) ;
ils sont enregistrés avec le projet.
