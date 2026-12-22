# Carta y puntos

## Planos y cuadrícula

La carta muestra el plano Z, el plano Y o ambos superpuestos (ambos por defecto; la elección está en Opciones → Ajustes, Planos mostrados). La densidad de la cuadrícula se
adapta al nivel de zoom. Las etiquetas están normalizadas o en Ω / mS.

Los botones Smith / Z (R, X) / Y (G, B) / Polar (Γ) sobre la carta cambian el propio plano. Las trayectorias, el
barrido, los círculos y los puntos se proyectan todos en él, y los puntos se arrastran como en la carta de
Smith. Un marcador muestra primero las coordenadas del plano.

- Z e Y son planos cartesianos: R y X, G y B. Cada eje llena la ventana, así que los círculos pueden parecer
  elipses. El botón 1:1 da la misma escala a los dos ejes.
- Polar muestra Γ como el formato Polar de un analizador de redes: círculos de |Γ|
  constante y rayos de fase constante. La carta de Smith es el mismo plano bajo otra cuadrícula, así que una
  curva tiene la misma forma en ambos. Los ejes están graduados en Re Γ e Im Γ, el borde en grados, y un marcador
  da la parte real, la parte imaginaria y el ángulo.

La opción «Carta extendida» muestra la carta hasta |Γ| = 2, con la cuadrícula de la región r < 0. Los
puntos con |Γ| > 1 se señalan como «Activo / inestable».

Por defecto, la carta usa tres tonos: Z en rojo, Y en azul y el barrido en frecuencia en verde. Las
trayectorias, los círculos y la selección se dibujan en tinta y se distinguen por el tipo de trazo y una
etiqueta. Esta paleta se ha validado para personas con daltonismo. Puede cambiarla en los [ajustes](settings.md).

## Navegar

| Gesto | Efecto |
|---|---|
| Rueda del ratón | Zoom, centrado en el puntero |
| Arrastrar el fondo | Desplazar |
| `0` o el botón «Ajustar» | Ajustar la vista |
| Doble clic en la carta | Añadir un punto de datos; sobre la curva de una carga medida o R-L-C, fijar f0 |
| `+` `−` y flechas | Zoom y desplazamiento con el teclado |

## Puntos

La herramienta usa los mismos nombres que Smith:

| Punto | Significado |
|---|---|
| **DP** (punto de datos) | Un punto de carga que usted introduce. El DP activo (DP1 por defecto) es la carga del proyecto. |
| **TP** (punto transformado) | La impedancia después de cada elemento: TP2 sigue al primer elemento, TP3 al segundo, y así sucesivamente. |
| **SP** (punto de barrido) | Una muestra del barrido en frecuencia. |

Arrastrar un punto TP ajusta el elemento que termina en ese punto, a lo largo de su lugar geométrico.
Arrastrar el DP activo desplaza una carga fija.

Haga clic en la carga o en un elemento (punto de la carta, símbolo del esquema o fila de una tabla) para editar sus valores en una ventana al lado; Esc la cierra. El botón **Conjugar** sustituye la carga por su complejo conjugado (una carga R-L-C pasa a ser la impedancia fija conjugada en f0).

Un elemento R-L-C tiene tres valores: elija en su ventana, en la línea **Arrastre**, cuál cambia (R, L o C), o pulse esa tecla mientras arrastra su punto TP. La curva discontinua muestra adónde puede ir el punto.

### Varios puntos de datos

Un doble clic dentro de la carta añade un punto de datos en esa posición (su impedancia se lee a partir de
Γ, con el zoom actual) y lo convierte en la carga. No se añade nada fuera del disco |Γ| ≤ 1, y un proyecto
contiene como máximo 100 puntos de datos. El nuevo punto se llama DPn, siendo n su posición en la lista:
tras una eliminación, un número puede volver a usarse.

Con una carga medida (Z(f)) o R-L-C, un doble clic nunca sustituye la carga. Sobre la curva, fija f0
(mostrado como «f0 / fmatch» en la barra superior) en la frecuencia de ese punto, que pasa a ser el punto
de partida de la adaptación. En otro lugar no hace nada.

Los demás puntos de datos permanecen en la carta, en tinta y con su etiqueta; un clic convierte uno de ellos en la carga y abre sus valores. La tabla «Puntos» los enumera: haga clic en una fila para convertir ese punto en la carga, o
quítelo con su botón × (el último se conserva). Activar o añadir un punto sustituye una carga R-L-C o Z(f)
por una impedancia fija; un mensaje lo indica, y deshacer recupera la carga. La lista se guarda en el
archivo del proyecto y en el enlace; un proyecto más antiguo se abre con un solo punto de datos, su carga.

## Lectura

El panel de lectura da Z, Y, Γ (módulo en dB y fase), VSWR, pérdida de retorno, pérdida por
desadaptación, Q, los valores normalizados y los componentes equivalentes serie y paralelo. Muestra los
valores del cursor, de un punto sobrevolado, de una muestra del barrido o, por defecto, de la entrada de
la red.

## Barrido en frecuencia y gráficos

El panel «Barrido en frecuencia» fija el inicio, el final y el número de puntos, en escala lineal o
logarítmica. El barrido se dibuja en verde en la carta, con una flecha en el sentido de la frecuencia
creciente, y se recalcula en directo mientras usted ajusta.

Cada uno de los tres gráficos en frecuencia tiene un menú de formato, como en un analizador de redes:

- Log Mag (|S11| en dB) y Lin Mag (|Γ|)
- Fase de Γ
- VSWR, pérdida de retorno, pérdida por desadaptación
- Parte real, parte imaginaria y módulo de Zin
- Retardo de grupo de Γ (−dφ/dω, en ns)
- Matemáticas: las [curvas calculadas](#curvas-calculadas)

Los formatos elegidos son un ajuste del usuario, conservado de una sesión a otra; no forman parte del
proyecto. Pasar el ratón sobre un gráfico mueve el cursor en la carta, y viceversa.

## Cursores de medida

El botón **Cursores** sobre la carta muestra dos cursores, A y B, en la carta y en los tres gráficos, como en un
osciloscopio. Arrástrelos en la carta o en un gráfico. El panel «Medidas» elige la curva que siguen (barrido,
carga medida, traza de comparación o curva calculada) y el gráfico medido.

| Modo | Comportamiento |
|---|---|
| **Ajustar a la curva** activado (por defecto) | A y B se deslizan por la curva, a las mismas frecuencias en la carta y en los gráficos |
| **Ajustar a la curva** desactivado | A y B son puntos libres de la carta; los niveles Y1 e Y2 también se arrastran en los gráficos |
| Alt al arrastrar en la carta | Lo contrario de Ajustar a la curva |
| Mayús al arrastrar | Mínimo más cercano de la curva |

La tabla da la frecuencia, R, X y Γ en A y B, sus diferencias y, para el gráfico medido, los valores, la
pendiente, el mínimo, el máximo, la media, el valor pico a pico y la banda. La banda es el intervalo alrededor
del mínimo que se mantiene en el **Umbral** o por debajo (alrededor del máximo, en el umbral o por encima, para
la pérdida de retorno). Solo se busca entre A y B: ≤ o ≥ delante de una frecuencia significa que va más allá.
Entre dos muestras del barrido los valores se interpolan linealmente. Los cursores se guardan en el proyecto.

## Curvas calculadas

El panel «Matemáticas» calcula hasta cuatro curvas a partir del barrido, que debe estar activado. Se dibujan en
los gráficos con formato **Matemáticas**; la primera pone el tercer gráfico en ese formato si ninguno lo tiene.
Los cursores pueden seguirlas.

| Elemento | Significado |
|---|---|
| `S11`, `Z`, `Y` | Coeficiente de reflexión, impedancia (Ω) y admitancia (S) a la entrada de la red, complejos |
| `T1`, `T2`… | S11 de las trazas de comparación, en su orden, a las mismas frecuencias |
| `f`, `Z0`, `pi`, `j` | Frecuencia (Hz), impedancia de referencia, constantes |
| `+ - * / ^` y paréntesis | Cálculo complejo |
| `abs`, `re`, `im`, `phase`, `conj` | Módulo, partes, fase (grados, desenrollada), conjugado |
| `db`, `log`, `log10`, `exp`, `sqrt` | 20·log10 del módulo, logaritmos natural y decimal, exponencial, raíz cuadrada |
| `min`, `max` | Con un argumento, el extremo en todo el barrido; con varios, el extremo en cada frecuencia |
| `deriv` | Derivada respecto a la frecuencia, por hercio |

Ejemplos: `abs(S11 - T1)` (distancia a una traza de comparación), `im(Z)/(2*pi*f)*1e9` (inductancia serie
equivalente en nH), `db(S11) - min(db(S11))`. Si el resultado es complejo, se dibuja su parte real y una nota lo
indica. Las expresiones se guardan en el proyecto.

## Marcadores de frecuencia

Los marcadores M1 … M8 fijan frecuencias elegidas, por ejemplo donde debe adaptarse una banda. Haga clic en un
gráfico de frecuencia, o Mayús+clic en la curva del barrido o de una banda en la carta, para colocar uno; el
panel «Marcadores» (pestaña Design) también permite añadirlos e introducir una frecuencia exacta. Muestra Z,
pérdida de retorno y VSWR en la entrada para cada marcador.

- Arrastre un marcador en un gráfico para cambiar su frecuencia; con Mayús se ajusta a un mínimo de |S11|. El
  botón **Mínimo** hace lo mismo.
- Arrastre un marcador en la carta para ajustar el elemento seleccionado (si no, el último ajustable) a su
  frecuencia. La curva discontinua muestra adónde puede ir el punto; los demás marcadores lo siguen.

Un clic en un marcador (carta, gráfico o fila del panel) lo selecciona: f0 toma su frecuencia, los puntos y la
adaptación trabajan ahí, y f0 lo sigue cuando se mueve. Deshacer restablece el f0 anterior. Llevar un marcador al centro adapta esa frecuencia, pero el fondo del mínimo puede quedar algo
desplazado. Los marcadores se guardan en el proyecto.

## Círculos

El panel «Círculos» dibuja círculos de VSWR constante, de |Γ| constante y de Q constante, con botones
predefinidos (VSWR 1.2 … 10, |Γ| −20 … −3 dB, introducido en dB, Q 0.2 … 10) e interruptores para las etiquetas de la carta.

## Modo curso

El «Modo curso» muestra, para cada elemento, el círculo de r constante o de g constante que sigue, con una
etiqueta Δx / Δb como en las diapositivas del curso, y la simetría z ↔ y respecto al centro.
