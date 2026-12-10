# Elementos de la red

La red se construye desde la carga hacia la fuente. Un elemento en serie desplaza la impedancia a lo largo
de un círculo de r constante; un elemento en paralelo la desplaza a lo largo de un círculo de g constante.
Cada elemento dibuja su trayectoria en la carta, muestreada de cero a su valor.

## Modificar el esquema

Arrastre un elemento de la paleta al esquema: una barra indica dónde se insertará. Soltado en el centro de un
elemento, lo sustituye (el mismo tipo conserva sus valores y solo cambia de conexión). Arrastre un elemento
del esquema para moverlo, o fuera del esquema para eliminarlo. El elemento seleccionado tiene además un botón
×. Esc cancela el arrastre; Deshacer (Ctrl+Z) revierte cualquiera de estas acciones. Un clic en la paleta
sigue insertando después del elemento seleccionado.

## Imán

Con **Imán** activado (botón junto a la paleta, activo por defecto), arrastrar un punto o un marcador en la
carta, o usar el control deslizante de un elemento, avanza por pasos: valores de la serie E elegida para R, L y
C, 5° para líneas y stubs, 0,1 para la relación de un transformador. En un gráfico, un marcador es atraído por
un mínimo, un borde de banda o f0, y si no por frecuencias redondas. Mantenga Alt para arrastrar libremente.
Los valores escritos nunca se redondean.

## Carga

La carga (el punto de datos activo, DP1 por defecto) puede ser:

- una impedancia fija, introducida como Z, Y, valor normalizado, Γ o S11 (dB y fase);
- un circuito R-L-C serie o paralelo;
- una tabla Z(f), importada de un archivo Touchstone, CITI o CSV.

Durante un barrido, una impedancia fija permanece fija (como en Smith), un circuito R-L-C varía con la
frecuencia, y una tabla se interpola linealmente sobre Γ, sin extrapolación.

## Elementos concentrados

R, L y C, en serie o en paralelo. L y C admiten un Q finito: la resistencia serie se da directamente o se
deduce de un Q a una frecuencia. Esta resistencia es constante con la frecuencia.

Z_L = jωL, Z_C = 1/(jωC), ω = 2πf.

## Líneas

Una línea de transmisión en serie tiene una impedancia característica Zc, una permitividad efectiva εr_eff
y una longitud dada como giro de arg Γ en grados (una vuelta vale λ/2, así que 180° valen λ/4 y la longitud en λ/4
es arg Γ / 180), en λ/4, en λ o en mm (eléctrica o física).

- La longitud eléctrica se define a una frecuencia de referencia. La línea conserva su longitud física
  cuando la frecuencia varía.
- Longitud física = longitud eléctrica / √εr_eff.
- Las pérdidas α están en dB por metro de longitud física. Por defecto siguen α·√(f/f_ref) (pérdidas en el
  conductor); también pueden ser constantes.
- La trayectoria se dibuja incluso con pérdidas.

## Stubs

Stubs en paralelo, abiertos o en cortocircuito, con pérdidas opcionales:

- stub abierto: Y = tanh(γl)/Zc;
- stub en cortocircuito: Y = coth(γl)/Zc.

## Transformador ideal

Un transformador ideal de relación n da Zin = n²·Z, con n = espiras del lado de la fuente / espiras del
lado de la carga. El sentido de la relación se indica en la interfaz.

## Combinaciones R-L-C

Como en Smith, se pueden insertar dos macrocomponentes R-L-C: un R-L-C paralelo en serie y un R-L-C serie
en paralelo. El circuito sigue la conexión: al pasar un R-L-C de serie a paralelo se convierte en un R-L-C
serie, y al revés. Las otras dos combinaciones no necesitan macrocomponente: un R-L-C serie en serie es R,
L y C en serie uno tras otro, y un R-L-C paralelo en paralelo es R, L y C en paralelo uno tras otro. Un
proyecto guardado con una versión anterior que contenga una de ellas se abre con estos elementos R, L y C
equivalentes.

La posición del punto tras un R-L-C depende de la frecuencia, como para L y C: a un lado de la resonancia
domina L, al otro C. En la resonancia L y C se anulan y el punto queda sobre el eje real, definido por R.

## Valores nulos e infinitos

Se acepta un valor de elemento nulo o infinito: el elemento se vuelve transparente o bloqueante. El motor
trata los cortocircuitos y los circuitos abiertos de forma exacta, sin división antes de la visualización.
