# Fichiers et exports

## Projets

| Action | Résultat |
|---|---|
| Enregistrer (`Ctrl+S`) | Écrit le dossier du projet (application de bureau) ou le télécharge sous `Name.zip` (navigateur) |
| Ouvrir (`Ctrl+O`) | Lit `Name.json` ; l'application de bureau ouvre aussi un dossier de projet |
| Renommer (Fichier → Propriétés du projet) | Change le nom du projet : le dossier, `Name.json` et les netlists sont renommés. Refusé si un projet de ce nom existe déjà au même endroit |
| Nouvelle fenêtre (`Ctrl+Maj+N`) | Application de bureau : ouvre une autre fenêtre, un projet par fenêtre. Un projet déjà ouvert dans une fenêtre n'est pas ouvert deux fois : cette fenêtre passe au premier plan |
| Copier le lien | Encode le projet dans l'adresse de la page |

La sauvegarde est automatique dans l'application de bureau : trois secondes après la dernière modification,
`Name.json` est réécrit (le délai repart à chaque modification), puis une dernière fois à la fermeture de la
fenêtre. `Ctrl+S` écrit tout : le JSON, `images/`, `data/` et `netlists/`. La barre du haut indique le nom du
projet et son état : Enregistré, Enregistrement…, Modifications non enregistrées ou Échec de l'enregistrement ;
le titre de la fenêtre porte le nom, avec un point tant que les modifications ne sont pas enregistrées.
Le navigateur n'a pas de sauvegarde automatique : `Ctrl+S` télécharge `Name.zip`.

Le dossier du projet contient :

```
Name/
  Name.json
  images/    abaque, schéma et graphes, en SVG et PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Name.cir (LTspice), Name.ckt (format Smith)
```

Une sortie qui ne peut pas être produite est sautée, et le message d'état indique laquelle. Dans
l'application de bureau, `Name.json` est réenregistré environ 3 s après chaque modification, le titre de la
fenêtre affiche `Name •` tant que le projet n'est pas enregistré, et le menu Fichier liste les projets
récents. L'application n'écrit que dans le dossier du projet ouvert.

Un lien est limité à environ 6000 caractères : pour partager une grande charge tabulée, passez plutôt par le
fichier JSON. Le mode d'affichage (Z / Y, graduations, thème) et l'historique d'annulation ne sont pas
enregistrés dans le projet.

## Imports

Les fichiers suivants sont importés comme charge :

- Touchstone `.s1p` et `.s2p` (version 1.x, formats MA / DB / RI, unités de Hz à GHz). Pour un `.s2p`, le
  port 2 est fermé sur une charge de votre choix.
- Fichiers CITI, paramètres de bruit compris. Seul le premier bloc de données est lu.
- Tableaux CSV « fréquence, R, X ». Cela couvre les fichiers `LastZ.txt` d'EZNEC.

Le sweep prend la plage de fréquences du fichier, avec un point par point mesuré (2001 au plus) : la courbe
passe par chaque point mesuré. f0 choisit le point de la mesure d'où part l'adaptation : saisissez-le dans
la barre du haut, ou double-cliquez sur la courbe.

Un fichier déposé sur la fenêtre s'ouvre directement : un fichier `.json` comme projet, tout autre fichier
comme mesure.

## Traces de comparaison

Le panneau **Comparaison** (onglet Fichier) trace jusqu'à 4 fichiers sur l'abaque et les graphes sans
changer la charge, par exemple une mesure face au réseau simulé, ou un fichier mesuré face à un fichier
théorique. **Ajouter une trace de comparaison…** (aussi dans le menu Fichier) lit les mêmes formats que les
imports ci-dessus ; pour un `.s2p`, le choix S11 / S22 de « Charge depuis un fichier » s'applique. Un fichier déposé
sur le panneau Comparaison est ajouté comme trace au lieu de devenir la charge. Si le balayage est arrêté,
il est activé sur la plage du fichier.

Chaque trace est nommée T1, T2… sur l'abaque, avec un rond à f0, et tracée dans sa couleur sur les trois
graphes. Le panneau règle son nom et sa couleur, la masque (bouton œil) ou la supprime (×).

Le tableau donne l'écart de chaque trace à la référence : l'entrée du réseau, ou la trace marquée
avec le bouton cible, **Référence** (pour comparer deux fichiers entre eux). Entre les points d'un fichier, les valeurs sont
interpolées sur Γ, comme pour une charge mesurée.

| Écart | Signification |
|---|---|
| \|ΔΓ\| | Distance entre les deux points sur l'abaque, \|Γ_trace − Γ_réf\| |
| Δ\|Γ\| | 20·log10(\|Γ_trace\| / \|Γ_réf\|), en dB (positif : la trace réfléchit plus) |
| Δφ | arg Γ_trace − arg Γ_réf, en degrés, entre −180° et 180° |

Il est donné à f0, à chaque marqueur et sur toute la trace : plus grands écarts (avec la fréquence du plus
grand \|ΔΓ\|) et \|ΔΓ\| RMS, sur les fréquences de la trace que la référence couvre. Δ\|Γ\| et Δφ ne sont
pas définis là où l'un des deux Γ est nul.

Les traces sont enregistrées dans le projet : elles allongent le lien, enregistrez le fichier JSON quand il
ne tient plus.

## Exports

Tous les exports sont réunis dans un seul bouton **Exporter** du panneau « Fichiers et exports » et dans **Fichier, Exporter**.

| Export | Format |
|---|---|
| Abaque | SVG, PNG, presse-papiers |
| Schéma | SVG |
| Points, sweep et cercles | CSV (séparateur `;` ou `,`) |
| Netlist LTspice | `.cir` |
| Netlist au format Smith | `.ckt` (format de Dellsperger) |

Le CSV des cercles donne le centre et le rayon de chaque cercle dans le plan Γ ; pour un cercle de |Γ|, la colonne note donne sa valeur en dB.

!!! warning "Netlist LTspice"
    La netlist LTspice est vérifiée par un solveur indépendant, pas par LTspice lui-même. Une charge fixe
    ou tabulée est remplacée par son équivalent série à f0, et les pertes des lignes sont constantes.
