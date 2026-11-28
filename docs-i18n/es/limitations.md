# Limitaciones

## Cálculo

- La impedancia característica de una línea con pérdidas sigue siendo real (aproximación de bajas
  pérdidas).
- La resistencia serie de un componente de Q finito no varía con la frecuencia.
- La síntesis de adaptación supone elementos sin pérdidas y líneas en aire (εr = 1), y adapta solo a f0.
  Doble stub: los dos stubs son del mismo tipo. π y T: dos soluciones.
- Optimizador multibanda: búsqueda numérica (Nelder-Mead a partir de los valores actuales y de 12 puntos
  de partida aleatorios, semilla fija), sin garantía de óptimo global.
    - Ajusta los valores de R, L y C, las relaciones de los transformadores, y la longitud (0 a 360°) y la
      impedancia (Z0/5 a 5·Z0) de líneas y stubs; no los circuitos R-L-C.
    - Usa 15 puntos por banda durante la búsqueda y 41 para la tabla; la adaptación apunta a Z0.
    - Con 4 elementos o más, la búsqueda bloquea la interfaz durante unos segundos.
    - Un valor de partida fuera de estos rangos (por ejemplo una línea de más de 360°) se lleva de nuevo dentro
      de ellos, por lo que el elemento puede cambiar ligeramente.
- El redondeo a las series E toma el valor más cercano; las líneas no se redondean.
- Amplificador: círculos para una sola frecuencia a la vez; sin figura de mérito unilateral.

## Archivos

- Touchstone 1.x con 1 o 2 puertos solamente: sin versión 2.0, sin parámetros H ni G, sin Z ni Y para 2
  puertos.
- Las tablas CSV no aceptan la coma decimal.
- La netlist de LTspice se comprueba con un solucionador independiente, no con el propio LTspice. Una carga
  fija o tabulada se sustituye por su equivalente serie a f0; las pérdidas de las líneas son constantes.
- Netlist en formato Smith: Dellsperger no documenta el sentido del transformador, y las resistencias
  serie de los componentes no se escriben.
- Los proyectos `.xmlsc` de Smith no se leen. De un archivo CITI solo se lee el primer bloque de datos;
  el archivo no se convierte a Touchstone.
- Un enlace está limitado a unos 6000 caracteres.
- El modo de visualización (Z / Y, graduaciones, tema) y el historial de deshacer no se guardan.

## Interfaz

- No hay cuadrícula fuera del disco (|Γ| > 1), salvo en la carta extendida: los puntos activos se colocan
  ahí y se señalan.
- Una etiqueta de la cuadrícula puede quedar oculta por una trayectoria.
- El barrido representa solo la entrada de la red; el eje de VSWR está limitado a 10.
- En el modo curso, una resistencia no muestra ningún círculo (sigue un arco de x o de b).
- Solo la imagen de la carta puede copiarse al portapapeles; el esquema se exporta en SVG.
- Arrastrar un punto requiere un ratón o una pantalla táctil; con el teclado, edite el valor en su campo.
- No verificado: Firefox y Safari, pantallas táctiles, impresión en papel y apertura directa de
  `index.html` desde `file://`.
- Las traducciones al alemán, al italiano y al español no han sido revisadas por hablantes nativos.

## No incluido

Estas funciones de Smith se excluyen deliberadamente:

- conversión S → H / Z / Y / A y reexportación, gráfico polar de S12 / S21;
- conversión CITI → Touchstone;
- Touchstone 2.0 y archivos de más de 2 puertos;
- análisis de tolerancias (Monte Carlo) y modelos microstrip.
