# Servidor MCP (agentes de IA)

La aplicación de escritorio puede ser controlada por un agente de IA (Claude Code, Codex, Antigravity, cualquier cliente del
[Model Context Protocol](https://modelcontextprotocol.io)): el agente lee los proyectos abiertos, modifica la
red, ejecuta el optimizador y obtiene las exportaciones.

## Activarlo

1. **Ajustes → Servidor MCP**: marcar *Activar el servidor MCP*. Está desactivado por defecto.
2. Marcar *Permitir que los agentes modifiquen los proyectos* si el agente puede cambiar un proyecto. Sin ello, solo puede leer: toda herramienta marcada *sí* abajo se rechaza, incluido `batch`. El ajuste vale para todas las ventanas, está desactivado por defecto y puede quitarse en cualquier momento.
3. Copiar la configuración para su agente con los botones bajo las opciones y pegarla en el agente:

| Agente | Qué hacer |
|---|---|
| Claude Code | Ejecutar el comando copiado `claude mcp add smith-chart -- node …` |
| Codex | Pegar el bloque copiado en `~/.codex/config.toml` |
| Antigravity y otros clientes | Pegar el JSON copiado en los `mcpServers` de la configuración MCP (Antigravity: `~/.gemini/config/mcp_config.json`) |

El agente necesita [Node.js](https://nodejs.org) 18 o posterior para iniciar el puente (`~/.smith-chart/mcp-bridge.js`,
copiado por la aplicación al arrancar).

## Qué puede hacer el agente

Una ventana contiene un proyecto: el agente lista las ventanas (`list_windows`) e indica en cuál trabaja.

| Herramienta | Modifica el proyecto | Función |
|---|---|---|
| `list_windows`, `get_schema`, `get_project`, `get_results` | no | Ventanas y proyectos abiertos, formato de un proyecto, valores calculados (Z, Γ, VSWR, RL, Q, bandas, barrido) |
| `export_data` | no | Puntos, barrido y círculos (CSV), netlists LTspice y Smith, gráfico, curvas y esquema en SVG, PNG (ancho, alto, dpi, transparente, recorte, leyenda) o PDF vectorial, enlace; `path` escribe en la carpeta compartida |
| `set_view` | no | Solo visualización: ajuste, zoom, centro, plano (Smith, Z, Y, Γ polar), escala de los ejes, rejillas Z / Y, unidades, etiquetas, carta extendida, tema, curvas |
| `analyze` | no | S11 y VSWR en el mejor y el peor punto, frecuencia del mínimo, bandas donde la pérdida de retorno alcanza un objetivo (fmin, fmax, ancho), para la red o una traza de comparación |
| `measure` | no | Valores de una curva a dos frecuencias, diferencia, pendiente, mínimo, máximo, media, pico a pico y banda en un umbral, para la red, una traza de comparación o una expresión matemática |
| `tolerance` | no | Dispersión de la respuesta con las tolerancias de los componentes (esquinas o Monte-Carlo con semilla, `rel` o `abs`), dibujada en la carta y en las curvas |
| `optimize_discrete` | sí | Mejores valores entre E12 / E24 / E96 o una lista propia, para los elementos elegidos |
| `set_project`, `update_project`, `add_element`, `update_element`, `remove_element` | sí | Editar el proyecto |
| `optimize`, `import_measurement`, `undo`, `redo`, `save_project` | sí | Optimizador, carga medida, historial, guardado (con `path`: una nueva carpeta de proyecto en la carpeta compartida) |
| `new_window`, `close_window`, `open_project` | sí | Abrir o cerrar una ventana, abrir un proyecto de la carpeta compartida (un proyecto ya abierto en otra ventana se rechaza) |
| `batch` | sí | Varias llamadas en un solo paso de deshacer, todo o nada |
| `add_overlay` | sí | Traza de comparación sobre la carta y los gráficos; sus diferencias están en `get_results` |
| `move_element`, `reorder_elements`, `duplicate_element` | sí | Mover, reordenar o copiar elementos |
| `update_overlay`, `remove_overlay` | sí | Nombre, color, estilo (grosor, trazo, marcadores), referencia, eliminación de una traza de comparación (hasta 16) |
| `edit_collection` | sí | Añadir, cambiar o eliminar puntos de datos, marcadores, marcadores de frecuencia, círculos, bandas; cambiar el barrido y el amplificador; cada elemento tiene un `label` |

Las herramientas que modifican el proyecto responden en pocas líneas; `verbose: true` añade los valores calculados. Una línea o un stub puede darse con `length_mm`, `er` / `eps_eff` y `fref`; se devuelven ambas descripciones.

Cada cambio de un agente es un único paso de deshacer (`Ctrl+Z`).

## Seguridad

- El servidor escucha solo en `127.0.0.1`, con un puerto aleatorio y un token que cambian en cada arranque. Se
  escriben en `~/.smith-chart/mcp.json`, legible solo por su usuario.
- Un agente no accede a ningún archivo por defecto. *Ajustes → Servidor MCP → Examinar…* comparte una sola carpeta: el `path` de `add_overlay` y `import_measurement` (S1P, S2P, CITI, CSV, con `max_points` para reducir los datos) y los archivos que escribe el agente quedan limitados a ella, se rechazan los enlaces que salen de ella. Mientras no se elija una carpeta, no se lee ni se escribe ningún archivo.
- Para llegar a la aplicación desde otra máquina o desde WSL cuando la aplicación se ejecuta en Windows, definir
  `SMITH_MCP_HOST`, `SMITH_MCP_PORT` y `SMITH_MCP_TOKEN` en el entorno del puente. El servidor sigue escuchando solo en la máquina
  local: desde WSL solo funciona con la red en modo espejo.
