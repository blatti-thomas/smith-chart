# Adaptación automática

## Síntesis

El panel «Adaptación automática» sintetiza una red que adapta la carga a Z0, o a cualquier impedancia
(adaptación conjugada), a f0. Las familias son:

| Familia | Detalle |
|---|---|
| Red en L | Hasta 4 soluciones, según la región de la carga |
| π y T | Con un Q impuesto; dos soluciones cada una |
| Stub simple | Abierto o en cortocircuito, dos posiciones |
| Doble stub | Separación impuesta; la zona prohibida se señala. Los dos stubs son del mismo tipo. |
| Transformador λ/4 | Carga real, o línea de aproximación + λ/4 para una carga compleja |
| Línea serie + reactancia | |
| Línea serie simple | Línea de impedancia calculada |

Para π y T, Q es el Q de nodo más alto dentro de la red.

## Clasificación de las soluciones

Las soluciones se clasifican por Q de nodo máximo y por ancho de banda real. El ancho de banda es el
intervalo alrededor de f0 en el que la pérdida de retorno se mantiene por encima de un umbral. Se mide
barriendo la red sintetizada con el modelo de carga del proyecto. Cada solución indica también si es paso
bajo o paso alto y si deja pasar o bloquea la corriente continua.

## Valores normalizados

El panel «Valores normalizados» redondea los valores de los elementos a las series E12, E24 o E96, por
elemento o para toda la red. Γ, la pérdida de retorno y el VSWR se muestran antes y después del redondeo.
El redondeo toma el valor más cercano en escala logarítmica; las líneas no se redondean.

## Adaptación multibanda

El panel «Multibanda» admite hasta 8 bandas (por ejemplo 863 … 870 MHz y 2.4 … 2.4835 GHz) y un objetivo
de pérdida de retorno. Cada banda se traza en la carta (trazo verde grueso, etiquetas B1, B2…) y se sombrea
en los gráficos. Una tabla da la peor pérdida de retorno y el peor VSWR de cada banda.
En cuanto se define una banda, la curva del barrido fuera de las bandas se dibuja con el grosor mínimo.

Para optimizar:

1. Construya una topología, por ejemplo dos celdas L-C o dos tramos de línea.
2. Marque «Optimizar» en el editor de cada elemento que se deba ajustar.
3. Haga clic en «Optimizar». La herramienta busca los valores que maximizan la peor pérdida de retorno en
   todas las bandas a la vez.
4. Deshaga el resultado con `Ctrl+Z` si es necesario.

El optimizador ajusta los valores de R, L y C, las relaciones de los transformadores, y la longitud (0 a
360°) y la impedancia (Z0/5 a 5·Z0) de líneas y stubs. No ajusta los circuitos R-L-C. Es una búsqueda
numérica, sin garantía de óptimo global. Véanse las [limitaciones](limitations.md).

Límites y valores normalizados: en los ajustes, «Límites del optimizador» fija mínimo y máximo para R, L, C,
impedancia de línea y relación de transformación (vacío: sin límite) y la serie E12, E24 o E96 para R, L y C.
Un elemento marcado para optimizar puede tener límites propios en su editor; tienen prioridad. Con una serie, el
resultado indica también el peor RL antes de redondear.

Cada banda tiene su color, grosor y estilo de línea en el diagrama (el color también sombrea las gráficas);
se guardan con el proyecto.
