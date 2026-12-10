# Éléments du réseau

Le réseau se construit de la charge vers la source. Un élément série déplace l'impédance le long d'un
cercle à r constant ; un élément parallèle la déplace le long d'un cercle à g constant. Chaque élément
trace sa trajectoire sur l'abaque, échantillonnée de zéro à sa valeur.

## Modifier le schéma

Glissez un élément de la palette sur le schéma : une barre montre où il sera inséré. Déposé au milieu d'un
élément, il le remplace (le même type garde ses valeurs et change seulement de montage). Glissez un élément
du schéma pour le déplacer, ou hors du schéma pour le supprimer. L'élément sélectionné a aussi un bouton ×.
Échap annule un glisser ; Annuler (Ctrl+Z) revient sur chacune de ces actions. Un clic sur la palette insère
toujours après l'élément sélectionné.

## Crans magnétiques

Avec **Magnétisme** activé (bouton à côté de la palette, actif par défaut), glisser un point ou un marqueur sur
l'abaque, ou utiliser le slider d'un élément, avance par crans : valeurs de la série E choisie pour R, L et C,
5° pour les lignes et stubs, 0,1 pour le rapport d'un transformateur. Sur un graphe, un marqueur est attiré par
un creux, un bord de bande ou f0, sinon par des fréquences rondes. Maintenez Alt pour glisser librement. Les
valeurs saisies ne sont jamais arrondies.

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
une longueur donnée comme rotation de arg Γ en degrés (un tour vaut λ/2, donc 180° valent λ/4 et la longueur
en λ/4 est arg Γ / 180), en λ/4, en λ ou en mm (électrique ou physique).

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

Deux macrocomposants R-L-C peuvent être insérés, comme dans Smith : un R-L-C parallèle en série et un R-L-C
série en parallèle. Le circuit suit la connexion : passer un R-L-C de série à parallèle en fait un R-L-C
série, et inversement. Les deux autres combinaisons n'ont pas besoin de macrocomposant : un R-L-C série en
série, c'est R, L et C en série à la suite, et un R-L-C parallèle en parallèle, c'est R, L et C en parallèle
à la suite. Un projet enregistré par une version antérieure avec l'une d'elles s'ouvre avec ces éléments R,
L et C équivalents.

La position du point après un R-L-C dépend de la fréquence, comme pour L et C : d'un côté de la résonance L
domine, de l'autre C. À la résonance, L et C s'annulent et le point est sur l'axe réel, défini par R.

## Valeurs nulles et infinies

Une valeur d'élément nulle ou infinie est acceptée : l'élément devient transparent ou bloquant. Le moteur
traite exactement les courts-circuits et les circuits ouverts, sans division avant l'affichage.
