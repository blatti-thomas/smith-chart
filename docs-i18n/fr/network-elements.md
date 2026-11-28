# Éléments du réseau

Le réseau se construit de la charge vers la source. Un élément série déplace l'impédance le long d'un
cercle à r constant ; un élément parallèle la déplace le long d'un cercle à g constant. Chaque élément
trace sa trajectoire sur l'abaque, échantillonnée de zéro à sa valeur.

## Charge

La charge (le point de données actif, DP1 par défaut) peut être :

- une impédance fixe, saisie en Z, Y, valeur normalisée, Γ ou S11 (dB et phase) ;
- un circuit R-L-C série ou parallèle ;
- une table Z(f), importée d'un fichier Touchstone, CITI ou CSV.

Pendant un sweep, une impédance fixe reste fixe (comme dans Smith), un circuit R-L-C varie avec la
fréquence, et une table est interpolée linéairement sur Γ, sans extrapolation.

## Éléments localisés

R, L et C, en série ou en parallèle. L et C acceptent un Q fini : la résistance série est donnée
directement, ou déduite d'un Q à une fréquence. Cette résistance est constante en fréquence.

Z_L = jωL, Z_C = 1/(jωC), ω = 2πf.

## Lignes

Une ligne de transmission série a une impédance caractéristique Zc, une permittivité effective εr_eff et
une longueur en degrés, en λ ou en mm (électrique ou physique).

- La longueur électrique est définie à une fréquence de référence. La ligne garde sa longueur physique
  quand la fréquence varie.
- Longueur physique = longueur électrique / √εr_eff.
- Les pertes α sont en dB par mètre de longueur physique. Par défaut, elles suivent α·√(f/f_ref) (pertes
  dans le conducteur) ; elles peuvent aussi être constantes.
- La trajectoire est tracée même avec des pertes.

## Stubs

Stubs parallèles ouverts ou court-circuités, avec pertes en option :

- stub ouvert : Y = tanh(γl)/Zc ;
- stub court-circuité : Y = coth(γl)/Zc.

## Transformateur idéal

Un transformateur idéal de rapport n donne Zin = n²·Z, avec n = spires côté source / spires côté charge.
Le sens du rapport est indiqué dans l'interface.

## Combinaisons R-L-C

Un circuit R-L-C parallèle inséré en série, un circuit R-L-C série inséré en parallèle, et les deux autres
combinaisons.

## Valeurs nulles et infinies

Une valeur d'élément nulle ou infinie est acceptée : l'élément devient transparent ou bloquant. Le moteur
traite exactement les courts-circuits et les circuits ouverts, sans division avant l'affichage.
