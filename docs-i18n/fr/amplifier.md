# Amplificateur

![Panneau de l'amplificateur avec les cercles de stabilité sur l'abaque](screenshots/amplifier-light.png#only-light)
![Panneau de l'amplificateur avec les cercles de stabilité sur l'abaque](screenshots/amplifier-dark.png#only-dark)

*Le panneau de l'amplificateur avec l'exemple BFG33G : paramètres S, cercles de stabilité, gain et facteur de bruit.*

Le panneau « Amplificateur (paramètres S) » reçoit les paramètres S d'un transistor, saisis à la main ou lus
dans un fichier `.s2p` ou CITI importé. Il trace sur l'abaque :

- les cercles de stabilité d'entrée et de sortie ;
- les cercles de gain constant ;
- les cercles de facteur de bruit constant (lorsque les paramètres de bruit sont disponibles).

Il donne les facteurs de stabilité K et μ, ainsi que les gains maximaux MAG et MSG.

Pour un fichier `.s2p` ou CITI importé, le panneau affiche aussi un tableau des gains par fréquence (K, μ,
MAG, MSG) et des graphes du gain, de la stabilité et de la perte de retour en fonction de la fréquence.

## Raccordement du réseau

La source vue par le transistor est l'entrée du réseau. Partez de 50 Ω comme « charge » et construisez le
réseau vers le transistor (méthode 2 de l'exemple 14 de Dellsperger).

## Limites

Les cercles sont tracés pour une seule fréquence à la fois ; le tableau des gains et les graphes couvrent
toutes les fréquences d'un fichier importé. Il n'y a pas de facteur de mérite unilatéral.
