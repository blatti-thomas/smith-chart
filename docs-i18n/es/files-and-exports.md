# Archivos y exportaciones

## Proyectos

| Acción | Resultado |
|---|---|
| Guardar (`Ctrl+S`) | Escribe la carpeta del proyecto (aplicación de escritorio) o la descarga como `Name.zip` (navegador) |
| Abrir (`Ctrl+O`) | Lee `Name.json`; la aplicación de escritorio también abre una carpeta de proyecto |
| Copiar el enlace | Codifica el proyecto en la dirección de la página |

La carpeta del proyecto contiene:

```
Name/
  Name.json
  images/    carta, esquema y gráficos, en SVG y PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Name.cir (LTspice), Name.ckt (formato Smith)
```

Una salida que no se puede generar se omite, y el mensaje de estado indica cuál. En la aplicación de
escritorio, `Name.json` se vuelve a guardar unos 3 s después de cada cambio, el título de la ventana
muestra `Name •` hasta que se guarda el proyecto, y el menú «Archivo» enumera los proyectos recientes. La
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

Un archivo soltado sobre la ventana se abre directamente: un archivo `.json` como proyecto, cualquier otro
como medida.

## Exportaciones

| Exportación | Formato |
|---|---|
| Carta | SVG, PNG, portapapeles |
| Esquema | SVG |
| Puntos, barrido y círculos | CSV (separador `;` o `,`) |
| Netlist LTspice | `.cir` |
| Netlist en formato Smith | `.ckt` (formato de Dellsperger) |

El CSV de círculos da el centro y el radio de cada círculo en el plano Γ.

!!! warning "Netlist LTspice"
    La netlist LTspice se comprueba con un solucionador independiente, no con el propio LTspice. Una carga
    fija o tabulada se sustituye por su equivalente serie a f0, y las pérdidas de las líneas son constantes.
