# Primeros pasos

## La ventana

En el primer arranque se abre el diálogo «Nuevo proyecto». Indique un nombre para el proyecto, una
ubicación (aplicación de escritorio), Z0, f0, la carga inicial R + jX y, si lo desea, un autor y una
descripción. La plantilla «Ejemplo: BFG33G a 2 GHz» carga el ejemplo del amplificador. El mismo diálogo se
abre desde el botón «Nuevo proyecto» y desde el menú «Archivo».

La barra de menús contiene:

| Menú | Contenido |
|---|---|
| Archivo | Abrir, guardar, enlace, importar, exportaciones |
| Edición | Deshacer, rehacer, eliminar |
| Ver | Planos (Z, Y, Z+Y), graduaciones, carta extendida, esquema vertical, modo curso, gráficos, tema |
| Paneles | Mostrar u ocultar el esquema, la paleta, los gráficos, la columna derecha y cada panel |
| Opciones | Ajustes |
| Ayuda | Documentación, atajos de teclado, convenciones de RF, Acerca de |

`F1` abre la documentación integrada, en el idioma de la interfaz. El menú «Idioma» cambia el idioma de la
interfaz. Por defecto se usa el idioma del navegador, y la elección se recuerda.

## Construir una red

La red se construye **desde la carga hacia la fuente**. El primer elemento toca la carga; la impedancia de
entrada se ve después del último elemento.

1. Fije `Z0` y `f0` en la barra superior («f0 / fmatch»: con una carga medida, f0 es también la
   frecuencia desde la que parte la adaptación).
2. Haga clic en la carga en el esquema e introdúzcala: Z, Y, valor normalizado, Γ, S11, circuito R-L-C o
   tabla Z(f). También puede arrastrar el punto de datos activo (DP1 por defecto) en la carta.
3. Añada elementos con los botones «Serie» y «Paralelo». El nuevo elemento se inserta después del elemento
   seleccionado, del lado de la fuente. Su campo de valor recibe el foco: escriba el valor y pulse Intro.

## Introducir un valor

Los valores usan una notación de ingeniería libre: `6.8p`, `6,8 pF`, `15n`, `869M`, `2k2`, `4R7`, `1e-9`.
Tanto el punto como la coma se aceptan como separador decimal.

Los prefijos y las unidades distinguen mayúsculas y minúsculas: `m` es mili, `M` es mega. Una entrada
ambigua como `869mhz` se rechaza.

## Ajustar un valor

| Gesto | Efecto |
|---|---|
| Rueda del ratón o flechas ↑ ↓ sobre un campo | ± 1 % (± 1° para un ángulo); Mayús: × 10; Alt: ÷ 10 |
| Deslizador «Ajuste» | Recorre el rango elegido a su lado (por defecto todo el lugar geométrico, de cero a infinito); vuelve al centro al soltarlo |
| Arrastrar un punto TP en la carta | Ajusta el elemento que termina en ese punto, a lo largo de su lugar geométrico |
| Arrastrar el DP activo (DP1 por defecto) | Desplaza una carga fija |

## Atajos de teclado

| Tecla | Acción |
|---|---|
| `F1` | Documentación |
| `Ctrl+Z` / `Ctrl+Y` | Deshacer / rehacer |
| `Ctrl+S` | Guardar la carpeta del proyecto (un `.zip` en un navegador) |
| `Ctrl+O` | Abrir un proyecto |
| `Supr` | Eliminar el elemento seleccionado |
| `Esc` | Deseleccionar o cerrar un menú |
| ← → | Moverse por el esquema |
| `+` `−` `0` y flechas | Zoom, ajuste y desplazamiento de la carta |

## Compartir un proyecto

El proyecto se codifica en la dirección de la página, por lo que «Copiar el enlace» basta para compartirlo.
«Guardar» escribe la carpeta completa del proyecto; véase [Archivos y exportaciones](files-and-exports.md).
