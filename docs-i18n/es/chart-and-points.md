# Carta y puntos

## Planos y cuadrícula

La carta muestra el plano Z, el plano Y o ambos superpuestos (ambos por defecto; la elección está en Opciones → Ajustes, Planos mostrados). La densidad de la cuadrícula se
adapta al nivel de zoom. Las etiquetas están normalizadas o en Ω / mS.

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

Los formatos elegidos son un ajuste del usuario, conservado de una sesión a otra; no forman parte del
proyecto. Pasar el ratón sobre un gráfico mueve el cursor en la carta, y viceversa.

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
