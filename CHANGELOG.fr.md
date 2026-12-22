# Journal des modifications

Changements de chaque version, de la plus récente à la plus ancienne.

## 0.12.0 - 2026-12-22

- Le plan Γ devient Polar, comme sur un analyseur de réseau : cercles de |Γ|, rayons de phase, axes gradués en Re Γ et Im Γ
- Les marqueurs affichent d’abord les valeurs du plan affiché : partie réelle, partie imaginaire et angle en Polar, Z ou Y dans les autres plans
- Plans Z et Y : chaque axe a sa propre échelle, avec un bouton 1:1 pour la même échelle sur les deux

## 0.11.0 - 2026-12-22

- Plans de Smith, Z, Y et Γ qui projettent les trajectoires, le sweep, les cercles et les points, et plus seulement les axes
- Curseurs de mesure A et B sur l’abaque et les graphes, aimantés à une courbe ou libres, avec écarts, pente, extrêmes, moyenne et bande
- Traces calculées à partir de S11, Z, Y et des traces de comparaison, affichées sur les graphes
- MCP : nouvel outil measure, et la première requête envoyée à un onglet de projet reçoit maintenant une réponse

## 0.10.1 - 2026-12-21

- Aperçu animé de l’ancrage, panneaux regroupables en onglets et commandes adaptées au mode compact
- Panneau Schéma redimensionnable avec palette de composants intégrée
- Réglage de la visibilité des charges mesurées importées et icônes de verrouillage plus lisibles
- Onglets de projet harmonisés, panneaux traduits et choix de la langue dans le menu Options

## 0.10.0 - 2026-12-21

- Onglets de projet, panneaux ancrables et redimensionnables et affichage compact automatique
- Zoom et agrandissement des graphes de balayage, plan complexe et mesure des angles
- Marqueurs aimantés aux courbes avec réglage de la fréquence, visibilité et verrouillage des points
- Remplacement des réseaux automatiques en π/T et suppression des composants avec Suppr

## 0.9.0 - 2026-12-20

- Libellés facultatifs sur les points, éléments, marqueurs, cercles, bandes et traces de comparaison, jusqu'à 16 traces
- MCP : édition complète des éléments et des listes, longueur physique des lignes, dossier partagé pour les fichiers, options de vue et d'export d'image (PDF, rognage, couches)
- MCP : analyse des traces, dispersion par tolérances, variables de l'optimiseur, optimisation discrète, outils de fenêtres et batch

## 0.8.1 - 2026-12-15

- Icônes d'œil et de cible pour les boutons de visibilité et de référence des traces de comparaison
- Notes Nouveautés traduites dans les quatre langues de l'interface

## 0.8.0 - 2026-12-15

- Ajout d'une fenêtre Nouveautés (menu Aide) qui liste les changements de chaque version, affichée une fois après une mise à jour

## 0.7.2 - 2026-12-15

- Bouton d'import « Charger un fichier » raccourci, détail déplacé dans une ligne d'aide

## 0.7.1 - 2026-12-15

- Le bouton de comparaison fonctionne et les libellés de « Charger un fichier » sont clarifiés

## 0.7.0 - 2026-12-15

- Superposition de traces pour comparer des données mesurées et simulées

## 0.6.3 - 2026-12-11

- La rotation saisie de arg Γ s'affiche comme angle de la ligne et du stub
- L'échelle verticale des graphes reste stable pendant le glissement d'un point ou du curseur

## 0.6.2 - 2026-12-11

- Symboles RLC série et parallèle redessinés
- Symbole RLC série redressé, icônes de la palette plus grandes avec un trait plus fin

## 0.6.1 - 2026-12-11

- Icône d'engrenage pour les réglages, symboles de la palette plus grands et plus espacés

## 0.6.0 - 2026-12-11

- Symboles des composants dans la palette (lettres dans les réglages), icônes de menu, un seul sous-menu Export, séparateurs de menu plus marqués

## 0.5.3 - 2026-12-11

- Seul le champ de longueur λ/4 est conservé pour les lignes

## 0.5.2 - 2026-12-10

- Renommer le projet (dossier, JSON et netlists) depuis les propriétés du projet

## 0.5.1 - 2026-12-10

- La cause s'affiche quand une sauvegarde complète échoue
- Vider les projets récents, recréer à l'enregistrement un dossier de projet supprimé, les deux plans par défaut

## 0.5.0 - 2026-12-10

- Indicateur d'état d'enregistrement, fenêtre des réglages, longueur de ligne en arg Γ en λ/4

## 0.4.0 - 2026-12-10

- Ouvrir plusieurs projets à la fois, une fenêtre par projet
- Ajout d'un serveur MCP pour les agents IA (Claude Code, Codex, Antigravity)

## 0.3.11 - 2026-12-04

- Ajout de limites pour l'optimiseur, de l'arrondi aux séries E et d'un style de ligne par bande

## 0.3.10 - 2026-12-04

- Glisser-déposer pour insérer, remplacer, déplacer et supprimer des éléments
- Un clic sur un marqueur le choisit comme fréquence d'adaptation, zone de clic plus grande
- Pas magnétiques lors du glissement des valeurs et des marqueurs

## 0.3.9 - 2026-12-04

- Marqueurs de fréquence sur le sweep et les bandes, à glisser pour régler un élément à sa fréquence

## 0.3.8 - 2026-12-03

- Faire glisser le point d'un élément R-L-C le long de son lieu R, L ou C

## 0.3.7 - 2026-12-03

- Modifier les valeurs d'un clic, conjuguer la charge et regrouper les panneaux en onglets

## 0.3.6 - 2026-12-01

- La topologie R-L-C suit sa connexion, |Γ| affiché en dB
- Saisie et affichage des cercles de |Γ| constant en dB

## 0.3.5 - 2026-11-29

- Retours pris en compte : cercles, import de mesures et fréquence d'adaptation

## 0.3.4 - 2026-11-28

- Stub utilisé de façon cohérente dans l'interface allemande

## 0.3.3 - 2026-11-28

- Ajout de points de données par double-clic sur l'abaque
- Ajout d'une fenêtre Nouveau projet qui enregistre dans un dossier de projet

## 0.3.2 - 2026-11-27

- Ajout d'un menu pour afficher ou masquer les panneaux

## 0.3.1 - 2026-11-27

- Ajout de l'option de formulation shunt ou parallèle

## 0.3.0 - 2026-11-27

- Ajout de l'optimiseur d'adaptation multibande et des formats de graphes VNA
- Ajout de la recherche et de l'installation des mises à jour dans l'application

## 0.2.1 - 2026-11-19

- Version de maintenance.

## 0.2.0 - 2026-11-19

- Menu Fichier dans la barre du haut, toast pour les messages d'état
- Barre de menus, documentation, réglages, import CITI et graphes d'amplificateur
- Ajout des versions Linux AppImage et tar.gz
- Préparation de la signature de code Windows via SignPath

## 0.1.0 - 2026-11-17

- Ajout du moteur numérique et de la suite de tests (phase 1)
- Affichage de l'abaque de Smith avec grilles Z/Y adaptatives (phase 2)
- Ajout de l'éditeur de réseau, de l'inspecteur, du sweep, des graphes liés et de l'annulation (phase 3)
- Le moteur ne dépend plus des identifiants de la page
- Ajout de la synthèse d'adaptation, des séries E, de Touchstone, des netlists et des liens
- Ajout du panneau d'adaptation, des valeurs normalisées, des fichiers, du lien et du mode cours (phase 4)
- Ajout des cercles de stabilité, de gain et de bruit (phase 4b)
- Source en anglais et interface multilingue (en, fr, de, it, es)
- Suppression des exemples de diapositives du cours, ajout du bouton Nouveau projet

