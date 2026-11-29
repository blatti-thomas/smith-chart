# Prise en main

## La fenêtre

Au premier démarrage, la boîte de dialogue « Nouveau projet » s'ouvre. Donnez au projet un nom, un
emplacement (application de bureau), Z0, f0, la charge de départ R + jX et, si vous le souhaitez, un auteur
et une description. Le modèle « Exemple : BFG33G à 2 GHz » charge l'exemple d'amplificateur. La même boîte
de dialogue s'ouvre depuis le bouton « Nouveau projet » et depuis le menu Fichier.

La barre de menus contient :

| Menu | Contenu |
|---|---|
| Fichier | Ouvrir, enregistrer, lien, importer, exports |
| Édition | Annuler, rétablir, supprimer |
| Affichage | Plans (Z, Y, Z+Y), graduations, abaque étendu, schéma vertical, mode cours, graphes, thème |
| Panneaux | Afficher ou masquer le schéma, la palette, les graphes, la colonne de droite et chaque panneau |
| Options | Réglages |
| Aide | Documentation, raccourcis clavier, conventions RF, À propos |

`F1` ouvre la documentation intégrée, dans la langue de l'interface. Le menu « Langue » change la langue de
l'interface. La langue du navigateur est utilisée par défaut, et le choix est mémorisé.

## Construire un réseau

Le réseau se construit **de la charge vers la source**. Le premier élément touche la charge ; l'impédance
d'entrée est vue après le dernier élément.

1. Réglez `Z0` et `f0` dans la barre du haut (« f0 / fmatch » : avec une charge mesurée, f0 est aussi
   la fréquence d'où part l'adaptation).
2. Cliquez sur la charge dans le schéma et saisissez-la : Z, Y, valeur normalisée, Γ, S11, circuit R-L-C ou
   table Z(f). Vous pouvez aussi glisser le point de données actif (DP1 par défaut) sur l'abaque.
3. Ajoutez des éléments avec les boutons « Série » et « Parallèle ». Le nouvel élément est inséré après
   l'élément sélectionné, côté source. Son champ de valeur reçoit le focus : tapez la valeur, puis appuyez
   sur Entrée.

## Saisir une valeur

Les valeurs s'écrivent en notation d'ingénieur libre : `6.8p`, `6,8 pF`, `15n`, `869M`, `2k2`, `4R7`,
`1e-9`. Le point et la virgule sont tous deux acceptés comme séparateur décimal.

Les préfixes et les unités sont sensibles à la casse : `m` vaut milli, `M` vaut méga. Une saisie ambiguë
comme `869mhz` est refusée.

## Régler une valeur

| Geste | Effet |
|---|---|
| Molette de la souris ou flèches ↑ ↓ sur un champ | ± 1 % (± 1° pour un angle) ; Maj : × 10 ; Alt : ÷ 10 |
| Curseur « Réglage » | Parcourt la plage choisie à côté (par défaut tout le lieu, de zéro à l'infini) ; revient au centre quand on le relâche |
| Glisser un point TP sur l'abaque | Règle l'élément qui se termine à ce point, le long de son lieu |
| Glisser le DP actif (DP1 par défaut) | Déplace une charge fixe |

## Raccourcis clavier

| Touche | Action |
|---|---|
| `F1` | Documentation |
| `Ctrl+Z` / `Ctrl+Y` | Annuler / rétablir |
| `Ctrl+S` | Enregistrer le dossier du projet (un `.zip` dans un navigateur) |
| `Ctrl+O` | Ouvrir un projet |
| `Suppr` | Supprimer l'élément sélectionné |
| `Échap` | Désélectionner, ou fermer un menu |
| ← → | Se déplacer dans le schéma |
| `+` `−` `0` et flèches | Zoomer, ajuster et déplacer l'abaque |

## Partager un projet

Le projet est encodé dans l'adresse de la page : « Copier le lien » suffit donc pour le partager.
« Enregistrer » écrit tout le dossier du projet ; voir [Fichiers et exports](files-and-exports.md).
