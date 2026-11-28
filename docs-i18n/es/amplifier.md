# Amplificador

![Panel del amplificador con los círculos de estabilidad en la carta](screenshots/amplifier-light.png#only-light)
![Panel del amplificador con los círculos de estabilidad en la carta](screenshots/amplifier-dark.png#only-dark)

*El panel del amplificador con el ejemplo BFG33G: parámetros S, círculos de estabilidad, ganancia y factor de ruido.*

El panel «Amplificador (parámetros S)» toma los parámetros S de un transistor, introducidos a mano o leídos
de un archivo `.s2p` o CITI importado. Dibuja en la carta:

- los círculos de estabilidad de entrada y de salida;
- los círculos de ganancia constante;
- los círculos de factor de ruido constante (cuando se dispone de los parámetros de ruido).

Da los factores de estabilidad K y μ, y las ganancias máximas MAG y MSG.

Para un archivo `.s2p` o CITI importado, el panel muestra además una tabla de ganancias por frecuencia
(K, μ, MAG, MSG) y gráficos de ganancia, estabilidad y pérdida de retorno en función de la frecuencia.

## Cómo se conecta la red

La fuente vista por el transistor es la entrada de la red. Parta de 50 Ω como «carga» y construya la red
hacia el transistor (método 2 del ejemplo 14 de Dellsperger).

## Límites

Los círculos se dibujan para una sola frecuencia a la vez; la tabla de ganancias y los gráficos cubren
todas las frecuencias de un archivo importado. No hay figura de mérito unilateral.
