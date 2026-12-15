# Archivos y exportaciones

## Proyectos

| Acción | Resultado |
|---|---|
| Guardar (`Ctrl+S`) | Escribe la carpeta del proyecto (aplicación de escritorio) o la descarga como `Nombre.zip` (navegador) |
| Abrir (`Ctrl+O`) | Lee `Nombre.json`; la aplicación de escritorio también abre una carpeta de proyecto |
| Renombrar (Archivo → Propiedades del proyecto) | Cambia el nombre del proyecto: se renombran la carpeta, `Nombre.json` y las netlists. Se rechaza si ya existe un proyecto con ese nombre en la misma ubicación |
| Nueva ventana (`Ctrl+Mayús+N`) | Aplicación de escritorio: abre otra ventana, un proyecto por ventana. Un proyecto ya abierto en una ventana no se abre dos veces: esa ventana pasa al primer plano |
| Copiar el enlace | Codifica el proyecto en la dirección de la página |

El guardado es automático en la aplicación de escritorio: tres segundos después del último cambio se vuelve a
escribir `Nombre.json` (el plazo se reinicia con cada cambio) y una última vez al cerrar la ventana. `Ctrl+S`
escribe todo: el JSON, `images/`, `data/` y `netlists/`. La barra superior muestra el nombre del proyecto y su
estado: Guardado, Guardando…, Cambios sin guardar o Error al guardar; el título de la ventana lleva el nombre,
con un punto mientras los cambios no están guardados. El navegador no guarda automáticamente: `Ctrl+S` descarga
`Nombre.zip`.

La carpeta del proyecto contiene:

```
Nombre/
  Nombre.json
  images/    carta, esquema y gráficos, en SVG y PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Nombre.cir (LTspice), Nombre.ckt (formato Smith)
```

Una salida que no se puede generar se omite, y el mensaje de estado indica cuál. En la aplicación de
escritorio, `Nombre.json` se vuelve a guardar unos 3 s después de cada cambio, el título de la ventana
muestra `Nombre •` hasta que se guarda el proyecto, y el menú «Archivo» enumera los proyectos recientes. La
aplicación solo escribe dentro de la carpeta del proyecto abierto.

Un enlace está limitado a unos 6000 caracteres: comparta una carga tabulada grande mediante el archivo JSON.
El modo de visualización (Z / Y, graduaciones, tema) y el historial de deshacer no se guardan en el
proyecto.

## Importaciones

Estos archivos se importan como carga:

- Touchstone `.s1p` y `.s2p` (versión 1.x, formatos MA / DB / RI, unidades de Hz a GHz). Para un `.s2p`,
  el puerto 2 se termina con una carga de su elección.
- Archivos CITI, incluidos los parámetros de ruido. Solo se lee el primer bloque de datos.
- Tablas CSV «frecuencia, R, X». Esto incluye los archivos `LastZ.txt` de EZNEC.

El barrido toma el rango de frecuencias del archivo, con un punto por cada punto medido (2001 como máximo):
la curva pasa por cada punto medido. f0 elige el punto de la medida desde el que parte la adaptación:
introdúzcalo en la barra superior o haga doble clic en la curva.

Un archivo soltado sobre la ventana se abre directamente: un archivo `.json` como proyecto, cualquier otro
como medida.

## Trazas de comparación

El panel **Comparación** (pestaña Archivo) traza hasta 4 archivos sobre la carta y los gráficos sin cambiar
la carga, por ejemplo una medida frente a la red simulada, o un archivo medido frente a uno teórico.
**Añadir una traza de comparación…** (también en el menú Archivo) lee los mismos formatos que las
importaciones anteriores; para un `.s2p` se aplica la elección S11 / S22 de «Carga desde un archivo». Un archivo
soltado sobre el panel Comparación se añade como traza en lugar de convertirse en la carga. Si el barrido
está apagado, se enciende sobre el rango del archivo.

Cada traza se rotula T1, T2… en la carta, con un círculo en f0, y se dibuja en su color en los tres
gráficos. El panel ajusta su nombre y su color, la oculta (botón de ojo) o la elimina (×).

La tabla da la diferencia de cada traza respecto a la referencia: la entrada de la red, o la traza marcada
con el botón de diana, **Referencia** (para comparar dos archivos entre sí). Entre los puntos de un archivo, los valores se
interpolan sobre Γ, como para una carga medida.

| Diferencia | Significado |
|---|---|
| \|ΔΓ\| | Distancia entre los dos puntos en la carta, \|Γ_traza − Γ_ref\| |
| Δ\|Γ\| | 20·log10(\|Γ_traza\| / \|Γ_ref\|), en dB (positivo: la traza refleja más) |
| Δφ | arg Γ_traza − arg Γ_ref, en grados, entre −180° y 180° |

Se da en f0, en cada marcador y sobre toda la traza: mayores diferencias (con la frecuencia de la mayor
\|ΔΓ\|) y \|ΔΓ\| RMS, sobre las frecuencias de la traza que cubre la referencia. Δ\|Γ\| y Δφ no están
definidas donde uno de los dos Γ es nulo.

Las trazas se guardan en el proyecto: alargan el enlace; guarde el archivo JSON cuando ya no quepa.

## Exportaciones

Todas las exportaciones están en un único botón **Exportar** del panel «Archivos y exportaciones» y en **Archivo, Exportar**.

| Exportación | Formato |
|---|---|
| Carta | SVG, PNG, portapapeles |
| Esquema | SVG |
| Puntos, barrido y círculos | CSV (separador `;` o `,`) |
| Netlist de LTspice | `.cir` |
| Netlist en formato Smith | `.ckt` (formato de Dellsperger) |

El CSV de círculos da el centro y el radio de cada círculo en el plano Γ; para un círculo de |Γ|, la columna note da su valor en dB.

!!! warning "Netlist de LTspice"
    La netlist de LTspice se comprueba con un solucionador independiente, no con el propio LTspice. Una carga
    fija o tabulada se sustituye por su equivalente serie a f0, y las pérdidas de las líneas son constantes.
