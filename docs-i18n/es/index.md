# Carta de Smith

Carta de Smith es una herramienta interactiva de carta de Smith y de adaptación de impedancias. Se creó para
el curso SysRF (HEIG-VD, capítulo 8) para sustituir a Smith V3.10 de F. Dellsperger. Toda la herramienta es
un único archivo HTML: no necesita instalación ni conexión a la red. La interfaz está disponible en inglés,
francés, alemán, italiano y español.

![Red de adaptación en L, carta de Smith y gráficos del barrido en frecuencia](screenshots/main-light.png#only-light)
![Red de adaptación en L, carta de Smith y gráficos del barrido en frecuencia](screenshots/main-dark.png#only-dark)

*Una red en L (2.055 nH en serie, 4.862 pF en paralelo) adapta una carga de 15 + j10 Ω a 50 Ω a 1 GHz:
esquema, trayectorias de los elementos en la carta, círculo de VSWR, panel de lectura y gráficos del
barrido en frecuencia.*

## Qué hace

- Construir una red de adaptación desde la carga hacia la fuente, con elementos concentrados, líneas, stubs
  y un transformador ideal, y ver la trayectoria de cada elemento en la carta.
- Leer Z, Y, Γ, VSWR, pérdida de retorno, pérdida por desadaptación y Q en cualquier punto de la carta.
- Sintetizar redes de adaptación automáticamente (L, π, T, stubs, transformador λ/4) y clasificar las
  soluciones.
- Optimizar una red en varias bandas de frecuencia a la vez.
- Diseñar un amplificador: círculos de estabilidad, de ganancia y de factor de ruido.
- Importar medidas Touchstone, CITI y CSV; exportar la carta, el esquema, datos CSV y netlists.

## Descarga

Las versiones de escritorio se adjuntan a cada
[versión publicada](https://github.com/blatti-thomas/smith-chart/releases/latest). Los enlaces siguientes
apuntan siempre a la última versión.

| Plataforma | Descarga |
|---|---|
| Windows (instalador) | [Smith-Chart-Windows-Setup-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Setup-x64.exe) |
| Windows (portable, sin instalación) | [Smith-Chart-Windows-Portable-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Portable-x64.exe) |
| macOS, Apple Silicon (M1 y posteriores) | [Smith-Chart-macOS-arm64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-arm64.dmg) |
| macOS, Intel | [Smith-Chart-macOS-x64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-x64.dmg) |
| Linux, x86-64 (AppImage) | [Smith-Chart-Linux-x86_64.AppImage](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x86_64.AppImage) |
| Linux, x86-64 (archivo comprimido) | [Smith-Chart-Linux-x64.tar.gz](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x64.tar.gz) |

También puede prescindir del instalador: descargue el repositorio y abra `index.html` en un navegador. La
apertura directa desde `file://` no se ha verificado; véase [Limitaciones](limitations.md).

### Primer arranque

Las versiones no están firmadas digitalmente. Las genera el flujo de trabajo público de GitHub Actions del
repositorio.

- **Windows:** SmartScreen puede mostrar una advertencia en el primer arranque. Haga clic en «Más
  información» y después en «Ejecutar de todas formas».
- **macOS:** abra la aplicación con clic derecho → Abrir la primera vez, o ejecute
  `xattr -dr com.apple.quarantine "/Applications/Smith Chart.app"`.
- **Linux:** haga ejecutable el AppImage (`chmod +x Smith-Chart-Linux-x86_64.AppImage`) y ejecútelo. En las
  versiones recientes de Ubuntu necesita FUSE 2 (`libfuse2`); si no, use el archivo comprimido.

## Código fuente y licencia

El código fuente está en [GitHub](https://github.com/blatti-thomas/smith-chart), bajo la licencia MIT.
