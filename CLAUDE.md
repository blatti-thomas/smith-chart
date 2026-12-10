# smith-chart

Electron app, whole UI in `index.html` (blocks `smith-core`, `smith-chart`, `smith-app`). Tests: `npm test`.

## MCP: keep it in step with the app
The MCP tools live in one registry, `MCP_TOOLS` in the `smith-app` block of `index.html` (section "MCP").
`mcp-bridge.js` and `mcp-host.js` know no tool and need no change for a new feature.
- New or changed feature with a project field: `get_project`, `set_project` and `update_project` are generic, so only
  update `MCP_SCHEMA_TEXT` (the text `get_schema` returns) and the checks of `io.normalizeProject`.
- New action in `FILE_ACTIONS` (File menu or export): add a tool with `covers: ['f-...']`, or an entry of
  `MCP_NOT_EXPOSED` with the reason. `node tests-mcp.mjs` fails otherwise.
- A tool that changes the project goes through `mcpEdit` or `change()` (one undo step) and has `write: true`.
- New tool: also add it to the table of `docs/mcp.md` and of the four `docs-i18n/<lang>/mcp.md` pages.
- Any new UI string goes into the four dictionaries (`node i18n-check.mjs`).

## Windows
One window = one project, one project store per window in `project-files.js`. A project open in one window is refused
in another (`open` error).
