# Abaque et points

## Plans et grille

L'abaque montre le plan Z, le plan Y ou les deux superposés (les deux par défaut ; le choix est dans Options → Réglages, Plans affichés). La densité de la grille
s'adapte au niveau de zoom. Les graduations sont normalisées ou en Ω / mS.

L'option « Abaque étendu » montre l'abaque jusqu'à |Γ| = 2, avec la grille de la région r < 0. Les points
où |Γ| > 1 sont signalés « Actif / instable ».

Par défaut, l'abaque utilise trois teintes : Z en rouge, Y en bleu, le sweep en fréquence en vert. Les
trajectoires, les cercles et la sélection sont tracés à l'encre et se distinguent par le style du trait et
par une étiquette. Cette palette a été vérifiée pour le daltonisme. Vous pouvez la modifier dans les
[réglages](settings.md).

## Naviguer

| Geste | Effet |
|---|---|
| Molette de la souris | Zoom, centré sur le pointeur |
| Glisser le fond | Déplacement |
| `0` ou le bouton Ajuster | Ajustement à la fenêtre |
| Double-clic sur l'abaque | Ajoute un point de données ; sur la courbe d'une charge mesurée ou R-L-C, règle f0 |
| `+` `−` et flèches | Zoom et déplacement au clavier |

## Points

L'outil reprend les noms de Smith :

| Point | Signification |
|---|---|
| **DP** (data point, point de données) | Un point de charge que vous saisissez. Le DP actif (DP1 par défaut) est la charge du projet. |
| **TP** (transformed point, point transformé) | L'impédance après chaque élément : TP2 suit le premier élément, TP3 le deuxième, et ainsi de suite. |
| **SP** (sweep point) | Un échantillon du sweep en fréquence. |

Glisser un point TP règle l'élément qui se termine à ce point, le long de son lieu. Glisser le DP actif
déplace une charge fixe.

Cliquez sur la charge ou un élément (point de l'abaque, symbole du schéma ou ligne d'un tableau) pour modifier ses valeurs dans une fenêtre à côté ; Échap la ferme. Le bouton **Conjugué** de la charge la remplace par son conjugué complexe (une charge R-L-C devient l'impédance fixe conjuguée à f0).

Un élément R-L-C a trois valeurs : choisissez dans sa fenêtre, à la ligne **Glisser**, laquelle change (R, L ou C), ou appuyez sur cette touche pendant que vous glissez son point TP. La courbe en traitillés montre où le point peut aller.

### Plusieurs points de données

Un double-clic dans l'abaque ajoute un point de données à cet endroit (son impédance est lue à partir de Γ,
au zoom courant) et en fait la charge. Rien n'est ajouté hors du disque |Γ| ≤ 1, et un projet contient au
plus 100 points de données. Le nouveau point est nommé DPn, n étant sa place dans la liste : après une
suppression, un numéro peut être réutilisé.

Avec une charge mesurée (Z(f)) ou R-L-C, un double-clic ne remplace jamais la charge. Sur la courbe, il
règle f0 (affiché « f0 / fmatch » dans la barre du haut) sur la fréquence de ce point, qui devient le point
de départ de l'adaptation. Ailleurs, il ne fait rien.

Les autres points de données restent sur l'abaque, à l'encre avec leur étiquette ; un clic sur l'un d'eux en fait la charge et ouvre ses valeurs. Le tableau « Points » les énumère : cliquez sur une ligne pour faire de ce
point la charge, ou retirez-le avec son bouton × (le dernier reste). Activer ou ajouter un point remplace
une charge R-L-C ou Z(f) par une impédance fixe ; un message l'indique, et Annuler rétablit la charge. La
liste est enregistrée dans le fichier de projet et dans le lien ; un projet plus ancien s'ouvre avec un
seul point de données, sa charge.

## Lecture des valeurs

Le panneau de lecture donne Z, Y, Γ (module en dB et phase), le VSWR, la perte de
retour, la perte de désadaptation, Q, les valeurs normalisées et les composants équivalents série et
parallèle. Il affiche les valeurs du curseur, d'un point survolé, d'un échantillon du sweep ou, par défaut,
de l'entrée du réseau.

## Sweep en fréquence et graphes

Le panneau « Sweep en fréquence » fixe le début, la fin et le nombre de points, sur une échelle linéaire ou
logarithmique. Le sweep est tracé en vert sur l'abaque, avec une flèche dans le sens des fréquences
croissantes, et il est recalculé en direct pendant le réglage.

Chacun des trois graphes en fréquence a un menu de format, comme sur un analyseur de réseau :

- Log Mag (|S11| en dB) et Lin Mag (|Γ|)
- Phase de Γ
- VSWR, perte de retour, perte de désadaptation
- Partie réelle, partie imaginaire et module de Zin
- Retard de groupe de Γ (−dφ/dω, en ns)

Les formats choisis sont un réglage de l'utilisateur, conservé d'une session à l'autre ; ils ne font pas
partie du projet. Survoler un graphe déplace le curseur sur l'abaque, et inversement.

## Marqueurs de fréquence

Les marqueurs M1 … M8 repèrent des fréquences choisies, par exemple là où une bande doit être adaptée.
Cliquez sur un graphe en fréquence, ou Maj+clic sur la courbe du sweep ou d'une bande sur l'abaque, pour en
poser un ; le panneau « Marqueurs » (onglet Design) permet aussi d'en ajouter et de saisir une fréquence
exacte. Il donne Z, return loss et VSWR à l'entrée pour chaque marqueur.

- Glissez un marqueur sur un graphe pour changer sa fréquence ; avec Maj, il s'accroche à un creux de |S11|.
  Le bouton **Creux** fait de même depuis le panneau.
- Glissez un marqueur sur l'abaque pour ajuster l'élément sélectionné (par défaut le dernier ajustable) à la
  fréquence du marqueur. La courbe en pointillé montre où le point peut aller, les autres marqueurs suivent.

Un clic sur un marqueur (abaque, graphe ou ligne du panneau) le sélectionne : f0 prend sa fréquence, les points
et l’adaptation y travaillent, et f0 le suit quand il bouge. Annuler rétablit l’ancien f0. Amener un marqueur au centre adapte cette fréquence, mais le fond du creux peut tomber
légèrement à côté. Les marqueurs sont enregistrés dans le projet.

## Cercles

Le panneau « Cercles » trace des cercles de VSWR constant, de |Γ| constant et de Q constant, avec des
boutons de préréglage (VSWR 1.2 … 10, |Γ| −20 … −3 dB, saisi en dB, Q 0.2 … 10) et des cases pour les étiquettes sur l'abaque.

## Mode cours

Le mode cours montre, pour chaque élément, le cercle à r constant ou à g constant qu'il suit, avec une
étiquette Δx / Δb comme sur les transparents du cours, ainsi que la symétrie z ↔ y par rapport au centre.
