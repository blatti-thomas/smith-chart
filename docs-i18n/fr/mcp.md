# Serveur MCP (agents IA)

L'application de bureau peut être pilotée par un agent IA (Claude Code, Codex, Antigravity, tout client du
[Model Context Protocol](https://modelcontextprotocol.io)) : l'agent lit les projets ouverts, modifie le
réseau, lance l'optimiseur et récupère les exports.

## L'activer

1. **Réglages → Serveur MCP** : cocher *Activer le serveur MCP*. Il est désactivé par défaut.
2. Cocher *Autoriser les agents à modifier les projets* si l'agent peut changer un projet. Sans cela, il ne peut que lire : tout outil marqué *oui* ci-dessous est refusé, `batch` compris. Le réglage vaut pour toutes les fenêtres, il est désactivé par défaut et vous pouvez le retirer à tout moment.
3. Copier la configuration de votre agent avec les boutons sous les options, puis la coller dans l'agent :

| Agent | Marche à suivre |
|---|---|
| Claude Code | Lancer la commande copiée `claude mcp add smith-chart -- node …` |
| Codex | Coller le bloc copié dans `~/.codex/config.toml` |
| Antigravity et autres clients | Coller le JSON copié dans les `mcpServers` de la configuration MCP (Antigravity : `~/.gemini/config/mcp_config.json`) |

L'agent a besoin de [Node.js](https://nodejs.org) 18 ou plus pour lancer le pont (`~/.smith-chart/mcp-bridge.js`, copié
par l'application au démarrage).

## Ce que l'agent peut faire

Une fenêtre contient un projet : l'agent liste les fenêtres (`list_windows`) et désigne celle sur laquelle il travaille.

| Outil | Modifie le projet | Rôle |
|---|---|---|
| `list_windows`, `get_schema`, `get_project`, `get_results` | non | Fenêtres et projets ouverts, format d'un projet, valeurs calculées (Z, Γ, VSWR, RL, Q, bandes, balayage) |
| `export_data` | non | Points, balayage et cercles (CSV), netlists LTspice et Smith, graphique, courbes et schéma en SVG, PNG (largeur, hauteur, dpi, fond transparent, recadrage, légende) ou PDF vectoriel, lien ; `path` écrit dans le dossier partagé |
| `set_view` | non | Affichage seulement : ajustement, zoom, centre, plan (Smith, Z, Y, Γ polaire), échelle des axes, grilles Z / Y, unités, étiquettes, abaque étendu, thème, courbes |
| `analyze` | non | S11 et VSWR au meilleur point et au pire, fréquence du minimum, bandes où l'affaiblissement de retour atteint un objectif (fmin, fmax, largeur), pour le réseau ou une trace de comparaison |
| `measure` | non | Valeurs d'une courbe à deux fréquences, différence, pente, minimum, maximum, moyenne, crête à crête et bande à un seuil, pour le réseau, une trace de comparaison ou une expression mathématique |
| `tolerance` | non | Dispersion de la réponse selon les tolérances des composants (coins ou Monte-Carlo à graine, `rel` ou `abs`), tracée sur l'abaque et les courbes |
| `optimize_discrete` | oui | Meilleures valeurs parmi E12 / E24 / E96 ou une liste à vous, pour les éléments choisis |
| `set_project`, `update_project`, `add_element`, `update_element`, `remove_element` | oui | Modifier le projet |
| `optimize`, `import_measurement`, `undo`, `redo`, `save_project` | oui | Optimiseur, charge mesurée, historique, sauvegarde (avec `path` : un nouveau dossier de projet dans le dossier partagé) |
| `new_window`, `close_window`, `open_project` | oui | Ouvrir ou fermer une fenêtre, ouvrir un projet du dossier partagé (un projet déjà ouvert dans une autre fenêtre est refusé) |
| `batch` | oui | Plusieurs appels en une seule étape d'annulation, tout ou rien |
| `add_overlay` | oui | Trace de comparaison sur l'abaque et les graphes ; ses écarts sont dans `get_results` |
| `move_element`, `reorder_elements`, `duplicate_element` | oui | Déplacer, réordonner ou copier des éléments |
| `update_overlay`, `remove_overlay` | oui | Nom, couleur, style (épaisseur, trait, marqueurs), référence, suppression d'une trace de comparaison (jusqu'à 16) |
| `edit_collection` | oui | Ajouter, changer ou supprimer points de données, marqueurs, marqueurs de fréquence, cercles, bandes ; changer le balayage et l'amplificateur ; chaque élément a un `label` |

Les outils qui modifient le projet répondent en quelques lignes ; `verbose: true` ajoute les valeurs calculées. Une ligne ou un stub peut être donné par `length_mm` avec `er` / `eps_eff` et `fref` ; les deux descriptions sont renvoyées.

Chaque modification d'un agent est une seule étape d'annulation (`Ctrl+Z`).

## Sécurité

- Le serveur écoute sur `127.0.0.1` uniquement, avec un port aléatoire et un jeton qui changent à chaque démarrage. Ils sont
  écrits dans `~/.smith-chart/mcp.json`, lisible par votre utilisateur seul.
- Un agent n'accède à aucun fichier par défaut. *Réglages → Serveur MCP → Parcourir…* partage un seul dossier : le `path` de `add_overlay` et `import_measurement` (S1P, S2P, CITI, CSV, avec `max_points` pour alléger les données) et les fichiers écrits par l'agent y sont limités, les liens qui en sortent sont refusés. Tant qu'aucun dossier n'est choisi, aucun fichier n'est lu ni écrit.
- Pour joindre l'application depuis une autre machine ou depuis WSL quand l'application tourne sous Windows, définir
  `SMITH_MCP_HOST`, `SMITH_MCP_PORT` et `SMITH_MCP_TOKEN` dans l'environnement du pont. Le serveur n'écoute toujours que
  sur la machine locale : depuis WSL, cela ne marche qu'avec le réseau en mode miroir.
