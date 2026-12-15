# smith-chart

Electron app, whole UI in `index.html` (blocks `smith-core`, `smith-chart`, `smith-app`). Tests: `npm test`.

## Sources: edit `src/`, never `index.html`
`index.html` is generated but committed (app, tests, docs and downloads use it). Edit the files in `src/`, run
`node build.mjs`, commit both. `node build.mjs --check` (in `npm test` and CI) fails if they differ.
- `src/index.html`: skeleton of the page, one `@@include <path>` line per part, in order. A new file needs its line.
- `src/styles/`, `src/html/`: CSS and static HTML. `src/i18n/`: translation layer and dictionaries.
- `src/core/`, `src/chart/`, `src/app/`: blocks `smith-core`, `smith-chart`, `smith-app`, one file per theme. The
  files of a block are consecutive slices of one script (no import / export; order matters).

## MCP: keep it in step with the app
The MCP tools live in one registry, `MCP_TOOLS` in `src/app/mcp.js` (block `smith-app`).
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

## Changelog
`CHANGELOG.md` (English) and `CHANGELOG.fr.md`, `.de.md`, `.it.md`, `.es.md` feed the Help, What's new window: build.mjs
embeds them at `@@changelog` (`src/i18n/changelog.js`, block `smith-changelog`). Format: `## 1.2.3 - YYYY-MM-DD`, then
`- change` lines, newest first. Before a release bump, add the entry of the new version (user-visible changes only) to the
five files, same version and same number of lines; `node build.mjs` fails otherwise, and `npm test` fails if the top
version differs from `package.json`.
